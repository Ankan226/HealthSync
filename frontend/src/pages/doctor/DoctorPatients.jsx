import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { byDateAsc } from "@/lib/appointments";
import { dateKey, fmtDate, to12h, todayIST } from "@/lib/format";
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader, Tabs, inputCls } from "@/components/ui";

const PER_PAGE = 8;

function buildPatients(appts) {
  const today = todayIST();
  const map = new Map();
  [...appts].sort(byDateAsc).forEach((a) => {
    if (!a.patientId) return;
    const p = map.get(a.patientId._id) || { id: a.patientId._id, name: a.patientId.fullName, email: a.patientId.email, last: null, next: null };
    const d = dateKey(a.appointmentDate);
    if (a.appointmentStatus === "completed") p.last = a;
    if (!p.next && ["pending", "confirmed"].includes(a.appointmentStatus) && d >= today) p.next = a;
    map.set(p.id, p);
  });
  return [...map.values()];
}

export default function DoctorPatients() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const { data, error, reload } = useAsync(() => api.doctorAppointments().then((r) => r.appointments), []);
  const patients = useMemo(() => buildPatients(data || []), [data]);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const month = todayIST().slice(0, 7);
  const filtered = patients.filter(
    (p) => p.name.toLowerCase().includes(q.toLowerCase()) && (filter === "all" || (p.last && dateKey(p.last.appointmentDate).startsWith(month)))
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <>
      <PageHeader title="Patients" subtitle="View patients in your care and open their medical records." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search patients by name" className={`${inputCls} max-w-xs`} />
          <Tabs value={filter} onChange={(f) => { setFilter(f); setPage(1); }} tabs={[{ value: "all", label: "All" }, { value: "month", label: "Seen this month" }]} />
        </div>
        <p className="px-4 pb-2 text-xs text-slate-500">{patients.length} patient{patients.length === 1 ? "" : "s"} in your care</p>

        {rows.length === 0 ? (
          <EmptyState>No patients found.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr><th className="px-4 py-2">Patient name</th><th>Last visit</th><th>Next appointment</th><th>Status</th><th className="pr-4 text-right">Action</th></tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={p.name} className="h-9 w-9" />
                        <div><p className="font-semibold text-slate-900">{p.name}</p><p className="text-xs text-slate-500">{p.email}</p></div>
                      </div>
                    </td>
                    <td className="text-slate-600">{p.last ? fmtDate(p.last.appointmentDate) : "No previous visit"}</td>
                    <td className="text-slate-600">
                      {p.next ? (<><p className="font-medium text-slate-900">{fmtDate(p.next.appointmentDate, { month: "short", day: "numeric" })} · {to12h(p.next.startTime)}</p></>) : "—"}
                    </td>
                    <td>{p.next ? <Badge tone="blue">Booked</Badge> : <Badge>No upcoming</Badge>}</td>
                    <td className="pr-4 text-right">
                      <Link to={`/doctor/patients/${p.id}`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50">Open record</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 p-4 text-xs text-slate-500">
          <span>Showing {rows.length ? (current - 1) * PER_PAGE + 1 : 0}–{(current - 1) * PER_PAGE + rows.length} of {filtered.length} patients</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</Button>
            <span>{current} of {pages}</span>
            <Button variant="outline" size="sm" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</Button>
          </div>
        </div>
      </Card>
    </>
  );
}