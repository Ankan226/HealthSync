import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, openOrDownload } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { byDateAsc } from "@/lib/appointments";
import { ageFromDob, dateKey, fmtDate, to12h, todayIST } from "@/lib/format";
import { PrescriptionForm, PrescriptionItem } from "@/components/PrescriptionTools";
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, Field, FileDropzone, Loading, Tabs, cn, inputCls } from "@/components/ui";

const TYPE_META = { visit: ["Visit", "blue"], diagnosis: ["Diagnosis", "amber"], report: ["Report", "green"] };

export default function PatientRecord() {
  const { patientId } = useParams();
  const [params, setParams] = useSearchParams();
  const presetAppt = params.get("newRx") || "";
  const [msg, setMsg] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState("all");
  const rxRef = useRef(null);

  const { data, error, reload } = useAsync(async () => {
    const [ov, a, rx, r] = await Promise.all([
      api.patientOverview(patientId),
      api.doctorAppointments(),
      api.prescriptionOverview(patientId),
      api.patientReports(patientId),
    ]);
    return {
      patient: ov.patient,
      appts: a.appointments.filter((x) => x.patientId?._id === patientId).sort(byDateAsc),
      rx: rx.prescriptions,
      records: r.reports,
    };
  }, [patientId]);

  useEffect(() => {
    if (presetAppt && data) rxRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [presetAppt, data]);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const { patient, appts, rx, records } = data;
  const age = ageFromDob(patient.dateOfBirth);
  const next = appts.find((a) => ["pending", "confirmed"].includes(a.appointmentStatus) && dateKey(a.appointmentDate) >= todayIST());
  const withRx = new Set(rx.map((p) => String(p.appointmentId?._id || p.appointmentId)));
  const prescribable = appts.filter((a) => a.appointmentStatus === "completed" && !withRx.has(String(a._id)));
  const shown = filter === "all" ? records : records.filter((r) => (r.recordType || "report") === filter);

  const done = (text) => {
    setMsg({ tone: "success", text });
    if (presetAppt) setParams({}, { replace: true });
    reload();
  };
  const fail = (e) => setMsg({ tone: "error", text: e.message });

  const fileAction = (r, download) =>
    openOrDownload(`/api/reports/${r._id}/${download ? "download" : "view"}`, r.fileName, download).catch(fail);

  const removeRecord = async (r) => {
    if (!window.confirm(`Delete "${r.title}"? It will disappear from the patient's medical history.`)) return;
    try {
      await api.deleteReport(r._id);
      done("Record deleted.");
    } catch (e) {
      fail(e);
    }
  };

  return (
    <>
      <p className="mb-3 text-xs text-slate-500">
        <Link to="/doctor/patients" className="hover:underline">Patients</Link> / {patient.fullName}
      </p>
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <Card className="mb-6 flex flex-wrap items-center gap-6 p-5">
        <Avatar name={patient.fullName} src={patient.profilePhotoUrl} className="h-14 w-14 text-sm" />
        <div className="min-w-[180px] flex-1">
          <h1 className="text-xl font-bold text-slate-900">{patient.fullName}</h1>
          <p className="text-xs text-slate-500">{patient.email}{patient.phoneNumber && ` · ${patient.phoneNumber}`}</p>
          {next && <p className="text-xs text-slate-500">Next visit: {fmtDate(next.appointmentDate)} · {to12h(next.startTime)}</p>}
        </div>
        <div><p className="text-xs text-slate-400">Age</p><p className="text-base font-semibold text-slate-900">{age ?? "—"}</p></div>
        <div><p className="text-xs text-slate-400">Gender</p><p className="text-base font-semibold capitalize text-slate-900">{patient.gender ? patient.gender.replace(/_/g, " ") : "—"}</p></div>
        <div><p className="text-xs text-slate-400">Blood group</p><p className="text-base font-semibold text-slate-900">{patient.bloodGroup || "—"}</p></div>
        <div className="max-w-[220px]">
          <p className="text-xs text-slate-400">Allergies</p>
          <div className="mt-0.5 flex flex-wrap gap-1">
            {patient.allergies.length ? patient.allergies.map((a) => <Badge key={a} tone="red">{a}</Badge>) : <span className="text-sm text-slate-500">None listed</span>}
          </div>
        </div>
        <div><p className="text-xs text-slate-400">Visits</p><p className="text-base font-semibold text-slate-900">{appts.filter((a) => a.appointmentStatus === "completed").length}</p></div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Medical records"
            subtitle="Everything here appears in the patient's Medical History"
            action={<Button size="sm" onClick={() => setShowForm((s) => !s)}>{showForm ? "Close" : "Add record"}</Button>}
          />
          {showForm && (
            <RecordForm
              patientId={patientId}
              appointments={appts}
              onSaved={() => {
                setShowForm(false);
                done("Record saved to the patient's medical history.");
              }}
            />
          )}

          <div className="border-b border-slate-100 px-5 py-3">
            <Tabs
              value={filter}
              onChange={setFilter}
              tabs={[
                { value: "all", label: `All (${records.length})` },
                { value: "visit", label: "Visits" },
                { value: "diagnosis", label: "Diagnoses" },
                { value: "report", label: "Reports" },
              ]}
            />
          </div>

          {shown.length === 0 ? (
            <EmptyState>No records here yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {shown.map((r) => {
                const type = r.recordType || "report";
                const [label, tone] = TYPE_META[type];
                return (
                  <li key={r._id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{type === "diagnosis" ? r.diagnosis : r.title}</p>
                      <Badge tone={tone}>{label}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">{fmtDate(r.reportDate)}{r.fileName ? ` · ${r.fileName}` : ""}</p>
                    {type === "diagnosis" && r.title && r.title !== r.diagnosis && <p className="text-xs text-slate-500">{r.title}</p>}
                    {r.description && <p className="mt-1 text-sm text-slate-600">{r.description}</p>}
                    <div className="mt-2 flex gap-2">
                      {r.fileName && <Button variant="outline" size="sm" onClick={() => fileAction(r, false)}>View</Button>}
                      {r.fileName && <Button variant="outline" size="sm" onClick={() => fileAction(r, true)}>Download</Button>}
                      <Button variant="ghost" size="sm" className="text-red-600" onClick={() => removeRecord(r)}>Delete</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Prescriptions <span className="font-normal text-slate-500">({rx.length})</span></h2>
          </div>
          {rx.length === 0 ? (
            <Card><EmptyState>No prescriptions yet.</EmptyState></Card>
          ) : (
            rx.map((p) => (
              <PrescriptionItem key={p._id} p={p} onChanged={done} onWriteNew={(id) => setParams({ newRx: id }, { replace: true })} />
            ))
          )}
        </div>

        <div ref={rxRef} id="new-prescription" className="lg:col-span-2">
          <Card className="bg-slate-50">
            <CardHeader title="New prescription" subtitle="Written for a completed appointment. Use this for a new or urgent visit." />
            <div className="p-5">
              {prescribable.length === 0 ? (
                <Alert tone="info">Mark an appointment as completed (from the dashboard) to write a prescription for it. Completed visits that already have one don't appear here.</Alert>
              ) : (
                <PrescriptionForm appointments={prescribable} presetAppointmentId={presetAppt} onSaved={done} />
              )}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}



function RecordForm({ patientId, appointments, onSaved }) {
  const [type, setType] = useState("visit");
  const [f, setF] = useState({ title: "", diagnosis: "", description: "", reportDate: todayIST(), appointmentId: "" });
  const [file, setFile] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const bind = (k) => ({ value: f[k], onChange: (e) => setF((s) => ({ ...s, [k]: e.target.value })) });

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (type === "visit" && !f.title.trim()) return setErr("Give the visit a title (for example “Follow-up visit”).");
    if (type === "diagnosis" && !f.diagnosis.trim()) return setErr("Diagnosis is required.");
    if (type === "report" && !f.title.trim()) return setErr("Report title is required.");
    if (type === "report" && !file) return setErr("Please choose the report file (JPG, PNG or PDF).");

    const fd = new FormData();
    fd.append("patientId", patientId);
    fd.append("recordType", type);
    fd.append("title", f.title.trim());
    fd.append("diagnosis", f.diagnosis.trim());
    fd.append("description", f.description.trim());
    fd.append("reportDate", f.reportDate);
    if (f.appointmentId) fd.append("appointmentId", f.appointmentId);
    if (file) fd.append("reportFile", file); 

    setBusy(true);
    try {
      await api.uploadReport(fd);
      onSaved();
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 border-b border-slate-100 bg-slate-50 p-5">
      <p className="text-sm font-semibold text-slate-900">New medical record</p>
      <Tabs
        value={type}
        onChange={(t) => {
          setType(t);
          setErr("");
        }}
        tabs={[
          { value: "visit", label: "Visit" },
          { value: "diagnosis", label: "Diagnosis" },
          { value: "report", label: "Report" },
        ]}
      />
      <p className="text-xs text-slate-500">
        {type === "visit" && "A consultation note. Shown under “Visits” in the patient's history."}
        {type === "diagnosis" && "A diagnosis for the patient's record. Shown under “Diagnoses”."}
        {type === "report" && "A lab result, scan or document. Requires a file. Shown under “Reports”."}
      </p>
      {err && <Alert tone="error">{err}</Alert>}

      <div className="grid gap-3 md:grid-cols-2">
        {type === "diagnosis" && (
          <Field label="Diagnosis" required className="md:col-span-2"><input className={inputCls} placeholder="e.g. Hyperlipidemia" {...bind("diagnosis")} /></Field>
        )}
        <Field label={type === "diagnosis" ? "Title (optional)" : "Title"} required={type !== "diagnosis"}>
          <input className={inputCls} placeholder={type === "visit" ? "Follow-up visit" : type === "report" ? "Lipid panel" : "Defaults to the diagnosis"} {...bind("title")} />
        </Field>
        <Field label="Date"><input type="date" max={todayIST()} className={inputCls} {...bind("reportDate")} /></Field>
      </div>

      <Field label="Linked appointment (optional)">
        <select className={cn(inputCls)} {...bind("appointmentId")}>
          <option value="">None</option>
          {appointments.map((a) => (
            <option key={a._id} value={a._id}>{fmtDate(a.appointmentDate)} · {to12h(a.startTime)} ({a.appointmentStatus})</option>
          ))}
        </select>
      </Field>
      <Field label="Notes"><textarea rows={2} className={inputCls} placeholder="Enter clinical notes" {...bind("description")} /></Field>
      <Field as="div" label={type === "report" ? "File" : "Attachment (optional)"} required={type === "report"}>
        <FileDropzone file={file} onChange={setFile} />
      </Field>
      <Button type="submit" loading={busy} className="w-full">Save record</Button>
    </form>
  );
}