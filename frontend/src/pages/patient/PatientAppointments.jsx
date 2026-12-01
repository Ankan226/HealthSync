import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { byDateAsc, byDateDesc, isCancelled, isPast, isUpcoming, needsPayment, statusBadge } from "@/lib/appointments";
import { doctorLabel, fmtDate, money, to12h } from "@/lib/format";
import { Alert, Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, Loading, Modal, PageHeader, Tabs, inputCls } from "@/components/ui";
import PaymentModal from "@/components/PaymentModal";

const REASONS = ["Schedule conflict", "Feeling better", "Found another doctor", "Booked by mistake", "Other"];

export default function PatientAppointments() {
  const [tab, setTab] = useState("upcoming");
  const [cancelling, setCancelling] = useState(null);
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [payment, setPayment] = useState(null);
  const [payBusy, setPayBusy] = useState(null);
  const { data, error, reload } = useAsync(() => api.myAppointments().then((r) => r.appointments), []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const groups = {
    upcoming: data.filter(isUpcoming).sort(byDateAsc),
    past: data.filter(isPast).sort(byDateDesc),
    cancelled: data.filter(isCancelled).sort(byDateDesc),
  };
  const list = groups[tab];

  const confirmCancel = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.cancelAppointment(cancelling._id, reason);
      setCancelling(null);
      setMsg({ tone: "success", text: "Appointment cancelled." });
      await reload();
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
      setCancelling(null);
    } finally {
      setBusy(false);
    }
  };

  const payNow = async (a) => {
    setPayBusy(a._id);
    setMsg(null);
    try {
      const r = await api.createPaymentOrder(a._id);
      setPayment({ appointment: a, order: r, expiresAt: r.expiresAt });
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
      reload();
    } finally {
      setPayBusy(null);
    }
  };

  return (
    <>
      <PageHeader title="My Appointments" subtitle="Review your visits and manage upcoming appointments." />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: "upcoming", label: `Upcoming (${groups.upcoming.length})` },
          { value: "past", label: "Past" },
          { value: "cancelled", label: "Cancelled" },
        ]}
      />

      {list.length === 0 ? (
        <Card>
          <EmptyState>
            Nothing here yet.{" "}
            {tab === "upcoming" && <Link to="/patient/find-doctor" className="font-medium text-blue-600">Book an appointment</Link>}
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((a) => {
            const b = statusBadge(a);
            return (
              <Card key={a._id} className="flex flex-wrap items-center gap-4 p-4">
                <Avatar name={doctorLabel(a.doctorId)} className="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{doctorLabel(a.doctorId)}</p>
                  <p className="text-xs text-slate-500">{a.doctorId?.specialization} · {a.doctorId?.qualification}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {fmtDate(a.appointmentDate)} · {to12h(a.startTime)} – {to12h(a.endTime)} · {money(a.consultationFee)} · {a.paymentMethod.toUpperCase()} ({a.paymentStatus})
                  </p>
                  {a.reasonForVisit && <p className="mt-1 text-xs text-slate-500">Reason: {a.reasonForVisit}</p>}
                </div>
                <Badge tone={b.tone}>{b.label}</Badge>
                {tab === "upcoming" && (
                  <div className="flex gap-2">
                    {needsPayment(a) && (
                      <Button size="sm" loading={payBusy === a._id} onClick={() => payNow(a)}>Pay now</Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => setCancelling(a)}>Cancel</Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(cancelling)} onClose={() => setCancelling(null)} title="Cancel this appointment?">
        {cancelling && (
          <div className="space-y-3">
            <p className="text-sm text-slate-500">Please select a reason for cancelling your upcoming visit.</p>
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">{doctorLabel(cancelling.doctorId)}</p>
              <p className="text-xs text-slate-500">{cancelling.doctorId?.specialization}</p>
              <p className="text-xs text-slate-500">{fmtDate(cancelling.appointmentDate)} · {to12h(cancelling.startTime)}</p>
            </div>
            <Field label="Reason">
              <select className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Button variant="outline" className="w-full" onClick={() => setCancelling(null)}>Keep appointment</Button>
            <Button className="w-full" loading={busy} onClick={confirmCancel}>Cancel appointment</Button>
          </div>
        )}
      </Modal>

      {payment && (
        <PaymentModal
          appointmentId={payment.appointment._id}
          fee={payment.appointment.consultationFee}
          order={payment.order}
          expiresAt={payment.expiresAt}
          summary={{
            doctor: doctorLabel(payment.appointment.doctorId),
            when: `${fmtDate(payment.appointment.appointmentDate)} · ${to12h(payment.appointment.startTime)}`,
            reason: payment.appointment.reasonForVisit,
          }}
          onClose={() => setPayment(null)}
          onFinished={({ ok, message }) => {
            setPayment(null);
            setMsg({ tone: ok ? "success" : "error", text: message });
            reload();
          }}
        />
      )}
    </>
  );
}