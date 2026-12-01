import { useState } from "react";
import { api, assetUrl } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { fmtStamp, money } from "@/lib/format";
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, ErrorState, Field, Loading, PageHeader, StatCard, Tabs, inputCls } from "@/components/ui";

export default function DoctorApprovals() {
  const [tab, setTab] = useState("pending");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [msg, setMsg] = useState(null);

  const stats = useAsync(() => api.adminStats().then((r) => r.stats), []);
  const list = useAsync(() => api.adminDoctors(tab).then((r) => r.doctors), [tab]);

  const refresh = () => {
    stats.reload();
    list.reload();
  };

  const approve = async (d) => {
    if (!window.confirm(`Approve ${d.userId?.fullName}?`)) return;
    setBusyId(d._id);
    setMsg(null);
    try {
      await api.approveDoctor(d._id);
      setMsg({ tone: "success", text: `${d.userId?.fullName} approved.` });
      refresh();
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
    } finally {
      setBusyId(null);
    }
  };

  const reject = async () => {
    if (!reason.trim()) return setMsg({ tone: "error", text: "Please provide a reason for rejection." });
    setBusyId(rejecting._id);
    setMsg(null);
    try {
      await api.rejectDoctor(rejecting._id, reason.trim());
      setMsg({ tone: "success", text: `${rejecting.userId?.fullName}'s application was rejected.` });
      setRejecting(null);
      setReason("");
      refresh();
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
    } finally {
      setBusyId(null);
    }
  };

  if (!list.data) return list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : <Loading />;
  const s = stats.data;
  const rows = list.data;

  return (
    <>
      <PageHeader title="Doctor Approvals" subtitle="Review doctor applications before activating their accounts." />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <div className="mb-5 grid gap-4 md:grid-cols-3">
        <StatCard label="Pending" value={s ? s.pendingApplications : "—"} hint="Awaiting license review" />
        <StatCard label="Approved" value={s ? s.approvedApplications : "—"} hint="Reviewed and approved" />
        <StatCard label="Rejected" value={s ? s.rejectedApplications : "—"} hint="Not approved" />
      </div>

      <Tabs
        className="mb-4"
        value={tab}
        onChange={(t) => {
          setTab(t);
          setRejecting(null);
        }}
        tabs={[
          { value: "pending", label: "Pending" },
          { value: "approved", label: "Approved" },
          { value: "rejected", label: "Rejected" },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className={rejecting ? "" : "lg:col-span-2"}>
          <CardHeader title={`${tab[0].toUpperCase()}${tab.slice(1)} applications`} action={<span className="text-xs text-slate-500">{rows.length} application{rows.length === 1 ? "" : "s"}</span>} />
          {rows.length === 0 ? (
            <EmptyState>No {tab} applications.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Name</th><th>Specialty</th><th>License no.</th><th>Experience</th><th>Fee</th>
                    <th>{tab === "pending" ? "Applied" : "Reviewed"}</th>
                    <th className="pr-4 text-right">{tab === "pending" ? "Actions" : tab === "rejected" ? "Reason" : ""}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d._id} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={d.userId?.fullName} src={d.userId?.profilePhotoUrl} className="h-9 w-9" />
                          <div>
                            <p className="font-semibold text-slate-900">{d.userId?.fullName}</p>
                            <p className="text-xs text-slate-500">{d.userId?.email}</p>
                            <Badge tone={tab === "pending" ? "amber" : tab === "approved" ? "green" : "red"} className="mt-1">{tab}</Badge>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-slate-700">{d.specialization}<p className="text-xs text-slate-500">{d.qualification}</p></td>
                      <td className="py-3 text-slate-700">
                        {d.medicalRegistrationNumber}
                        <a href={assetUrl(d.licenseDocumentUrl)} target="_blank" rel="noreferrer" className="block text-xs font-medium text-blue-600">View license</a>
                      </td>
                      <td className="py-3 text-slate-700">{d.experience} yrs</td>
                      <td className="py-3 text-slate-700">{money(d.consultationFee)}</td>
                      <td className="py-3 text-slate-700">{fmtStamp(tab === "pending" ? d.createdAt : d.updatedAt)}</td>
                      <td className="py-3 pr-4">
                        {tab === "pending" ? (
                          <div className="flex justify-end gap-2">
                            <Button size="sm" loading={busyId === d._id && !rejecting} onClick={() => approve(d)}>Approve</Button>
                            <Button variant="outline" size="sm" onClick={() => { setRejecting(d); setReason(""); setMsg(null); }}>Reject</Button>
                          </div>
                        ) : tab === "rejected" ? (
                          <p className="max-w-[200px] text-right text-xs text-slate-600">{d.rejectionReason || "—"}</p>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {rejecting && (
          <Card className="h-fit p-5">
            <p className="text-xs text-slate-400">Reject application</p>
            <p className="text-sm font-semibold text-slate-900">{rejecting.userId?.fullName}</p>
            <Field label="Reason" required className="mt-4" hint="Shown to the doctor so they can fix and reapply.">
              <textarea rows={4} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. License number could not be verified." className={inputCls} />
            </Field>
            <div className="mt-4 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setRejecting(null)}>Cancel</Button>
              <Button variant="danger" className="flex-1" loading={busyId === rejecting._id} onClick={reject}>Reject</Button>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}