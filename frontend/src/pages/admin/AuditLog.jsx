import { useState } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { Alert, Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader, Tabs, inputCls } from "@/components/ui";

const ACTIONS = ["ALL", "READ", "CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT"];
const RESOURCES = ["doctor_profile", "user", "user_profile", "doctor_schedule", "appointment", "prescription", "medical_record"];
const TONE = { READ: "slate", CREATE: "blue", UPDATE: "amber", DELETE: "red", APPROVE: "green", REJECT: "red" };

const stamp = (d) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AuditLog() {
  const [actor, setActor] = useState("");
  const [action, setAction] = useState("ALL");
  const [resourceType, setResourceType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState("");

  const filters = { actor, action: action === "ALL" ? "" : action, resourceType, from, to };
  const { data, error, reload } = useAsync(() => api.auditLog({ ...filters, page, limit: 10 }), [actor, action, resourceType, from, to, page]);

  const reset = (setter) => (v) => {
    setter(v);
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportErr("");
    try {
      const r = await api.auditLog({ ...filters, limit: 1000 });
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [
        ["Timestamp (IST)", "Actor", "Email", "Role", "Action", "Resource type", "Resource ID", "Details", "IP address"],
        ...r.logs.map((l) => [stamp(l.createdAt), l.actor?.fullName, l.actor?.email, l.actor?.role, l.action, l.resourceType, l.resourceId, l.details, l.ipAddress]),
      ];
      const blob = new Blob([rows.map((row) => row.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `healthsync-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setExportErr(e.message);
    } finally {
      setExporting(false);
    }
  };

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  return (
    <>
      <PageHeader title="Audit Log" subtitle="Append-only entries for sensitive actions." right={<Button variant="outline" loading={exporting} onClick={exportCsv}>Export CSV</Button>} />
      {exportErr && <Alert tone="error" className="mb-4">{exportErr}</Alert>}

      <Card>
        <div className="flex flex-wrap items-end gap-4 p-4">
          <div className="min-w-[200px] flex-1">
            <p className="mb-1 text-xs font-medium text-slate-500">Actor</p>
            <input value={actor} onChange={(e) => reset(setActor)(e.target.value)} placeholder="Name or email" className={inputCls} />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Resource type</p>
            <select value={resourceType} onChange={(e) => reset(setResourceType)(e.target.value)} className={inputCls}>
              <option value="">All resource types</option>
              {RESOURCES.map((r) => <option key={r} value={r}>{r.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">From</p>
            <input type="date" value={from} onChange={(e) => reset(setFrom)(e.target.value)} className={inputCls} />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">To</p>
            <input type="date" value={to} onChange={(e) => reset(setTo)(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="border-t border-slate-100 p-4">
          <Tabs value={action} onChange={reset(setAction)} tabs={ACTIONS.map((a) => ({ value: a, label: a === "ALL" ? "All actions" : a }))} className="max-w-full overflow-x-auto" />
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Recorded events</span>
          <span>{data.total} total</span>
        </div>

        {data.logs.length === 0 ? (
          <EmptyState>No events match these filters. Events are recorded from the moment this feature is enabled.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr><th className="px-4 py-2">Timestamp (IST)</th><th>Actor</th><th>Action</th><th>Resource type</th><th>Resource ID</th><th>IP address</th></tr>
              </thead>
              <tbody>
                {data.logs.map((l) => (
                  <tr key={l._id} className="border-t border-slate-100">
                    <td className="px-4 py-3 text-slate-700">{stamp(l.createdAt)}</td>
                    <td>
                      <p className="font-medium text-slate-900">{l.actor?.fullName || "Unknown"}</p>
                      {l.actor && <Badge className="mt-0.5">{l.actor.role}</Badge>}
                    </td>
                    <td><Badge tone={TONE[l.action]}>{l.action}</Badge></td>
                    <td className="text-slate-700">{l.resourceType.replace(/_/g, " ")}</td>
                    <td className="font-mono text-xs text-slate-600" title={l.details}>{l.resourceId ? `${l.resourceId.slice(0, 8)}…` : "—"}</td>
                    <td className="font-mono text-xs text-slate-600">{l.ipAddress || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 p-4 text-xs text-slate-500">
          <span>Page {data.page} of {data.pages} · 10 per page</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      </Card>
    </>
  );
}