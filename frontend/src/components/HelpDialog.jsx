import { useNavigate } from "react-router-dom";
import { Button, Modal } from "@/components/ui";

const SUPPORT = import.meta.env.VITE_SUPPORT_EMAIL || "support@healthsync.com";

const TIPS = {
  patient: [
    ["Book an appointment", "Open Find Doctor, pick a doctor, choose a highlighted date and time, tell the doctor why you're visiting, then pay online or choose cash."],
    ["Finish a held payment", "Online bookings hold your slot for 10 minutes. If it expires, open Appointments and tap Pay now."],
    ["Cancel a visit", "Appointments → Upcoming → Cancel, then choose a reason."],
    ["Prescriptions and reports", "Download prescription PDFs from Prescriptions. In Medical History you can view reports and get an AI explanation."],
    ["Not sure who to see?", "Use the symptom assistant on Find Doctor. It gives guidance only, not a diagnosis."],
  ],
  doctor: [
    ["Set your hours", "Availability → turn days on, pick start/end and slot length, then Save. Patients only see dates that have open slots."],
    ["Complete a visit", "On the Dashboard, tap Complete once a confirmed visit is done. You can then write a prescription."],
    ["Cash payments", "For cash bookings, use Mark paid after you collect the fee."],
    ["Records and prescriptions", "Open a patient's record to upload reports or write a prescription (draft first, then issue)."],
    ["Update your profile", "Profile lets you change your photo, bio, fee and experience. Specialty and license changes need admin review."],
  ],
  admin: [
    ["Review applications", "Doctor Approvals → open the license document, then Approve or Reject with a reason the doctor will see."],
    ["Manage accounts", "Users lets you deactivate or reactivate doctors and patients. Deactivated users are signed out immediately."],
    ["Audit trail", "Audit Log lists sensitive actions. Entries are append-only and can be exported to CSV."],
  ],
};

export default function HelpDialog({ open, onClose, role }) {
  const navigate = useNavigate();
  return (
    <Modal open={open} onClose={onClose} title="How can we help?">
      <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
        {TIPS[role].map(([title, text]) => (
          <div key={title} className="rounded-lg bg-slate-50 p-3">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="mt-0.5 text-xs leading-5 text-slate-600">{text}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {role === "patient" && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              onClose();
              navigate("/patient/find-doctor");
            }}
          >
            Describe my symptoms
          </Button>
        )}
        <a
          href={`mailto:${SUPPORT}?subject=HealthSync%20support`}
          className="block rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-blue-700"
        >
          Contact support · {SUPPORT}
        </a>
        <p className="text-center text-xs text-slate-500">In a medical emergency, call your local emergency number (112 in India).</p>
        <Button variant="ghost" className="w-full" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}