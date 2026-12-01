import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { PrescriptionItem } from "@/components/PrescriptionTools";
import { Alert, Card, EmptyState, ErrorState, Loading, PageHeader, Tabs, inputCls } from "@/components/ui";

export default function DoctorPrescriptions() {
  const navigate = useNavigate();
  const [msg, setMsg] = useState(null);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const { data, error, reload } = useAsync(() => api.prescriptionOverview().then((r) => r.prescriptions), []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const needle = q.trim().toLowerCase();
  const list = data.filter(
    (p) =>
      (tab === "all" ||
        (tab === "draft" && p.status === "draft") ||
        (tab === "issued" && p.status === "issued") ||
        (tab === "revisable" && p.revision?.canRevise && p.status === "issued")) &&
      (!needle || `${p.patientId?.fullName || ""} ${p.diagnosis}`.toLowerCase().includes(needle))
  );
  const revisable = data.filter((p) => p.status === "issued" && p.revision?.canRevise).length;

  return (
    <>
      <PageHeader title="Prescriptions" subtitle="Prescriptions you've written. When a patient has another visit before their follow-up date, you can edit, delete or write a new one." />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "all", label: "All" },
            { value: "revisable", label: `Before follow-up (${revisable})` },
            { value: "draft", label: "Drafts" },
            { value: "issued", label: "Issued" },
          ]}
        />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by patient or diagnosis" className={`${inputCls} max-w-xs`} />
      </div>

      {list.length === 0 ? (
        <Card><EmptyState>{data.length === 0 ? "No prescriptions yet. Open a patient's record to write one." : "No prescriptions match this view."}</EmptyState></Card>
      ) : (
        <div className="space-y-3">
          {list.map((p) => (
            <PrescriptionItem
              key={p._id}
              p={p}
              showPatient
              onChanged={(text) => {
                setMsg({ tone: "success", text });
                reload();
              }}
              onWriteNew={(apptId) => p.patientId && navigate(`/doctor/patients/${p.patientId._id}?newRx=${apptId}`)}
            />
          ))}
        </div>
      )}
    </>
  );
}