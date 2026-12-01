import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useAsync } from "@/lib/hooks";
import { byDateAsc, isUpcoming, patientNotifications, statusBadge } from "@/lib/appointments";
import { doctorLabel, fmtDate, prescriptionIsActive, to12h } from "@/lib/format";
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, Loading, Notifications, PageHeader, StatCard } from "@/components/ui";

export default function PatientDashboard() {
  const { user } = useAuth();
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);
  const { data, error, reload } = useAsync(async () => {
    const [a, p] = await Promise.all([api.myAppointments(), api.myPrescriptions()]);
    return { appts: a.appointments, rx: p.prescriptions };
  }, []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const upcoming = data.appts.filter(isUpcoming).sort(byDateAsc);
  const completed = data.appts.filter((a) => a.appointmentStatus === "completed").length;
  const activeRx = data.rx.filter(prescriptionIsActive);

  const cancel = async (id) => {
    if (!window.confirm("Cancel this appointment?")) return;
    setBusyId(id);
    setMsg(null);
    try {
      await api.cancelAppointment(id);
      await reload();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Patient Dashboard"
        subtitle={`Welcome back, ${user.fullName.split(" ")[0]}. Here's your care at a glance.`}
        right={<span className="text-sm text-slate-500">{fmtDate(new Date(), { weekday: "long", month: "short", day: "numeric", year: "numeric" })}</span>}
      />
      {msg && <Alert tone="error" className="mb-4">{msg}</Alert>}

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Upcoming" value={upcoming.length} hint={upcoming[0] ? `Next visit ${fmtDate(upcoming[0].appointmentDate, { month: "short", day: "numeric" })}` : "No visits scheduled"} />
        <StatCard label="Completed" value={completed} hint="Completed consultations" />
        <StatCard label="Active Prescriptions" value={activeRx.length} hint="Your current prescriptions" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Upcoming Appointments" action={<Link to="/patient/appointments" className="text-xs font-medium text-blue-600">View all</Link>} />
          {upcoming.length === 0 ? (
            <EmptyState>
              No upcoming appointments. <Link to="/patient/find-doctor" className="font-medium text-blue-600">Find a doctor</Link>
            </EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.slice(0, 3).map((a) => {
                const b = statusBadge(a);
                return (
                  <li key={a._id} className="flex items-center gap-3 px-5 py-4">
                    <Avatar name={doctorLabel(a.doctorId)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{doctorLabel(a.doctorId)}</p>
                      <p className="text-xs text-slate-500">{a.doctorId?.specialization}</p>
                      <p className="text-xs text-slate-500">{fmtDate(a.appointmentDate, { month: "short", day: "numeric" })} · {to12h(a.startTime)}</p>
                    </div>
                    <Badge tone={b.tone}>{b.label}</Badge>
                    <Button variant="outline" size="sm" loading={busyId === a._id} onClick={() => cancel(a._id)}>Cancel</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Notifications items={patientNotifications(data.appts, data.rx)} />
      </div>

      <Card className="mt-6">
        <CardHeader title="Active Prescriptions" action={<Link to="/patient/prescriptions" className="text-xs font-medium text-blue-600">View prescriptions</Link>} />
        {activeRx.length === 0 ? (
          <EmptyState>No active prescriptions.</EmptyState>
        ) : (
          <div className="grid gap-4 p-5 md:grid-cols-2">
            {activeRx.slice(0, 2).map((p) => (
              <div key={p._id} className="rounded-lg bg-slate-50 p-4">
                <div className="flex items-start justify-between">
                  <p className="text-sm font-semibold text-slate-900">{p.medicines.map((m) => m.medicineName).join(", ")}</p>
                  <Badge tone="blue">Active</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">{p.diagnosis}</p>
                <p className="mt-1 text-xs text-slate-500">{doctorLabel(p.doctorId)} · {p.doctorId?.specialization}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}