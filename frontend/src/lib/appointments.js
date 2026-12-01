import { dateKey, doctorLabel, fmtDate, to12h, todayIST } from "./format";

export const isCancelled = (a) => a.appointmentStatus === "cancelled";
export const isUpcoming = (a) =>
  ["pending", "confirmed"].includes(a.appointmentStatus) && dateKey(a.appointmentDate) >= todayIST();
export const isPast = (a) => !isCancelled(a) && !isUpcoming(a);
export const needsPayment = (a) =>
  a.appointmentStatus === "pending" && ["upi", "card"].includes(a.paymentMethod) && a.paymentStatus !== "paid";

export const byDateAsc = (a, b) =>
  (dateKey(a.appointmentDate) + a.startTime).localeCompare(dateKey(b.appointmentDate) + b.startTime);
export const byDateDesc = (a, b) => byDateAsc(b, a);

export function statusBadge(a) {
  if (a.appointmentStatus === "cancelled") return { label: "Cancelled", tone: "slate" };
  if (a.appointmentStatus === "completed") return { label: "Completed", tone: "green" };
  if (a.appointmentStatus === "confirmed") return { label: "Booked", tone: "blue" };
  return needsPayment(a) ? { label: "Payment pending", tone: "amber" } : { label: "Pending", tone: "amber" };
}


export function patientNotifications(appts = [], rx = []) {
  const out = [];
  [...appts]
    .filter((a) => a.appointmentStatus === "confirmed" && isUpcoming(a))
    .sort(byDateAsc)
    .slice(0, 2)
    .forEach((a) =>
      out.push({
        id: "c" + a._id,
        title: "Appointment confirmed",
        body: `${doctorLabel(a.doctorId)} · ${fmtDate(a.appointmentDate)} at ${to12h(a.startTime)}`,
      })
    );
  appts
    .filter(needsPayment)
    .slice(0, 2)
    .forEach((a) =>
      out.push({
        id: "p" + a._id,
        title: "Payment pending",
        body: `${fmtDate(a.appointmentDate)} at ${to12h(a.startTime)} — complete payment to confirm.`,
      })
    );
  if (rx.length)
    out.push({ id: "rx", title: "Your prescriptions are ready", body: `${rx.length} issued prescription(s) in your care plan` });
  return out.slice(0, 4);
}

export function doctorNotifications(appts = [], rx = []) {
  const today = todayIST();
  const out = [];
  const withRx = new Set(rx.map((p) => p.appointmentId?._id));
  const pending = appts.filter((a) => a.appointmentStatus === "completed" && !withRx.has(a._id)).length;
  if (pending)
    out.push({ id: "pending", title: "Records awaiting review", body: `${pending} completed visit(s) have no prescription yet.` });
  appts
    .filter((a) => dateKey(a.appointmentDate) === today && a.appointmentStatus === "cancelled")
    .slice(0, 2)
    .forEach((a) =>
      out.push({
        id: "x" + a._id,
        title: "Appointment cancelled",
        body: `${a.patientId?.fullName || "A patient"} · ${to12h(a.startTime)} is now open.`,
      })
    );
  appts
    .filter((a) => dateKey(a.appointmentDate) === today && a.appointmentStatus === "completed")
    .slice(0, 2)
    .forEach((a) =>
      out.push({
        id: "d" + a._id,
        title: "Visit completed",
        body: `${a.patientId?.fullName || "A patient"} · ${to12h(a.startTime)} marked completed.`,
      })
    );
  return out.slice(0, 4);
}