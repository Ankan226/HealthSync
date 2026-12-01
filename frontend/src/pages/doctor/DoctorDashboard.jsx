import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useAsync } from "@/lib/hooks";
import { byDateAsc, doctorNotifications, statusBadge } from "@/lib/appointments";
import { dateKey, fmtDate, to12h, todayIST, withDr } from "@/lib/format";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, ErrorState, Loading, Notifications, PageHeader, StatCard } from "@/components/ui";

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);
  const { data, error, reload } = useAsync(async () => {
    const [a, p] = await Promise.all([api.doctorAppointments(), api.doctorPrescriptions()]);
    return { appts: a.appointments.filter((x) => x.patientId), rx: p.prescriptions };
  }, []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const today = todayIST();
  const todays = data.appts.filter((a) => dateKey(a.appointmentDate) === today && a.appointmentStatus !== "cancelled").sort(byDateAsc);
  const completedToday = todays.filter((a) => a.appointmentStatus === "completed").length;
  const withRx = new Set(data.rx.map((p) => p.appointmentId?._id));
  const pendingRecords = data.appts.filter((a) => a.appointmentStatus === "completed" && !withRx.has(a._id)).length;
  const totalPatients = new Set(data.appts.map((a) => a.patientId._id)).size;

  const act = async (id, fn, okText) => {
    setBusyId(id);
    setMsg(null);
    try {
      await fn(id);
      setMsg({ tone: "success", text: okText });
      await reload();
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Doctor Dashboard"
        subtitle={`Welcome back, ${withDr(user.fullName)}. Here's your day at a glance.`}
        right={<span className="text-sm text-slate-500">{fmtDate(today, { weekday: "long", month: "short", day: "numeric", year: "numeric" })}</span>}
      />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Today's Appointments" value={todays.length} hint={`${completedToday} completed · ${todays.length - completedToday} remaining`} />
        <StatCard label="Pending Records" value={pendingRecords} hint="Completed visits without a prescription" />
        <StatCard label="Total Patients" value={totalPatients} hint="Patients in your care" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Today's Schedule" subtitle={`${todays.length} appointment${todays.length === 1 ? "" : "s"}`} action={<Link to="/doctor/schedule" className="text-xs font-medium text-blue-600">View all</Link>} />
          {todays.length === 0 ? (
            <EmptyState>No appointments today.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {todays.map((a) => {
                const b = statusBadge(a);
                const cashDue = a.paymentMethod === "cash" && a.paymentStatus === "pending" && a.appointmentStatus !== "cancelled";
                return (
                  <li key={a._id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <span className="w-20 text-sm font-semibold text-slate-900">{to12h(a.startTime)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{a.patientId.fullName}</p>
                      {a.reasonForVisit && <p className="text-xs text-slate-600">Reason: {a.reasonForVisit}</p>}
                      <p className="text-xs text-slate-500">{a.paymentMethod.toUpperCase()} · {a.paymentStatus}</p>
                    </div>
                    <Badge tone={b.tone}>{b.label}</Badge>
                    <div className="flex flex-wrap gap-2">
                      {cashDue && (
                        <Button variant="outline" size="sm" loading={busyId === a._id + "p"} onClick={() => act(a._id + "p", () => api.markCashPaid(a._id), "Cash payment marked as paid.")}>
                          Mark paid
                        </Button>
                      )}
                      <Link to={`/doctor/patients/${a.patientId._id}`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                        Open record
                      </Link>
                      {a.appointmentStatus === "confirmed" && (
                        <Button size="sm" loading={busyId === a._id} onClick={() => act(a._id, api.completeAppointment, "Appointment marked as completed.")}>
                          Complete
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Notifications items={doctorNotifications(data.appts, data.rx)} />
      </div>
    </>
  );
}