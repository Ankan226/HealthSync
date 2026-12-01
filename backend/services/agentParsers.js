"use strict";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTH_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";

const DAY_PARTS = { morning: [300, 720], afternoon: [720, 1020], evening: [1020, 1320] };

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const buildIso = (y, mon, d) => {
  const dt = new Date(Date.UTC(y, mon, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mon && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : null;
};

const guessAmPm = (h, ap) => (ap ? ap : h === 12 ? "pm" : h >= 1 && h <= 7 ? "pm" : "am");
const clock = (h, m, ap) => {
  let hh = Number(h);
  const a = guessAmPm(hh, ap);
  if (a === "pm" && hh < 12) hh += 12;
  if (a === "am" && hh === 12) hh = 0;
  return hh * 60 + Number(m || 0);
};

function parseTimeText(raw, today) {
  const t = String(raw || "").toLowerCase();
  const out = { date: null, part: "any", after: null, before: null };
  let m;

  if ((m = t.match(/\b(\d{4}-\d{2}-\d{2})\b/))) out.date = m[1];
  else if (/\bday after tomorrow\b/.test(t)) out.date = addDays(today, 2);
  else if (/\btomorrow\b/.test(t)) out.date = addDays(today, 1);
  else if (/\b(today|tonight|this (morning|afternoon|evening))\b/.test(t)) out.date = today;
  else {
    const dm = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?${MONTH_RE}\\b`));
    const md = t.match(new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
    if (dm || md) {
      const day = Number(dm ? dm[1] : md[2]);
      const mon = MONTHS.indexOf(dm ? dm[2] : md[1]);
      const year = Number(today.slice(0, 4));
      let iso = buildIso(year, mon, day);
      if (iso && iso < today) iso = buildIso(year + 1, mon, day);
      out.date = iso;
    } else if ((m = t.match(/\b(sun|mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?\b/))) {
      const idx = WEEKDAYS.indexOf(m[1].slice(0, 3));
      const cur = new Date(`${today}T00:00:00Z`).getUTCDay();
      let diff = (idx - cur + 7) % 7;
      if (diff === 0) diff = 7;
      out.date = addDays(today, diff);
    }
  }

  if (/\bmorning\b/.test(t)) out.part = "morning";
  else if (/\bafternoon\b/.test(t)) out.part = "afternoon";
  else if (/\b(evening|night|tonight)\b/.test(t)) out.part = "evening";

  if ((m = t.match(/\b(?:after|from|post)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/))) out.after = clock(m[1], m[2], m[3]);
  if ((m = t.match(/\b(?:before|by|until|till)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/))) out.before = clock(m[1], m[2], m[3]);
  if (out.after === null && out.before === null) {
    if ((m = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) || t.match(/\b(\d{1,2}):(\d{2})\b()/))) {
      const mins = clock(m[1], m[2], m[3] || undefined);
      out.after = mins;
      out.before = mins + 120;
    } else if (/\bnoon\b/.test(t)) {
      out.after = 690;
      out.before = 780;
    }
  }

  out.hasPref = Boolean(out.date || out.part !== "any" || out.after !== null || out.before !== null);
  return out;
}

const slotMatches = (slot, pref) => {
  const [h, m] = slot.startTime.split(":").map(Number);
  const start = h * 60 + m;
  if (pref.part !== "any") {
    const [lo, hi] = DAY_PARTS[pref.part];
    if (start < lo || start >= hi) return false;
  }
  if (pref.after !== null && pref.after !== undefined && start < pref.after) return false;
  if (pref.before !== null && pref.before !== undefined && start > pref.before) return false;
  return true;
};

const isYes = (t) => /^\s*(yes|y|yeah|yep|ok|okay|sure|please do|go ahead|proceed|confirm|book( it)?|do it|sounds good)\b/i.test(t);
const isNo = (t) => /^\s*(no|nope|nah|not now|cancel|stop|never ?mind|no thanks)\b/i.test(t);
const wantsAnotherDoctor = (t) => /\b(another|different|other|someone else)\b/i.test(t) && /\b(doctor|doc|specialist)\b/i.test(t);
const detectPayment = (t) => {
  if (/\bcash\b/i.test(t)) return "cash";
  if (/\b(upi|gpay|google ?pay|phone ?pe|paytm)\b/i.test(t)) return "upi";
  if (/\b(card|credit|debit)\b/i.test(t)) return "card";
  return null;
};


const KEYWORDS = [
  [/(chest|heart|palpitation|blood pressure|\bbp\b)/i, /cardio|heart/i],
  [/(headache|migraine|dizz|seizure|numb|tingling|memory|vertigo)/i, /neuro/i],
  [/(skin|rash|itch|acne|eczema|hair fall|allerg)/i, /derma|skin/i],
  [/(stomach|abdomen|belly|vomit|nausea|diarrh|constipat|acidity|indigestion)/i, /gastro|general|internal|physician/i],
  [/(cough|cold|asthma|wheez|breath|lungs?)/i, /pulmo|chest|general|internal|physician/i],
  [/(joint|knee|back pain|bone|fracture|muscle|shoulder|ankle)/i, /ortho/i],
  [/(child|baby|infant|toddler|kid)/i, /pediatric|paediatric/i],
  [/(eye|vision|blurry|blurred)/i, /ophthal|eye/i],
  [/(\bear\b|throat|\bnose\b|sinus|tonsil|hearing)/i, /\bent\b|otolaryn/i],
  [/(anxiety|depress|stress|insomnia|panic|mood)/i, /psychiat|mental/i],
  [/(urine|urinary|kidney|bladder|prostate)/i, /uro|nephro/i],
  [/(period|pregnan|menstru|pcos|vaginal)/i, /gyn|obst/i],
  [/(diabet|thyroid|hormone)/i, /endocrin|general|internal|physician/i],
];
const GENERAL_RE = /general|physician|internal|family/i;

function keywordTriage(text, specialties) {
  let specialty = null;
  for (const [re, target] of KEYWORDS) {
    if (re.test(text)) {
      specialty = specialties.find((s) => target.test(s)) || null;
      if (specialty) break;
    }
  }
  if (!specialty) specialty = specialties.find((s) => GENERAL_RE.test(s)) || null;
  const urgent = /\b(severe|unbearable|worsening|very high fever|can't (eat|sleep)|getting worse)\b/i.test(text);
  return {
    urgency: urgent ? "urgent" : "routine",
    specialty,
    summary: specialty
      ? `Based on the words you used, ${specialty} looks like a sensible first visit. This is a simple keyword match, not a diagnosis.`
      : "",
    redFlags: [],
    mode: "basic",
  };
}


const DOSE_LIKE = /\b(\d+\s?(mg|mcg|ml)|tablets?|capsules?|dosage|take\s+\w+\s+(daily|twice|once)|antibiotic)\b/i;

function sanitizeTriage(data, specialties, model) {
  const d = data && typeof data === "object" ? data : {};
  const urgency = ["emergency", "urgent", "routine"].includes(d.urgency) ? d.urgency : "routine";
  const picked = typeof d.specialty === "string" ? specialties.find((s) => s.toLowerCase() === d.specialty.trim().toLowerCase()) : null;
  let summary = typeof d.summary === "string" ? d.summary.trim().slice(0, 320) : "";
  if (DOSE_LIKE.test(summary)) summary = "";
  const redFlags = (Array.isArray(d.red_flags) ? d.red_flags : [])
    .filter((x) => typeof x === "string" && x.trim() && !DOSE_LIKE.test(x))
    .map((x) => x.trim().slice(0, 120))
    .slice(0, 3);
  return { urgency, specialty: picked || null, summary, redFlags, mode: "ai", model: model || null };
}


const DEMO = {
  cards: { success: "4242424242424242", decline: "4000000000000002" },
  cvv: "123",
  upiSuffix: "@demo",
  upiPin: "1234",
};

function validateDemoPayment(method, body, now = new Date()) {
  if (method === "card") {
    const num = String(body?.card?.number || "").replace(/[\s-]/g, "");
    const exp = String(body?.card?.expiry || "").trim();
    const cvv = String(body?.card?.cvv || "").trim();
    const em = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(exp);
    const notExpired = em && Number(em[2]) * 12 + Number(em[1]) >= (now.getFullYear() % 100) * 12 + now.getMonth() + 1;
    if (![DEMO.cards.success, DEMO.cards.decline].includes(num) || cvv !== DEMO.cvv || !notExpired) return { ok: false };
    return { ok: true, outcome: num === DEMO.cards.decline ? "declined" : "success", display: `•••• ${num.slice(-4)}` };
  }
  if (method === "upi") {
    const id = String(body?.upi?.id || "").trim().toLowerCase();
    const pin = String(body?.upi?.pin || "");
    if (!/^[a-z0-9._-]{2,30}@demo$/.test(id) || pin !== DEMO.upiPin) return { ok: false };
    return { ok: true, outcome: "success", display: id };
  }
  return { ok: false };
}

module.exports = {
  DAY_PARTS,
  DEMO,
  GENERAL_RE,
  addDays,
  detectPayment,
  isNo,
  isYes,
  keywordTriage,
  parseTimeText,
  sanitizeTriage,
  slotMatches,
  validateDemoPayment,
  wantsAnotherDoctor,
};