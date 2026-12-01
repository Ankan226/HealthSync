import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { fmtStamp } from "@/lib/format";
import { Alert, Avatar, Badge, Button, Card, EmptyState, ErrorState, Loading, PageHeader, Tabs, cn, inputCls } from "@/components/ui";

export default function AdminUsers() {
  const [params] = useSearchParams();
  const [qInput, setQInput] = useState(params.get("q") || "");
  const [q, setQ] = useState(qInput);
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => setQInput(params.get("q") || ""), [params]);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(qInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [qInput]);

  const { data, error, reload } = useAsync(
    () => api.adminUsers({ role: role === "all" ? "" : role, status: status === "all" ? "" : status, q, page, limit: 10 }),
    [role, status, q, page]
  );

  const toggle = async (u) => {
    setBusyId(u.id);
    setMsg(null);
    try {
      const r = await api.setUserStatus(u.id, !u.isActive);
      setMsg({ tone: "success", text: `${u.fullName}: ${r.message}` });
      reload();
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
    } finally {
      setBusyId(null);
    }
  };

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const statusBadge = (u) => {
    if (u.role === "doctor" && u.verificationStatus === "pending") return <Badge tone="amber">Pending approval</Badge>;
    if (u.role === "doctor" && u.verificationStatus === "rejected") return <Badge tone="red">Rejected</Badge>;
    return u.isActive ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>;
  };

  return (
    <>
      <PageHeader title="Users" subtitle="Manage doctor and patient accounts across the platform." />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <Card>
        <div className="flex flex-wrap items-end gap-4 p-4">
          <div className="min-w-[220px] flex-1">
            <p className="mb-1 text-xs font-medium text-slate-500">Search users</p>
            <input value={qInput} onChange={(e) => setQInput(e.target.value)} placeholder="Search by name or email" className={inputCls} />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Role</p>
            <Tabs value={role} onChange={(v) => { setRole(v); setPage(1); }} tabs={[{ value: "all", label: "All" }, { value: "doctor", label: "Doctor" }, { value: "patient", label: "Patient" }]} />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-slate-500">Status</p>
            <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={[{ value: "all", label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
          </div>
        </div>

        <div className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
          All users · Showing {data.users.length} of {data.total} accounts
        </div>

        {data.users.length === 0 ? (
          <EmptyState>No users match your filters.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr><th className="px-4 py-2">Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th>Created</th><th className="pr-4 text-right">Activate / deactivate</th></tr>
              </thead>
              <tbody>
                {data.users.map((u) => {
                  const locked = u.role === "doctor" && u.verificationStatus !== "approved";
                  return (
                    <tr key={u.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.fullName} src={u.profilePhotoUrl} className="h-9 w-9" />
                          <div>
                            <p className="font-semibold text-slate-900">{u.fullName}</p>
                            {u.specialization && <p className="text-xs text-slate-500">{u.specialization}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="text-slate-600">{u.email}</td>
                      <td><Badge tone={u.role === "doctor" ? "blue" : "slate"}>{u.role === "doctor" ? "Doctor" : "Patient"}</Badge></td>
                      <td>{statusBadge(u)}</td>
                      <td className="text-slate-600">{u.lastLoginAt ? fmtStamp(u.lastLoginAt) : locked ? "Not yet activated" : "Never"}</td>
                      <td className="text-slate-600">{fmtStamp(u.createdAt)}</td>
                      <td className="pr-4">
                        <div className="flex items-center justify-end gap-2">
                          {locked ? (
                            <span className="text-xs text-slate-400">Review in Doctor Approvals</span>
                          ) : (
                            <>
                              <button
                                disabled={busyId === u.id}
                                onClick={() => toggle(u)}
                                aria-label={u.isActive ? "Deactivate" : "Activate"}
                                className={cn("relative h-5 w-9 rounded-full transition disabled:opacity-50", u.isActive ? "bg-blue-600" : "bg-slate-300")}
                              >
                                <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", u.isActive ? "left-[18px]" : "left-0.5")} />
                              </button>
                              <span className="w-20 text-xs text-slate-600">{u.isActive ? "Deactivate" : "Activate"}</span>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 p-4 text-xs text-slate-500">
          <span>Deactivating blocks sign-in immediately. Data is kept, and you can reactivate at any time.</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>{data.page} of {data.pages}</span>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      </Card>
    </>
  );
}