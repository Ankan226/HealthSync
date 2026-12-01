import { useState } from "react";
import { Alert, Badge, Button, cn } from "@/components/ui";

const tx = (lang, en, hi) => (lang === "Hindi" ? hi : en);
const FLAG_TEXT = { Hindi: { High: "अधिक", Low: "कम", Flagged: "चिह्नित" } };
const FLAG_TONE = { High: "red", Low: "amber", Flagged: "amber" };

const Section = ({ title, children, className }) => (
  <section className={cn("space-y-2", className)}>
    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</h4>
    {children}
  </section>
);

export function ExplainSkeleton({ label }) {
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4" aria-busy="true">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      {[92, 100, 76, 88].map((w, i) => (
        <div key={i} className="h-3 animate-pulse rounded bg-slate-200" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {}
      }}
    >
      {done ? "Copied ✓" : "Copy text"}
    </Button>
  );
}




function ReportExplain({ r }) {
  const L = r.labels;
  const lang = r.language;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {r.mode === "ai" && <Badge tone="blue">{tx(lang, "AI explanation · checked against your report", "AI व्याख्या · आपकी रिपोर्ट से जाँची गई")}</Badge>}
        {r.mode === "basic" && <Badge tone="amber">{tx(lang, "Basic view · AI unavailable", "सरल दृश्य · AI उपलब्ध नहीं")}</Badge>}
        {r.mode === "unreadable" && <Badge tone="amber">{tx(lang, "Couldn't read the file", "फ़ाइल पढ़ी नहीं जा सकी")}</Badge>}
        {r.documentKind && <Badge>{r.documentKind}</Badge>}
      </div>

      {r.overallSummary && (
        <Section title={L.overall}>
          <p className="text-[15px] leading-6 text-slate-800">{r.overallSummary}</p>
        </Section>
      )}

      {r.keyFindings.length > 0 && (
        <Section title={L.findings}>
          <ol className="space-y-2">
            {r.keyFindings.map((f, i) => (
              <li key={f.finding} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{f.finding}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{f.meaning}</p>
                  <p className="mt-1.5 border-l-2 border-slate-200 pl-2 text-xs italic text-slate-500">
                    {L.fromReport}: “{f.evidence}”
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section title={L.values}>
        {r.valuesToNotice.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">{L.test}</th>
                  <th className="py-2 font-medium">{L.result}</th>
                  <th className="py-2 font-medium">{L.range}</th>
                  <th className="px-3 py-2 text-right font-medium">{L.flag}</th>
                </tr>
              </thead>
              <tbody>
                {r.valuesToNotice.map((v) => (
                  <tr key={v.test} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium text-slate-900">{v.test}</td>
                    <td className="py-2 font-semibold text-slate-900">
                      {v.result} <span className="text-xs font-normal text-slate-500">{v.unit}</span>
                    </td>
                    <td className="py-2 text-slate-600">{v.range || "—"}</td>
                    <td className="px-3 py-2 text-right">
                      <Badge tone={FLAG_TONE[v.flag] || "amber"}>{FLAG_TEXT[lang]?.[v.flag] || v.flag}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          r.mode !== "unreadable" && <p className="text-sm text-slate-500">{L.noValues}</p>
        )}
      </Section>

      {r.medicalTerms.length > 0 && (
        <Section title={L.terms}>
          <dl className="space-y-1.5 rounded-lg bg-slate-50 p-3">
            {r.medicalTerms.map((t) => (
              <div key={t.term} className="text-sm">
                <dt className="inline font-semibold text-slate-900">{t.term}: </dt>
                <dd className="inline text-slate-600">{t.meaning}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {r.nextStep && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">{L.next}</p>
          <p className="mt-0.5 text-sm text-blue-900">{r.nextStep}</p>
        </div>
      )}

      {r.notes.length > 0 && (
        <ul className="space-y-0.5 text-xs text-slate-500">
          {r.notes.map((n) => (
            <li key={n}>• {n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}



function MedicineCard({ m, L, lang }) {
  const c = m.course;
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-base">💊</span>
          <p className="text-base font-semibold text-slate-900">{m.name}</p>
          {m.strength && <Badge>{m.strength}</Badge>}
        </div>
        {m.route && <Badge tone="blue">{m.route}</Badge>}
      </div>

      <dl className="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3 text-sm">
        <div>
          <dt className="text-[11px] text-slate-400">{L.dose}</dt>
          <dd className="font-semibold text-slate-900">{m.dosage || "—"}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-slate-400">{L.often}</dt>
          <dd className="font-semibold text-slate-900">{m.frequency || "—"}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-slate-400">{L.duration}</dt>
          <dd className="font-semibold text-slate-900">{m.duration || "—"}</dd>
        </div>
      </dl>

      {m.schedule && (
        <p className="text-sm text-slate-700">
          <span className="font-semibold">{L.schedule}:</span> {m.schedule}
        </p>
      )}

      {c && (
        <div>
          <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
            <span>{L.course}: {c.from} → {c.to}</span>
            <Badge tone={c.status === "completed" ? "slate" : "green"}>
              {c.status === "completed" ? tx(lang, "Completed", "पूरा हुआ") : tx(lang, `${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"} left`, `${c.daysLeft} दिन बाकी`)}
            </Badge>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className={cn("h-full rounded-full", c.status === "completed" ? "bg-slate-400" : "bg-green-500")} style={{ width: `${c.progress}%` }} />
          </div>
        </div>
      )}

      {m.note && (
        <blockquote className="border-l-2 border-blue-300 bg-blue-50/60 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">{L.doctorNote}</p>
          <p className="text-sm italic text-slate-700">{m.note}</p>
        </blockquote>
      )}
    </div>
  );
}

function PrescriptionExplain({ r }) {
  const L = r.labels;
  const lang = r.language;
  return (
    <div className="space-y-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="green">{tx(lang, "Built from your prescription · no AI guesswork", "आपके पर्चे से बनाया गया · AI अनुमान नहीं")}</Badge>
        </div>
        <p className="mt-2 text-base font-semibold text-slate-900">{r.title}</p>
        <p className="text-xs text-slate-500">{[r.meta.doctor, r.meta.issued && tx(lang, `Issued ${r.meta.issued}`, `जारी: ${r.meta.issued}`)].filter(Boolean).join(" · ")}</p>
        {r.meta.symptoms && (
          <p className="mt-1 text-sm text-slate-600">
            <span className="font-medium">{L.symptoms}:</span> {r.meta.symptoms}
          </p>
        )}
      </div>

      {r.warnings.length > 0 && (
        <Alert tone="warn">
          <p className="mb-1 text-sm font-semibold">{L.warnings}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {r.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Section title={L.medicines}>
        <div className="space-y-3">
          {r.medicines.map((m, i) => (
            <MedicineCard key={`${m.name}${i}`} m={m} L={L} lang={lang} />
          ))}
        </div>
      </Section>

      {(r.tests.length > 0 || r.followUp) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {r.tests.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{L.tests}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {r.tests.map((t) => (
                  <Badge key={t} tone="blue">{t}</Badge>
                ))}
              </div>
            </div>
          )}
          {r.followUp && (
            <div className="rounded-lg border border-slate-200 bg-white p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{L.followUp}</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{r.followUp.label}</p>
              <p className={cn("text-xs", r.followUp.status === "passed" ? "text-slate-500" : "text-green-700")}>{r.followUp.text}</p>
            </div>
          )}
        </div>
      )}

      {r.advice && (
        <Section title={L.advice}>
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{r.advice}</p>
        </Section>
      )}

      <Section title={L.reminders}>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          {r.reminders.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </Section>
    </div>
  );
}



export default function ExplainView({ result, onClose }) {
  if (!result) return null;
  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      {result.kind === "report" ? <ReportExplain r={result} /> : <PrescriptionExplain r={result} />}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <p className="max-w-md text-[11px] leading-4 text-slate-400">{result.disclaimer}</p>
        <div className="flex gap-1">
          <CopyButton text={result.summary || ""} />
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Hide
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}