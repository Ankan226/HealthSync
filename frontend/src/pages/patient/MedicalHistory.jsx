import { useState } from "react";
import { api, openOrDownload } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { dateKey, doctorLabel, fmtDate, to12h } from "@/lib/format";
import ExplainView, { ExplainSkeleton } from "@/components/ExplainView";
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader, Tabs } from "@/components/ui";

const TAG = { visit: ["Visit", "blue"], diagnosis: ["Diagnosis", "amber"], report: ["Report", "green"] };

export default function MedicalHistory() {
  const [filter, setFilter] = useState("all");
  const [lang, setLang] = useState("English");
  const [explain, setExplain] = useState({}); 
  const [fileErr, setFileErr] = useState("");


  const { data, error, reload } = useAsync(async () => {
    const [a, p, r] = await Promise.all([api.myAppointments(), api.myPrescriptions(), api.myReports()]);

    const fromRecords = r.reports.map((x) => {
      const type = x.recordType || "report";
      return {
        id: "r" + x._id,
        type,
        date: dateKey(x.reportDate),
        title: type === "diagnosis" ? x.diagnosis : x.title,
        doctor: doctorLabel(x.doctorId),
        text: [type === "diagnosis" && x.title && x.title !== x.diagnosis ? x.title : "", x.description].filter(Boolean).join(" · "),
        recordId: x.fileName ? x._id : null,
        fileName: x.fileName,
        hasFile: Boolean(x.fileName),
      };
    });

    const linkedVisits = new Set(r.reports.filter((x) => x.recordType === "visit" && x.appointmentId).map((x) => String(x.appointmentId._id)));
    const fromVisits = a.appointments
      .filter((x) => x.appointmentStatus === "completed" && !linkedVisits.has(String(x._id)))
      .map((x) => ({
        id: "a" + x._id,
        type: "visit",
        date: dateKey(x.appointmentDate),
        title: "Consultation visit",
        doctor: `${doctorLabel(x.doctorId)} · ${x.doctorId?.specialization || ""}`,
        text: [`${to12h(x.startTime)} – ${to12h(x.endTime)}`, x.reasonForVisit].filter(Boolean).join(" · "),
      }));

    const fromRx = p.prescriptions.map((x) => ({
      id: "p" + x._id,
      type: "diagnosis",
      date: dateKey(x.issuedAt || x.createdAt),
      title: x.diagnosis,
      doctor: `${doctorLabel(x.doctorId)} · ${x.doctorId?.specialization || ""}`,
      text: x.symptoms || x.additionalInstructions || "",
    }));

    return [...fromRecords, ...fromVisits, ...fromRx].sort((m, n) => n.date.localeCompare(m.date));
  }, []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const count = (t) => data.filter((e) => e.type === t).length;
  const shown = filter === "all" ? data : data.filter((e) => e.type === filter);

  const file = async (e, download) => {
    setFileErr("");
    try {
      await openOrDownload(`/api/reports/${e.recordId}/${download ? "download" : "view"}`, e.fileName, download);
    } catch (ex) {
      setFileErr(ex.message);
    }
  };

  const runExplain = async (e, language = lang) => {
    setExplain((s) => ({ ...s, [e.recordId]: { loading: true } }));
    try {
      const r = await api.summarizeReport(e.recordId, language);
      setExplain((s) => ({ ...s, [e.recordId]: { result: r.result, cached: r.cached } }));
    } catch (ex) {
      setExplain((s) => ({ ...s, [e.recordId]: { error: ex.message, detail: ex.data?.detail } }));
    }
  };

  return (
    <>
      <PageHeader title="Medical History" subtitle=" Only you and your treating doctors can see this." />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: "all", label: `All (${data.length})` },
            { value: "visit", label: `Visits (${count("visit")})` },
            { value: "diagnosis", label: `Diagnoses (${count("diagnosis")})` },
            { value: "report", label: `Reports (${count("report")})` },
          ]}
        />
        <label className="flex items-center gap-2 text-xs text-slate-500">
          Explain reports in
          <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs">
            <option>English</option>
            <option>Hindi</option>
          </select>
        </label>
      </div>
      {fileErr && <Alert tone="error" className="mb-4">{fileErr}</Alert>}

      {shown.length === 0 ? (
        <Card><EmptyState>No records yet.</EmptyState></Card>
      ) : (
        <ol className="relative space-y-4 border-l border-slate-200 pl-6">
          {shown.map((e) => {
            const [label, tone] = TAG[e.type];
            const ex = e.recordId ? explain[e.recordId] : null;
            const isReport = e.type === "report" && e.hasFile;
            return (
              <li key={e.id} className="relative">
                <span className="absolute -left-[30px] top-5 h-2.5 w-2.5 rounded-full border-2 border-blue-600 bg-white" />
                <p className="mb-1 text-xs text-slate-500">{fmtDate(e.date)}</p>
                <Card className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">{e.title}</p>
                    <Badge tone={tone}>{label}</Badge>
                  </div>
                  {e.doctor && <p className="mt-0.5 text-xs text-slate-500">{e.doctor}</p>}
                  {e.text && <p className="mt-1 text-sm text-slate-600">{e.text}</p>}

                  {e.hasFile && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => file(e, false)}>View</Button>
                      <Button variant="outline" size="sm" onClick={() => file(e, true)}>Download</Button>
                      {isReport && (
                        <Button variant="outline" size="sm" loading={ex?.loading} onClick={() => runExplain(e)}>
                          {ex?.result ? "Explain again" : "Explain with AI"}
                        </Button>
                      )}
                    </div>
                  )}

                  {ex?.loading && <ExplainSkeleton label="Reading your report and checking the explanation against it… this can take 10–20 seconds the first time." />}
                  {ex?.error && (
                    <Alert tone="error" className="mt-3">
                      <p>{ex.error}</p>
                      {ex.detail && <p className="mt-1 break-words font-mono text-[11px] opacity-80">{ex.detail}</p>}
                      <Button variant="outline" size="sm" className="mt-2" onClick={() => runExplain(e)}>Try again</Button>
                    </Alert>
                  )}
                  {ex?.result && (
                    <>
                      {ex.result.language !== lang && (
                        <Button variant="outline" size="sm" className="mt-3" onClick={() => runExplain(e)}>Show in {lang}</Button>
                      )}
                      <ExplainView result={ex.result} onClose={() => setExplain((s) => ({ ...s, [e.recordId]: null }))} />
                      {ex.result.mode === "basic" && (
                        <Button variant="outline" size="sm" className="mt-2" onClick={() => runExplain(e)}>Try the full AI explanation again</Button>
                      )}
                    </>
                  )}
                </Card>
              </li>
            );
          })}
          <li className="text-xs text-slate-400">No older records</li>
        </ol>
      )}
    </>
  );
}