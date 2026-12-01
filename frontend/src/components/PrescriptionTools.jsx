import { useEffect, useState } from "react";
import { api, openOrDownload } from "@/lib/api";
import { FREQUENCIES } from "@/lib/constants";
import { fmtDate, fmtStamp, to12h, todayIST } from "@/lib/format";
import { Alert, Badge, Button, Card, Field, inputCls } from "@/components/ui";

const UNITS = ["days", "weeks", "months"];
const BLANK_MED = { name: "", strength: "", dosage: "", frequency: "", n: "", unit: "days", instructions: "" };

function parseDuration(text = "") {
  const m = /(\d+)\s*(day|week|month)/i.exec(text);
  return m ? { n: m[1], unit: `${m[2].toLowerCase()}s` } : { n: "", unit: "days" };
}
const toFormMed = (m) => ({ name: m.medicineName, strength: m.strength || "", dosage: m.dosage, frequency: m.frequency, ...parseDuration(m.duration), instructions: m.instructions || "" });



export function PrescriptionForm({ appointments = [], initial = null, presetAppointmentId = "", onSaved, onCancel }) {
  const editing = Boolean(initial);
  const [appointmentId, setAppointmentId] = useState(presetAppointmentId || appointments[0]?._id || "");
  const [f, setF] = useState(() => ({
    symptoms: initial?.symptoms || "",
    diagnosis: initial?.diagnosis || "",
    additionalInstructions: initial?.additionalInstructions || "",
    tests: (initial?.recommendedTests || []).join(", "),
    followUpDate: initial?.followUpDate ? initial.followUpDate.slice(0, 10) : "",
  }));
  const [meds, setMeds] = useState(() => (initial ? initial.medicines.map(toFormMed) : [{ ...BLANK_MED }]));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (presetAppointmentId) setAppointmentId(presetAppointmentId);
  }, [presetAppointmentId]);
  useEffect(() => {
    if (!editing && !appointmentId && appointments[0]) setAppointmentId(appointments[0]._id);
  }, [appointments, editing, appointmentId]);

  const setMed = (i, patch) => setMeds((m) => m.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));

  const submit = async (issue) => {
    setErr("");
    if (!editing && !appointmentId) return setErr("Select a completed appointment for this prescription.");
    if (!f.diagnosis.trim()) return setErr("Diagnosis is required.");
    const valid = meds.filter((m) => m.name.trim());
    if (!valid.length || valid.some((m) => !m.dosage.trim() || !m.frequency || !m.n)) return setErr("Each medicine needs a name, dosage, frequency and duration.");

    const payload = {
      symptoms: f.symptoms.trim(),
      diagnosis: f.diagnosis.trim(),
      medicines: valid.map((m) => ({
        medicineName: m.name.trim(),
        strength: m.strength.trim(),
        dosage: m.dosage.trim(),
        frequency: m.frequency,
        duration: `${m.n} ${m.unit}`,
        instructions: m.instructions.trim(),
      })),
      additionalInstructions: f.additionalInstructions.trim(),
      recommendedTests: f.tests.split(",").map((s) => s.trim()).filter(Boolean),
      followUpDate: f.followUpDate || null,
    };

    setBusy(issue ? "issue" : "save");
    try {
      let id;
      if (editing) {
        await api.revisePrescription(initial._id, payload);
        id = initial._id;
      } else {
        const created = await api.createPrescription({ appointmentId, ...payload });
        id = created.prescription._id;
      }
      if (issue) {
        try {
          await api.issuePrescription(id);
        } catch (e) {
          return onSaved(`Saved, but it could not be issued: ${e.message}`);
        }
      }
      onSaved(issue ? "Prescription issued." : editing ? (initial.status === "issued" ? "Prescription updated." : "Draft updated.") : "Draft saved.");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  };

  const isDraftFlow = !editing || initial.status === "draft";

  return (
    <div className="space-y-4">
      {err && <Alert tone="error">{err}</Alert>}
      <div className="grid gap-3 md:grid-cols-2">
        {!editing && (
          <Field label="Appointment" required>
            <select className={inputCls} value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
              {appointments.map((a) => (
                <option key={a._id} value={a._id}>{fmtDate(a.appointmentDate)} · {to12h(a.startTime)}</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Follow-up date"><input type="date" min={todayIST()} className={inputCls} value={f.followUpDate} onChange={(e) => setF({ ...f, followUpDate: e.target.value })} /></Field>
        <Field label="Symptoms"><input className={inputCls} value={f.symptoms} onChange={(e) => setF({ ...f, symptoms: e.target.value })} /></Field>
        <Field label="Diagnosis" required><input className={inputCls} value={f.diagnosis} onChange={(e) => setF({ ...f, diagnosis: e.target.value })} /></Field>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-800">Medicines</p>
        {meds.map((m, i) => (
          <div key={i} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 md:grid-cols-6">
            <input className={`${inputCls} md:col-span-2`} placeholder="Medicine *" value={m.name} onChange={(e) => setMed(i, { name: e.target.value })} />
            <input className={inputCls} placeholder="Strength (500 mg)" value={m.strength} onChange={(e) => setMed(i, { strength: e.target.value })} />
            <input className={inputCls} placeholder="Dosage * (1 tablet)" value={m.dosage} onChange={(e) => setMed(i, { dosage: e.target.value })} />
            <select className={inputCls} value={m.frequency} onChange={(e) => setMed(i, { frequency: e.target.value })}>
              <option value="">Frequency *</option>
              {[...new Set([...FREQUENCIES, m.frequency].filter(Boolean))].map((x) => <option key={x}>{x}</option>)}
            </select>
            <div className="flex gap-1">
              <input type="number" min="1" className={inputCls} placeholder="For *" value={m.n} onChange={(e) => setMed(i, { n: e.target.value })} />
              <select className={inputCls} value={m.unit} onChange={(e) => setMed(i, { unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select>
            </div>
            <input className={`${inputCls} md:col-span-6`} placeholder="Instructions (after food, etc.)" value={m.instructions} onChange={(e) => setMed(i, { instructions: e.target.value })} />
            {meds.length > 1 && (
              <button type="button" onClick={() => setMeds((x) => x.filter((_, idx) => idx !== i))} className="text-left text-xs text-red-600 md:col-span-6">Remove medicine</button>
            )}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => setMeds((m) => [...m, { ...BLANK_MED }])}>+ Add medicine</Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Additional instructions"><textarea rows={2} className={inputCls} value={f.additionalInstructions} onChange={(e) => setF({ ...f, additionalInstructions: e.target.value })} /></Field>
        <Field label="Recommended tests" hint="Separate with commas"><textarea rows={2} className={inputCls} value={f.tests} onChange={(e) => setF({ ...f, tests: e.target.value })} /></Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">* Required fields</p>
        <div className="flex gap-2">
          {onCancel && <Button variant="ghost" disabled={Boolean(busy)} onClick={onCancel}>Cancel</Button>}
          <Button variant={isDraftFlow ? "outline" : "primary"} loading={busy === "save"} disabled={Boolean(busy)} onClick={() => submit(false)}>
            {editing && initial.status === "issued" ? "Save changes" : "Save draft"}
          </Button>
          {isDraftFlow && <Button loading={busy === "issue"} disabled={Boolean(busy)} onClick={() => submit(true)}>Save & issue</Button>}
        </div>
      </div>
    </div>
  );
}



export function PrescriptionItem({ p, onChanged, onWriteNew, showPatient }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const rev = p.revision || {};
  const issued = p.status === "issued";
  const revised = issued && p.issuedAt && new Date(p.updatedAt) - new Date(p.issuedAt) > 60000;
  const newer = rev.newerAppointment;

  const run = async (key, fn, okMsg) => {
    setBusy(key);
    setErr("");
    try {
      await fn();
      onChanged(okMsg);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy("");
    }
  };

  const remove = () => {
    if (!window.confirm("Delete this prescription permanently? This is recorded in the audit log.")) return;
    run("delete", () => api.deletePrescription(p._id), "Prescription deleted.");
  };

  if (editing) {
    return (
      <Card className="bg-slate-50 p-4">
        <p className="mb-3 text-sm font-semibold text-slate-900">Edit prescription{showPatient && p.patientId ? ` · ${p.patientId.fullName}` : ""}</p>
        <PrescriptionForm initial={p} onCancel={() => setEditing(false)} onSaved={(msg) => { setEditing(false); onChanged(msg); }} />
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{showPatient && p.patientId ? `${p.patientId.fullName} — ` : ""}{p.diagnosis}</p>
          <p className="text-xs text-slate-500">
            {p.appointmentId?.appointmentDate ? `Visit ${fmtDate(p.appointmentId.appointmentDate)} · ${to12h(p.appointmentId.startTime)} · ` : ""}
            {issued ? `Issued ${fmtStamp(p.issuedAt)}` : `Draft ${fmtStamp(p.createdAt)}`}
            {p.followUpDate ? ` · Follow-up ${fmtDate(p.followUpDate)}` : ""}
          </p>
        </div>
        <div className="flex gap-1.5">
          {revised && <Badge tone="slate">Revised</Badge>}
          <Badge tone={issued ? "blue" : "amber"}>{issued ? "Issued" : "Draft"}</Badge>
        </div>
      </div>

      <ul className="space-y-1 text-sm text-slate-700">
        {p.medicines.map((m) => (
          <li key={m._id || m.medicineName}>
            <span className="font-medium">{m.medicineName}</span> {m.strength} · {m.dosage} · {m.frequency} · {m.duration}
          </li>
        ))}
      </ul>

      {issued && rev.canRevise && (
        <Alert tone="warn">
          <p className="font-semibold">Visit before the follow-up date</p>
          <p className="text-xs">
            {newer ? `The patient has another ${newer.appointmentStatus} visit on ${fmtDate(newer.appointmentDate)} (follow-up is ${fmtDate(rev.followUpDate)}). ` : ""}
            You can revise or delete this prescription, and write a new one for that visit.
          </p>
        </Alert>
      )}
      {issued && !rev.canRevise && rev.closedReason && <p className="text-xs text-slate-400">Locked: {rev.closedReason}</p>}
      {err && <Alert tone="error">{err}</Alert>}

      <div className="flex flex-wrap gap-2">
        {!issued && (
          <Button size="sm" loading={busy === "issue"} onClick={() => run("issue", () => api.issuePrescription(p._id), "Prescription issued.")}>Issue now</Button>
        )}
        {issued && (
          <Button variant="outline" size="sm" onClick={() => openOrDownload(`/api/prescriptions/${p._id}/pdf`, `prescription-${p._id}.pdf`, true).catch((e) => setErr(e.message))}>PDF</Button>
        )}
        {rev.canRevise && <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Edit</Button>}
        {rev.canRevise && <Button variant="outline" size="sm" className="text-red-600" loading={busy === "delete"} onClick={remove}>Delete</Button>}
        {issued && rev.canRevise && newer && newer.appointmentStatus === "completed" && !newer.hasPrescription && onWriteNew && (
          <Button size="sm" onClick={() => onWriteNew(newer._id)}>Write new prescription</Button>
        )}
        {issued && rev.canRevise && newer && newer.appointmentStatus === "confirmed" && (
          <span className="self-center text-xs text-slate-500">Mark that visit as completed (dashboard) to write a new prescription.</span>
        )}
      </div>
    </Card>
  );
}