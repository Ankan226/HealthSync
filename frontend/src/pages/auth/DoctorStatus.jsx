import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Badge, Button, Card } from "@/components/ui";
import AuthLayout from "./AuthLayout";

const ClockIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-slate-500">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" strokeLinecap="round" />
  </svg>
);
const AlertIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-red-500">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6M12 16.5v.5" strokeLinecap="round" />
  </svg>
);

function Step({ n, label, sub, state }) {
  const done = state === "done";
  const current = state === "current";
  return (
    <div className="flex flex-1 flex-col items-center text-center">
      <div
        className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${
          current ? "border-blue-600 bg-blue-600 text-white" : done ? "border-slate-300 bg-white text-slate-600" : "border-slate-300 bg-white text-slate-500"
        }`}
      >
        {done ? "✓" : n}
      </div>
      <p className={`mt-2 text-xs font-semibold ${current ? "text-blue-600" : "text-slate-800"}`}>{label}</p>
      <p className="text-xs text-slate-500">{sub}</p>
    </div>
  );
}

export default function DoctorStatus() {
  const { state } = useLocation();
  const navigate = useNavigate();
  if (!state?.status) return <Navigate to="/auth" replace />;

  const { status, email, reason } = state;
  let app = null;
  try {
    const saved = JSON.parse(localStorage.getItem("vs_application"));
    if (saved && saved.email === (email || "").toLowerCase()) app = saved;
  } catch {}

  const rows = [
    ["Name", app?.fullName],
    ["Email", email],
    ["Specialty", app?.specialization],
    ["License number", app?.medicalRegistrationNumber],
  ].filter(([, v]) => v);

  const reapply = () =>
    navigate("/auth?tab=register&role=doctor", { state: { prefill: { ...(app || {}), email } } });

  return (
    <AuthLayout>
      <div className="flex flex-col items-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
          {status === "pending" ? <ClockIcon /> : <AlertIcon />}
        </div>
        <Badge tone={status === "pending" ? "amber" : "red"} className="mt-3">
          {status === "pending" ? "Pending" : "Rejected"}
        </Badge>
        <h2 className="mt-3 text-xl font-bold text-slate-900">
          {status === "pending" ? "Your application is under review" : "Your application wasn't approved"}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          {status === "pending"
            ? "An admin is verifying your license. You'll be able to sign in once you're approved."
            : "Review the reason below, update your details and submit your application again."}
        </p>
      </div>

      {status === "pending" && (
        <div className="my-6 flex items-start">
          <Step n={1} label="Submitted" sub="Done" state="done" />
          <div className="mt-3.5 h-px flex-1 bg-slate-300" />
          <Step n={2} label="Under review" sub="Current" state="current" />
          <div className="mt-3.5 h-px flex-1 bg-slate-300" />
          <Step n={3} label="Approved" sub="Upcoming" state="todo" />
        </div>
      )}

      {status === "rejected" && (
        <Card className="my-5 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">Reason for rejection</p>
          <p className="mt-1 text-sm text-slate-700">{reason || "No reason was provided."}</p>
        </Card>
      )}

      {rows.length > 0 && (
        <Card className="mb-5 bg-slate-50 p-4">
          <p className="mb-2 text-sm font-semibold text-slate-900">Application details</p>
          <dl className="space-y-1.5 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium text-slate-900">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      <div className="flex gap-3">
        {status === "rejected" && (
          <Button className="flex-1" onClick={reapply}>
            Update details and reapply
          </Button>
        )}
        <Link to="/auth" className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-center text-sm font-semibold text-slate-800 hover:bg-slate-50">
          {status === "pending" ? "Back to sign in" : "Log out"}
        </Link>
      </div>
    </AuthLayout>
  );
}