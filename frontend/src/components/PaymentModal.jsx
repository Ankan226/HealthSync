import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { Alert, Button, Modal } from "@/components/ui";

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(new Error("Could not load Razorpay checkout."));
    document.body.appendChild(s);
  });
}


export default function PaymentModal({ appointmentId, fee, order, expiresAt, onClose, onFinished }) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(expiresAt) - Date.now()));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, new Date(expiresAt) - Date.now())), 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor(left / 1000) % 60).padStart(2, "0");
  const expired = left <= 0;

  const verify = async (body) => {
    setBusy(true);
    setErr("");
    try {
      const r = await api.verifyPayment(appointmentId, body);
      onFinished({ ok: r.payment?.paymentStatus === "paid", message: r.message });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const payWithRazorpay = async () => {
    setErr("");
    try {
      await loadRazorpay();
      const rz = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: "VitalSync",
        description: "Consultation fee",
        handler: (r) =>
          verify({
            razorpay_order_id: r.razorpay_order_id,
            razorpay_payment_id: r.razorpay_payment_id,
            razorpay_signature: r.razorpay_signature,
          }),
      });
      rz.open();
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <Modal open onClose={onClose} title="Complete your payment">
      <div className="space-y-3">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Consultation fee</span>
            <span className="font-semibold text-slate-900">{money(fee)}</span>
          </div>
          <div className="mt-1 flex justify-between">
            <span className="text-slate-500">Slot held for</span>
            <span className={expired ? "font-semibold text-red-600" : "font-semibold text-slate-900"}>
              {expired ? "Expired" : `${mm}:${ss}`}
            </span>
          </div>
        </div>

        {expired && (
          <Alert tone="warn">The 10-minute hold has ended. Retry from My Appointments to get a new payment order.</Alert>
        )}
        {err && <Alert tone="error">{err}</Alert>}

        {order.paymentMode === "mock" ? (
          <>
            <Alert tone="info">Mock payment mode — no real money is charged.</Alert>
            <div className="flex gap-2">
              <Button className="flex-1" loading={busy} disabled={expired} onClick={() => verify({ orderId: order.orderId, paymentResult: "success" })}>
                Simulate success
              </Button>
              <Button variant="outline" className="flex-1" disabled={busy || expired} onClick={() => verify({ orderId: order.orderId, paymentResult: "failed" })}>
                Simulate failure
              </Button>
            </div>
          </>
        ) : (
          <Button className="w-full" loading={busy} disabled={expired} onClick={payWithRazorpay}>
            Pay {money(fee)} with Razorpay
          </Button>
        )}

        <Button variant="ghost" className="w-full" onClick={onClose}>
          Pay later
        </Button>
      </div>
    </Modal>
  );
}