"use strict";

const env = (k, d = "") => {
  const v = process.env[k];
  return v === undefined || String(v).trim() === "" ? d : String(v).trim().replace(/^["']|["']$/g, "");
};
const flag = (k, d) => {
  const v = env(k, "");
  return v === "" ? d : /^(1|true|yes|on)$/i.test(v);
};
const num = (k, d) => {
  const n = Number(env(k, ""));
  return Number.isFinite(n) && n > 0 ? n : d;
};


const MODELS = {
  get medical() {
    return env("MEDGEMMA_MODEL", env("OLLAMA_MODEL", "qwen3:4b"));
  },
  get agent() {
    return env("QWEN_MODEL", env("OLLAMA_MODEL", "qwen3:4b"));
  },
  get embedding() {
    return env("EMBEDDING_MODEL", env("OLLAMA_EMBEDDING_MODEL", "nomic-embed-text"));
  },
};

const settings = () => ({
  preferred: env("AI_PROVIDER").toLowerCase(),
  fallback: flag("AI_FALLBACK_ENABLED", true),
  timeoutMs: num("AI_TIMEOUT_MS", 20000),
  firstTimeoutMs: num("AI_FIRST_TIMEOUT_MS", 9000),
  retries: Math.max(0, Math.floor(Number(env("AI_MAX_RETRIES", "1")) || 0)),
  groq: { key: env("GROQ_API_KEY"), base: env("GROQ_BASE_URL", "https://api.groq.com/openai/v1").replace(/\/$/, ""), model: env("GROQ_MODEL", "openai/gpt-oss-20b") },
  openrouter: {
    key: env("OPENROUTER_API_KEY"),
    base: env("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").replace(/\/$/, ""),
    model: env("OPENROUTER_MODEL", "openrouter/free"),
    referer: env("OPENROUTER_SITE_URL", env("FRONTEND_URL", "http://localhost:5173")),
    title: env("OPENROUTER_APP_NAME", "HealthSync"),
  },
  ollama: { enabled: flag("OLLAMA_ENABLED", false), base: env("OLLAMA_BASE_URL", "http://127.0.0.1:11434").replace(/\/$/, ""), model: env("OLLAMA_MODEL", "qwen3:4b") },
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const disabledUntil = {};
const cooldown = (name, ms) => {
  disabledUntil[name] = Date.now() + ms;
};
const resetProviderHealth = () => Object.keys(disabledUntil).forEach((k) => delete disabledUntil[k]);

function noteFailure(name, err) {
  const msg = `${err.message || ""} ${err.cause?.code || ""}`;
  if ([401, 403, 404].includes(err.status)) cooldown(name, 10 * 60 * 1000);
  else if (err.status === 429) cooldown(name, Math.min(Math.max(err.retryAfterMs || 20000, 5000), 60000));
  else if (/fetch failed|ECONNREFUSED|ENOTFOUND|EAI_AGAIN/i.test(msg)) cooldown(name, 60 * 1000);
}

function providerChain() {
  const s = settings();
  const names = [];
  if (s.groq.key) names.push("groq");
  if (s.openrouter.key) names.push("openrouter");
  if (s.ollama.enabled) names.push("ollama");
  if (!names.length) throw new Error("No AI provider is configured. Set GROQ_API_KEY or OPENROUTER_API_KEY in backend/.env.");

  const ordered = names.includes(s.preferred) ? [s.preferred, ...names.filter((n) => n !== s.preferred)] : names;
  const live = ordered.filter((n) => !(disabledUntil[n] > Date.now()));
  const chain = live.length ? live : ordered;
  return s.fallback ? chain : chain.slice(0, 1);
}

function aiStatus() {
  const s = settings();
  return {
    cloudConfigured: Boolean(s.groq.key || s.openrouter.key),
    providers: [
      { name: "groq", configured: Boolean(s.groq.key), model: s.groq.model },
      { name: "openrouter", configured: Boolean(s.openrouter.key), model: s.openrouter.model },
      { name: "ollama", configured: s.ollama.enabled, model: s.ollama.model },
    ],
  };
}



const stripThinking = (t) => String(t || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/<\|?think\|?>[\s\S]*?<\|?\/think\|?>/gi, "").trim();

function parseJsonLoose(text) {
  const raw = stripThinking(text).replace(/```(?:json)?/gi, "").trim();
  try {
    return JSON.parse(raw);
  } catch {}
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      return JSON.parse(m[0]);
    } catch {}
  }
  throw new Error("Model returned invalid JSON.");
}


function validateShape(schema, data) {
  if (!schema || schema.type !== "object") return data;
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Structured output is not an object.");
  for (const k of schema.required || []) {
    if (data[k] === undefined || data[k] === null) throw new Error(`Structured output is missing "${k}".`);
  }
  for (const [k, p] of Object.entries(schema.properties || {})) {
    let v = data[k];
    if (v === undefined) continue;
    if (p.enum) {
      const hit = typeof v === "string" ? p.enum.find((e) => typeof e === "string" && e.toLowerCase() === v.trim().toLowerCase()) : p.enum.find((e) => e === v);
      if (hit === undefined) throw new Error(`Structured output has an invalid "${k}".`);
      data[k] = hit;
      v = hit;
    }
    if (p.type === "string" && typeof v !== "string") throw new Error(`"${k}" must be a string.`);
    if (p.type === "array" && !Array.isArray(v)) throw new Error(`"${k}" must be a list.`);
    if (p.type === "boolean" && typeof v !== "boolean") throw new Error(`"${k}" must be true or false.`);
    if (p.type === "number" && typeof v !== "number") throw new Error(`"${k}" must be a number.`);
  }
  return data;
}



async function chatCompletion(name, { messages, temperature, max, json, timeout, retries }) {
  const s = settings();
  const cfg = s[name];
  const body = { model: cfg.model, messages, temperature };

  if (name === "groq") {
    body.max_completion_tokens = max;
    if (/gpt-oss/i.test(cfg.model)) {
      body.reasoning_effort = "low";
      body.include_reasoning = false;
      body.max_completion_tokens = Math.max(max, 700);
    }
  } else {
    body.max_tokens = max;
  }
  if (json) body.response_format = { type: "json_object" };

  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` };
  if (name === "openrouter") {
    headers["HTTP-Referer"] = cfg.referer;
    headers["X-Title"] = cfg.title;
  }

  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const started = Date.now();
    try {
      const res = await fetch(`${cfg.base}/chat/completions`, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) });
      if (!res.ok) {
        const text = await res.text();
        const err = new Error(`${name} error (${res.status}): ${text.slice(0, 200)}`);
        err.status = res.status;
        const ra = Number(res.headers.get("retry-after"));
        if (Number.isFinite(ra) && ra > 0) err.retryAfterMs = ra * 1000;
        throw err;
      }
      const data = await res.json();
      const content = stripThinking(data.choices?.[0]?.message?.content);
      if (!content) throw Object.assign(new Error(`${name} returned an empty reply.`), { status: 502 });
      return {
        model: data.model || cfg.model,
        response: content,
        totalDuration: (Date.now() - started) * 1e6,
        promptTokens: data.usage?.prompt_tokens,
        responseTokens: data.usage?.completion_tokens,
      };
    } catch (err) {
      lastErr = err;
      const retryable = [429, 500, 502, 503, 504].includes(err.status) || /fetch failed/i.test(err.message);
      if (!retryable || attempt >= retries) break;
      await sleep(Math.min(err.retryAfterMs || 400 * (attempt + 1), 1500));
    }
  }
  throw lastErr;
}


async function ollamaGenerate({ prompt, system, temperature, timeout, format, max }) {
  const s = settings().ollama;
  const payload = { model: s.model, prompt, system, stream: false, think: false, options: { temperature, num_predict: max } };
  if (format) payload.format = format;
  const res = await fetch(`${s.base}/api/generate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(timeout) });
  if (!res.ok) {
    const text = await res.text();
    throw Object.assign(new Error(`ollama error (${res.status}): ${text.slice(0, 200)}`), { status: res.status });
  }
  const data = await res.json();
  const content = stripThinking(data.response);
  if (!content) throw new Error("ollama returned an empty reply.");
  return { model: data.model, response: content, totalDuration: data.total_duration, promptTokens: data.prompt_eval_count, responseTokens: data.eval_count };
}


async function runChain(label, call, timeout) {
  const s = settings();
  const chain = providerChain();
  const errors = [];
  for (let i = 0; i < chain.length; i++) {
    const name = chain[i];
    const t = Math.min(timeout || s.timeoutMs, s.timeoutMs);
    const perTry = i === 0 && chain.length > 1 ? Math.min(t, s.firstTimeoutMs) : t;
    try {
      return { ...(await call(name, perTry, s.retries)), provider: name };
    } catch (err) {
      noteFailure(name, err);
      const reason = err.name === "TimeoutError" ? `timed out after ${perTry}ms` : err.message;
      errors.push(`${name}: ${reason}`);
      console.warn(`[AI] ${label} via ${name} failed: ${reason}`);
    }
  }
  throw new Error(`AI request failed. ${errors.join(" | ")}`);
}


async function generateResponse({ prompt, system, temperature = 0, timeout, format, num_predict }) {
  const max = num_predict || 700;
  const sys = format === "json" ? `${system || ""}\n\nReturn ONLY one valid JSON object. No markdown, no commentary.`.trim() : system || "";
  const messages = [...(sys ? [{ role: "system", content: sys }] : []), { role: "user", content: prompt }];
  return runChain(
    "text",
    (name, t, retries) =>
      name === "ollama"
        ? ollamaGenerate({ prompt, system: sys, temperature, timeout: t, format: format === "json" ? "json" : undefined, max })
        : chatCompletion(name, { messages, temperature, max, json: format === "json", timeout: t, retries }),
    timeout
  );
}


async function generateStructured({ system, prompt, schema, timeout = 15000, max_tokens = 500 }) {
  const sys = `${system}\n\nReturn ONLY one JSON object (no markdown, no commentary) that matches this JSON schema:\n${JSON.stringify(schema)}`;
  const messages = [{ role: "system", content: sys }, { role: "user", content: prompt }];
  const out = await runChain(
    "structured",
    async (name, t, retries) => {
      const r =
        name === "ollama"
          ? await ollamaGenerate({ prompt, system: sys, temperature: 0, timeout: t, format: schema, max: max_tokens })
          : await chatCompletion(name, { messages, temperature: 0, max: max_tokens, json: true, timeout: t, retries });
      return { data: validateShape(schema, parseJsonLoose(r.response)), model: r.model };
    },
    timeout
  );
  return out;
}

const generateMedicalResponse = (prompt, system) => generateResponse({ prompt, system, temperature: 0, num_predict: 900, timeout: 25000 });
const generateAgentResponse = (prompt, system) => generateResponse({ prompt, system, temperature: 0, format: "json", num_predict: 400, timeout: 20000 });


async function generateEmbedding(input) {
  const text = typeof input === "string" ? input.trim() : Array.isArray(input) ? input[0] : String(input);

  if (env("GEMINI_API_KEY")) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${env("GEMINI_API_KEY")}`;
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "models/gemini-embedding-001", content: { parts: [{ text }] }, outputDimensionality: 768 }),
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.embedding?.values) return [data.embedding.values];
      }
      console.warn("Gemini embedding returned a non-OK status.");
    } catch (e) {
      console.warn("Gemini embedding failed:", e.message);
    }
  }

  const o = settings().ollama;
  if (!o.enabled) throw new Error("Embeddings are not configured (set GEMINI_API_KEY or OLLAMA_ENABLED=true).");
  const response = await fetch(`${o.base}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODELS.embedding, input }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Ollama embedding error (${response.status}): ${await response.text()}`);
  return (await response.json()).embeddings;
}

module.exports = {
  MODELS,
  aiStatus,
  generateAgentResponse,
  generateEmbedding,
  generateMedicalResponse,
  generateResponse,
  generateStructured,
  parseJsonLoose,
  resetProviderHealth,
  validateShape,
};