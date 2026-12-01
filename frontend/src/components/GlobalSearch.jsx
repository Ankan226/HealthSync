import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { doctorLabel } from "@/lib/format";
import { cn } from "@/components/ui";

export default function GlobalSearch({ role, pages }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  
  const load = async () => {
    if (data || loading) return;
    setLoading(true);
    try {
      if (role === "patient") {
        const [d, a, p] = await Promise.all([api.doctors(), api.myAppointments(), api.myPrescriptions()]);
        setData({ doctors: d.doctors, appts: a.appointments, rx: p.prescriptions });
      } else if (role === "doctor") {
        const [a, p] = await Promise.all([api.doctorAppointments(), api.doctorPrescriptions()]);
        setData({ appts: a.appointments, rx: p.prescriptions });
      } else {
        const [u, d] = await Promise.all([api.adminUsers({ limit: 100 }), api.adminDoctors("pending")]);
        setData({ users: u.users, pending: d.doctors });
      }
    } catch {
      setData({});
    } finally {
      setLoading(false);
    }
  };

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const has = (...vals) => vals.some((v) => String(v || "").toLowerCase().includes(t));
    const out = [];

    pages
      .filter((p) => has(p.label))
      .forEach((p) => out.push({ key: "p" + p.to, group: "Pages", label: p.label, sub: "Open page", to: p.to }));

    if (data) {
      if (role === "patient") {
        (data.doctors || [])
          .filter((d) => has(d.name, d.specialization, d.qualification))
          .slice(0, 5)
          .forEach((d) =>
            out.push({ key: "d" + d.doctorId, group: "Doctors", label: d.name, sub: `${d.specialization} · ₹${d.consultationFee}`, to: `/patient/find-doctor?q=${encodeURIComponent(d.name)}` })
          );
        (data.appts || [])
          .filter((a) => has(doctorLabel(a.doctorId), a.doctorId?.specialization, a.reasonForVisit, a.appointmentStatus))
          .slice(0, 4)
          .forEach((a) =>
            out.push({ key: "a" + a._id, group: "Appointments", label: `${doctorLabel(a.doctorId)} · ${a.doctorId?.specialization || ""}`, sub: `${a.appointmentDate.slice(0, 10)} · ${a.reasonForVisit || a.appointmentStatus}`, to: "/patient/appointments" })
          );
        (data.rx || [])
          .filter((p) => has(p.diagnosis, p.medicines.map((m) => m.medicineName).join(" ")))
          .slice(0, 4)
          .forEach((p) =>
            out.push({ key: "r" + p._id, group: "Prescriptions", label: p.diagnosis, sub: p.medicines.map((m) => m.medicineName).join(", "), to: "/patient/prescriptions" })
          );
      } else if (role === "doctor") {
        const patients = new Map();
        (data.appts || []).forEach((a) => a.patientId && patients.set(a.patientId._id, a.patientId));
        [...patients.values()]
          .filter((p) => has(p.fullName, p.email))
          .slice(0, 6)
          .forEach((p) => out.push({ key: "pt" + p._id, group: "Patients", label: p.fullName, sub: p.email, to: `/doctor/patients/${p._id}` }));
        (data.rx || [])
          .filter((p) => has(p.diagnosis, p.patientId?.fullName, p.medicines.map((m) => m.medicineName).join(" ")))
          .slice(0, 4)
          .forEach((p) =>
            out.push({ key: "r" + p._id, group: "Prescriptions", label: `${p.patientId?.fullName || "Patient"} — ${p.diagnosis}`, sub: p.status, to: "/doctor/prescriptions" })
          );
      } else {
        (data.users || [])
          .filter((u) => has(u.fullName, u.email))
          .slice(0, 6)
          .forEach((u) => out.push({ key: "u" + u.id, group: "Users", label: u.fullName, sub: `${u.role} · ${u.email}`, to: `/admin/users?q=${encodeURIComponent(u.email)}` }));
        (data.pending || [])
          .filter((d) => has(d.userId?.fullName, d.specialization, d.medicalRegistrationNumber))
          .slice(0, 4)
          .forEach((d) => out.push({ key: "ap" + d._id, group: "Pending applications", label: d.userId?.fullName, sub: d.specialization, to: "/admin/approvals" }));
      }
    }
    return out.slice(0, 10);
  }, [q, data, role, pages]);

  const go = (to) => {
    setOpen(false);
    setQ("");
    navigate(to);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") setOpen(false);
    if (e.key === "Enter") {
      e.preventDefault();
      if (results[0]) go(results[0].to);
      else if (role === "patient" && q.trim()) go(`/patient/find-doctor?q=${encodeURIComponent(q.trim())}`);
    }
  };

  return (
    <div ref={box} className="relative hidden sm:block">
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          load();
        }}
        onKeyDown={onKeyDown}
        placeholder="Search HealthSync"
        className="w-72 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-100"
      />
      {open && q.trim() && (
        <div className="absolute right-0 top-full z-40 mt-2 w-96 max-w-[90vw] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {loading && !results.length ? (
            <p className="p-4 text-sm text-slate-500">Searching…</p>
          ) : results.length === 0 ? (
            <p className="p-4 text-sm text-slate-500">No results for “{q.trim()}”.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1">
              {results.map((r, i) => (
                <li key={r.key}>
                  {(i === 0 || results[i - 1].group !== r.group) && (
                    <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{r.group}</p>
                  )}
                  <button onClick={() => go(r.to)} className={cn("block w-full px-4 py-2 text-left hover:bg-slate-50")}>
                    <p className="truncate text-sm font-medium text-slate-900">{r.label}</p>
                    <p className="truncate text-xs text-slate-500">{r.sub}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}