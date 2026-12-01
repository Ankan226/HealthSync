import { useState } from "react";
import { api, openOrDownload } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { doctorLabel, fmtStamp, prescriptionIsActive } from "@/lib/format";
import ExplainView, { ExplainSkeleton } from "@/components/ExplainView";
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader, Tabs } from "@/components/ui";

const Item = ({ label, value }) => (
  <div>
    <p className="text-xs text-slate-400">{label}</p>
    <p className="text-sm text-slate-800">{value || "—"}</p>
  </div>
);

export default function PatientPrescriptions() {
  const [tab, setTab] = useState("active");
  const [lang, setLang] = useState("English");
  const [explain, setExplain] = useState({}); 
  const [err, setErr] = useState("");
  const { data, error, reload } = useAsync(() => api.myPrescriptions().then((r) => r.prescriptions), []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const list = data.filter((p) => (tab === "active" ? prescriptionIsActive(p) : !prescriptionIsActive(p)));

  const download = async (p) => {
    setErr("");
    try {
      await openOrDownload(`/api/prescriptions/${p._id}/pdf`, `prescription-${p._id}.pdf`, true);
    } catch (e) {
      setErr(e.message);
    }
  };

  const runExplain = async (p, language = lang) => {
    setExplain((s) => ({ ...s, [p._id]: { loading: true } }));
    try {
      const r = await api.summarizePrescription(p._id, language);
      setExplain((s) => ({ ...s, [p._id]: { result: r.result } }));
    } catch (e) {
      setExplain((s) => ({ ...s, [p._id]: { error: e.message, detail: e.data?.detail } }));
    }
  };

  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Review your current medications and download your prescriptions." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onChange={setTab} tabs={[{ value: "active", label: "Active" }, { value: "completed", label: "Completed" }]} />
        <label className="flex items-center gap-2 text-xs text-slate-500">
          Explain in
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs">
            <option>English</option>
            <option>Hindi</option>
          </select>
        </label>
      </div>
      {err && <Alert tone="error" className="mb-4">{err}</Alert>}

      {list.length === 0 ? (
        <Card><EmptyState>No {tab} prescriptions.</EmptyState></Card>
      ) : (
        <div className="space-y-4">
          {list.map((p) => {
            const ex = explain[p._id];
            return (
              <Card key={p._id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{p.diagnosis}</p>
                    <p className="text-xs text-slate-500">
                      {doctorLabel(p.doctorId)} · {p.doctorId?.specialization} · Issued {fmtStamp(p.issuedAt)}
                    </p>
                  </div>
                  <Badge tone={tab === "active" ? "blue" : "slate"}>{tab === "active" ? "Active" : "Completed"}</Badge>
                </div>

                <div className="mt-4 space-y-3">
                  {p.medicines.map((m) => (
                    <div key={m._id} className="rounded-lg border border-slate-100 p-3">
                      <p className="text-sm font-semibold text-slate-900">{m.medicineName} {m.strength}</p>
                      <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
                        <Item label="Dosage" value={m.dosage} />
                        <Item label="Frequency" value={m.frequency} />
                        <Item label="Duration" value={m.duration} />
                        <Item label="Route" value={m.route} />
                      </div>
                      {m.instructions && <p className="mt-2 rounded-md bg-slate-50 p-2 text-xs text-slate-600">{m.instructions}</p>}
                    </div>
                  ))}
                </div>

                {p.additionalInstructions && <p className="mt-3 text-sm text-slate-600"><span className="font-medium">Notes:</span> {p.additionalInstructions}</p>}
                {p.recommendedTests?.length > 0 && <p className="mt-1 text-sm text-slate-600"><span className="font-medium">Recommended tests:</span> {p.recommendedTests.join(", ")}</p>}
                {p.followUpDate && <p className="mt-1 text-sm text-slate-600"><span className="font-medium">Follow-up:</span> {fmtStamp(p.followUpDate)}</p>}

                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                  <Button variant="outline" size="sm" loading={ex?.loading} onClick={() => runExplain(p)}>
                    {ex?.result ? "Explain again" : "Explain"}
                  </Button>
                  <Button size="sm" onClick={() => download(p)}>Download PDF</Button>
                </div>

                {ex?.loading && <ExplainSkeleton label="Preparing your medicine guide…" />}
                {ex?.error && (
                  <Alert tone="error" className="mt-3">
                    <p>{ex.error}</p>
                    {ex.detail && <p className="mt-1 break-words font-mono text-[11px] opacity-80">{ex.detail}</p>}
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => runExplain(p)}>Try again</Button>
                  </Alert>
                )}
                {ex?.result && (
                  <>
                    {ex.result.language !== lang && (
                      <Button variant="outline" size="sm" className="mt-3" onClick={() => runExplain(p)}>Show in {lang}</Button>
                    )}
                    <ExplainView result={ex.result} onClose={() => setExplain((s) => ({ ...s, [p._id]: null }))} />
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}