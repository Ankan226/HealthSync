import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { Alert, Avatar, Badge, Button, Card, Spinner, cn, inputCls } from "@/components/ui";

const URGENCY = { emergency: ["Emergency", "red"], urgent: ["See a doctor soon", "amber"], routine: ["Routine", "green"] };
const TEST = { cards: ["4242424242424242", "4000000000000002"], cvv: "123", pin: "1234" };
const uid = () => Math.random().toString(36).slice(2);



function SafetyBlock({ b }) {
  const red = b.type === "emergency";
  const mental = b.variant === "mental";
  return (
    <div className={cn("space-y-3 rounded-xl border p-3", red ? (mental ? "border-violet-200 bg-violet-50" : "border-red-200 bg-red-50") : "border-amber-200 bg-amber-50")}>
      <p className={cn("text-sm font-semibold", red ? (mental ? "text-violet-900" : "text-red-800") : "text-amber-900")}>{b.text}</p>

      {b.trigger && (
        <p className="rounded-md bg-white/70 px-2 py-1.5 text-xs text-slate-700">
          You answered <b>yes</b> to: “{b.trigger}”
        </p>
      )}

      {b.steps?.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">What to do now</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-slate-800">
            {b.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {b.numbers.map((n) => (
          <a key={n.number} href={`tel:${n.number}`} className="flex items-center gap-3 rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200 hover:bg-slate-50">
            <span className={cn("text-xl font-bold", red ? (mental ? "text-violet-700" : "text-red-700") : "text-amber-700")}>{n.number}</span>
            <span className="text-xs leading-4 text-slate-600">{n.label}</span>
          </a>
        ))}
      </div>
      <a href={b.hospitalUrl} target="_blank" rel="noreferrer" className={cn("block rounded-lg px-3 py-2 text-center text-sm font-semibold text-white", red ? (mental ? "bg-violet-600 hover:bg-violet-700" : "bg-red-600 hover:bg-red-700") : "bg-amber-600 hover:bg-amber-700")}>
        Find nearby hospitals on the map
      </a>
      <details className="text-xs text-slate-600">
        <summary className="cursor-pointer font-medium">Outside India?</summary>
        <ul className="mt-1 space-y-0.5">
          {b.world.map((n) => (
            <li key={n.label}><b>{n.number}</b> · {n.label}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function QuestionBlock({ b }) {
  return (
    <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/60 p-3">
      <div className="flex items-center justify-between text-[11px] font-medium text-blue-700">
        <span>Question {b.index} of {b.total}</span>
        {b.hint && <span className="text-slate-500">{b.hint}</span>}
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-blue-100">
        <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${Math.round((b.index / b.total) * 100)}%` }} />
      </div>
      <p className="text-sm font-medium text-slate-900">{b.text}</p>
    </div>
  );
}

function TriageBlock({ b }) {
  const [label, tone] = URGENCY[b.urgency] || URGENCY.routine;
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={tone}>{label}</Badge>
        {b.specialty && <Badge tone="blue">Suggested: {b.specialty}</Badge>}
        {b.mode === "basic" && <Badge>Basic keyword match</Badge>}
        {b.mode === "intake" && <Badge>Based on your answers</Badge>}
      </div>
      {b.summary && <p className="text-sm text-slate-700">{b.summary}</p>}
      {b.findings?.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-slate-500">What I noted</p>
          <ul className="mt-0.5 list-disc pl-5 text-xs text-slate-700">
            {b.findings.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}
      {b.redFlags?.length > 0 && (
        <p className="text-xs text-slate-500">
          Get emergency help instead if you notice: <span className="font-medium text-slate-700">{b.redFlags.join("; ")}</span>.
        </p>
      )}
      <p className="text-[11px] text-slate-400">Guidance only, not a diagnosis.</p>
    </div>
  );
}

function DoctorBlock({ d }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <Avatar name={d.name} src={d.profilePhotoUrl} className="h-12 w-12" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">{d.name}</p>
        <p className="text-xs text-slate-500">{d.specialization} · {d.qualification} · {d.experience} yrs</p>
        {d.nextAvailable && <p className="text-xs text-blue-600">Next opening: {d.nextAvailable.label}</p>}
      </div>
      <p className="text-sm font-bold text-slate-900">₹{Number(d.consultationFee).toLocaleString("en-IN")}</p>
    </div>
  );
}

function SlotsBlock({ slots, onPick, active }) {
  const groups = slots.reduce((acc, s) => {
    const key = s.label.split(" · ")[0];
    (acc[key] ||= []).push(s);
    return acc;
  }, {});
  return (
    <div className="space-y-2">
      {Object.entries(groups).map(([day, list]) => (
        <div key={day}>
          <p className="mb-1 text-xs font-semibold text-slate-500">{day}</p>
          <div className="flex flex-wrap gap-1.5">
            {list.map((s) => (
              <button
                key={`${s.date}${s.startTime}`}
                disabled={!active}
                onClick={() => onPick(s)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-500 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {s.label.split(" · ")[1]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function MethodsBlock({ b, onPick, active }) {
  return (
    <div className="flex flex-wrap gap-2">
      {b.methods.map((m) => (
        <button
          key={m.id}
          disabled={!active}
          onClick={() => onPick(m)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:border-blue-500 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

// DEMO ONLY. Values are checked in the browser first, so real details never leave the page.
function DemoPaymentForm({ block, busy, active, onSubmit }) {
  const isCard = block.method === "card";
  const [f, setF] = useState({ number: "", expiry: "", cvv: "", upiId: "", pin: "" });
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    setErr("");
    if (isCard) {
      const num = f.number.replace(/[\s-]/g, "");
      if (!TEST.cards.includes(num) || f.cvv !== TEST.cvv || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(f.expiry)) {
        return setErr("Demo mode only accepts the test card shown above (CVV 123, any future expiry). Nothing was sent.");
      }
      onSubmit({ card: { number: num, expiry: f.expiry, cvv: f.cvv } });
    } else {
      const id = f.upiId.trim().toLowerCase();
      if (!/^[a-z0-9._-]{2,30}@demo$/.test(id) || f.pin !== TEST.pin) {
        return setErr("Demo mode only accepts a UPI ID ending in @demo and the test PIN 1234. Nothing was sent.");
      }
      onSubmit({ upi: { id, pin: f.pin } });
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
      <div className="flex items-center gap-2">
        <Badge tone="amber">DEMO ONLY</Badge>
        <span className="text-xs text-amber-900">No real money moves. Don't enter real card, UPI or PIN details.</span>
      </div>

      {isCard ? (
        <>
          <p className="text-xs text-slate-600">
            Test card <b>4242 4242 4242 4242</b> (success) or <b>4000 0000 0000 0002</b> (declined) · CVV <b>123</b> · any future expiry.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setF({ ...f, number: "4242 4242 4242 4242", expiry: "12/30", cvv: "123" })}>Use test card</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setF({ ...f, number: "4000 0000 0000 0002", expiry: "12/30", cvv: "123" })}>Use declined card</Button>
          </div>
          <input autoComplete="off" inputMode="numeric" placeholder="Card number" value={f.number} onChange={set("number")} className={inputCls} />
          <div className="grid grid-cols-2 gap-2">
            <input autoComplete="off" placeholder="MM/YY" maxLength={5} value={f.expiry} onChange={set("expiry")} className={inputCls} />
            <input autoComplete="off" type="password" inputMode="numeric" placeholder="CVV" maxLength={3} value={f.cvv} onChange={set("cvv")} className={inputCls} />
          </div>
        </>
      ) : (
        <>
          <p className="text-xs text-slate-600">
            Test UPI ID: any name ending in <b>@demo</b> (e.g. <b>test@demo</b>) · PIN <b>1234</b>.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => setF({ ...f, upiId: "test@demo", pin: "1234" })}>Use test UPI</Button>
          <input autoComplete="off" placeholder="UPI ID (e.g. test@demo)" value={f.upiId} onChange={set("upiId")} className={inputCls} />
          <input autoComplete="off" type="password" inputMode="numeric" placeholder="UPI PIN" maxLength={4} value={f.pin} onChange={set("pin")} className={inputCls} />
        </>
      )}

      {err && <Alert tone="error">{err}</Alert>}
      <Button type="submit" className="w-full" loading={busy} disabled={!active}>
        Pay ₹{Number(block.amount).toLocaleString("en-IN")} (demo) and book
      </Button>
    </form>
  );
}

function BookedBlock({ b }) {
  const a = b.appointment;
  return (
    <div className="space-y-2 rounded-xl border border-green-200 bg-green-50 p-3">
      <div className="flex items-center gap-2">
        <Badge tone="green">Confirmed</Badge>
        <span className="text-xs text-slate-500">#{a.id.slice(-6).toUpperCase()}</span>
      </div>
      <p className="text-sm font-semibold text-slate-900">{a.doctorName}</p>
      <p className="text-sm text-slate-700">{a.dateLabel} · {a.time}</p>
      <p className="text-xs text-slate-600">Fee ₹{Number(a.fee).toLocaleString("en-IN")} · {b.payment.status}{b.payment.reference ? ` · ${b.payment.reference}` : ""}</p>
      <p className="text-xs text-slate-500">Shared with your doctor: {a.reason}</p>
      <Link to="/patient/appointments" className="inline-block text-xs font-semibold text-blue-600">View my appointments →</Link>
    </div>
  );
}



export default function AIBookingAssistant({ onHandoff, onBooked }) {
  const [thread, setThread] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [actions, setActions] = useState([]);
  const [allowText, setAllowText] = useState(true);
  const [step, setStep] = useState("idle");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [status, setStatus] = useState(null);
  const endRef = useRef(null);
  const lastActions = useRef([]);

  useEffect(() => {
    api.agentStatus().then(setStatus).catch(() => {});
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [thread, busy]);

  const applyTurn = (turn) => {
    setSessionId(turn.sessionId);
    setStep(turn.step);
    setActions(turn.actions || []);
    setAllowText(turn.allowText !== false);
    setThread((t) => [...t, { id: uid(), role: "assistant", blocks: turn.messages }]);
    if (turn.handoff) onHandoff?.(turn.handoff);
    if (turn.step === "booked") onBooked?.();
  };

  const run = async (userText, fn) => {
    setBusy(true);
    setErr("");
    lastActions.current = actions;
    setActions([]);
    if (userText) setThread((t) => [...t, { id: uid(), role: "user", text: userText }]);
    try {
      applyTurn(await fn());
    } catch (e) {
      setErr(e.message);
      setActions(lastActions.current);
    } finally {
      setBusy(false);
    }
  };

  const send = (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    run(text, () => (sessionId ? api.agentMessage(sessionId, text) : api.agentStart(text)));
  };

  const doAction = (id, payload, label) => run(label, () => api.agentAction(sessionId, id, payload));
  const pay = (body) => run("Pay (demo)", () => api.agentPayment(sessionId, body));
  const reset = () => {
    setThread([]);
    setSessionId(null);
    setActions([]);
    setAllowText(true);
    setStep("idle");
    setErr("");
  };

  const lastAssistant = [...thread].reverse().find((m) => m.role === "assistant")?.id;
  const finished = ["booked", "closed", "emergency"].includes(step);
  const answerActions = actions.filter((a) => a.id === "answer");
  const otherActions = actions.filter((a) => a.id !== "answer");

  const renderBlock = (b, i, active) => {
    switch (b.type) {
      case "text":
        return <p key={i} className="whitespace-pre-line text-sm">{b.text}</p>;
      case "question":
        return <QuestionBlock key={i} b={b} />;
      case "triage":
        return <TriageBlock key={i} b={b} />;
      case "emergency":
      case "hospital_help":
        return <SafetyBlock key={i} b={b} />;
      case "doctor":
        return <DoctorBlock key={i} d={b.doctor} />;
      case "slots":
        return <SlotsBlock key={i} slots={b.slots} active={active && !busy} onPick={(s) => doAction("choose_slot", { date: s.date, startTime: s.startTime, endTime: s.endTime }, s.label)} />;
      case "payment_methods":
        return <MethodsBlock key={i} b={b} active={active && !busy} onPick={(m) => doAction("choose_payment", { method: m.id }, m.label)} />;
      case "payment_form":
        return <DemoPaymentForm key={i} block={b} busy={busy} active={active} onSubmit={pay} />;
      case "booked":
        return <BookedBlock key={i} b={b} />;
      default:
        return null;
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900">HealthSync health assistant</p>
          <p className="text-xs text-slate-500">Health topics only. Tell me what's bothering you. I'll ask a few quick questions, check how urgent it is, and can book a doctor, but only after you approve each step.</p>
        </div>
        {thread.length > 0 && <button onClick={reset} className="shrink-0 text-xs font-medium text-slate-500 hover:text-slate-800">Start over</button>}
      </div>
      {status?.mode === "basic" && (
        <p className="mt-2 rounded-md bg-slate-50 px-2 py-1 text-[11px] text-slate-500">AI model not configured. Symptom checking still works with the built-in question sets. Add GROQ_API_KEY or OPENROUTER_API_KEY for general health Q&A.</p>
      )}

      {thread.length > 0 && (
        <div className="mt-3 max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {thread.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl bg-blue-600 px-3 py-2 text-sm text-white">{m.text}</div>
              </div>
            ) : (
              <div key={m.id} className="space-y-2 text-slate-800">
                {m.blocks.map((b, i) => renderBlock(b, i, m.id === lastAssistant && !finished))}
              </div>
            )
          )}
          {busy && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Spinner small /> Thinking…
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {answerActions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {answerActions.map((a) => (
            <Button key={a.payload.value} size="sm" variant="outline" disabled={busy} onClick={() => doAction(a.id, a.payload, a.label)}>
              {a.label}
            </Button>
          ))}
        </div>
      )}
      {otherActions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {otherActions.map((a) => (
            <Button key={a.id + (a.payload ? JSON.stringify(a.payload) : "")} size="sm" variant={a.style === "primary" ? "primary" : answerActions.length ? "ghost" : "outline"} disabled={busy} onClick={() => doAction(a.id, a.payload, a.label)}>
              {a.label}
            </Button>
          ))}
        </div>
      )}

      {err && <Alert tone="error" className="mt-3">{err}</Alert>}

      {finished ? (
        <Button variant="outline" size="sm" className="mt-3" onClick={reset}>Start a new conversation</Button>
      ) : allowText ? (
        <form onSubmit={send} className="mt-3">
          {thread.length === 0 ? (
            <>
              <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={2} placeholder="e.g. I have had chest pain since yesterday" className={inputCls} />
              <Button size="sm" className="mt-2" type="submit" loading={busy} disabled={!input.trim()}>Get suggestion</Button>
            </>
          ) : (
            <div className="flex gap-2">
              <input value={input} onChange={(e) => setInput(e.target.value)} disabled={busy} placeholder={step === "intake_questions" ? "Tap an option, or type your answer…" : "Type a reply…"} className={inputCls} />
              <Button type="submit" size="sm" disabled={busy || !input.trim()}>Send</Button>
            </div>
          )}
        </form>
      ) : null}
    </Card>
  );
}