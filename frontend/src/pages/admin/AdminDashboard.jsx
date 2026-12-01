import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader, StatCard } from "@/components/ui";

const fmtTime = (d) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const verb = { READ: "viewed", CREATE: "created", UPDATE: "updated", DELETE: "deleted", APPROVE: "approved", REJECT: "rejected" };

export default function AdminDashboard() {
  const { data, error, reload } = useAsync(async () => {
    const [s, a] = await Promise.all([api.adminStats(), api.auditLog({ limit: 6 })]);
    return { stats: s.stats, logs: a.logs };
  }, []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;
  const { stats, logs } = data;

  return (
    <>
      <PageHeader title="Admin Dashboard" subtitle="An overview of the care platform and review queues." />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending Applications" value={stats.pendingApplications} hint="Awaiting license review" />
        <StatCard label="Active Doctors" value={stats.activeDoctors} hint="Approved and active" />
        <StatCard label="Active Patients" value={stats.activePatients} hint="Registered and active" />
        <StatCard label="Appointments Today" value={stats.appointmentsToday} hint={`${stats.totalAppointments} in total`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Recent activity" action={<Link to="/admin/audit-log" className="text-xs font-medium text-blue-600">View audit log</Link>} />
          {logs.length === 0 ? (
            <EmptyState>No activity recorded yet. Actions from now on will appear here.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {logs.map((l) => (
                <li key={l._id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {l.actor?.fullName || "Unknown"} {verb[l.action]} {l.resourceType.replace(/_/g, " ")}
                    </p>
                    <p className="truncate text-xs text-slate-500">{l.details}</p>
                  </div>
                  <span className="whitespace-nowrap text-xs text-slate-400">{fmtTime(l.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="System status" subtitle="Core services" />
          <div className="divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between px-5 py-3"><span>API</span><Badge tone="green">Operational</Badge></div>
            <div className="flex items-center justify-between px-5 py-3"><span>Database</span><Badge tone="green">Operational</Badge></div>
          </div>
        </Card>
      </div>
    </>
  );
}