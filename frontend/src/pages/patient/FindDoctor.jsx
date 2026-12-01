import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { addDays, fmtDate, money, to12h, todayIST } from "@/lib/format";
import { Alert, Avatar, Badge, Button, Card, CardHeader, Field, PageHeader, Spinner, cn, inputCls } from "@/components/ui";
import PaymentModal from "@/components/PaymentModal";
import AIBookingAssistant from "@/components/AIBookingAssistant";

const METHODS = [
  ["upi", "UPI"],
  ["card", "Card"],
  ["cash", "Cash at clinic"],
];
const REASON_CHIPS = ["Routine check-up", "Follow-up visit", "New symptoms", "Prescription refill", "Second opinion"];
const pad = (n) => String(n).padStart(2, "0");

export default function FindDoctor() {
  const [params] = useSearchParams();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState("");
  const [q, setQ] = useState(params.get("q") || "");
  const [spec, setSpec] = useState("");
  const [selected, setSelected] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api
      .doctors()
      .then((r) => setDoctors(r.doctors))
      .catch((e) => setLoadErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setQ(params.get("q") || "");
  }, [params]);

  const specialties = useMemo(() => [...new Set(doctors.map((d) => d.specialization))].sort(), [doctors]);

  const filtered = useMemo(
    () =>
      doctors.filter((d) => {
        const needle = q.trim().toLowerCase();
        return (
          (!spec || d.specialization.toLowerCase() === spec.toLowerCase()) &&
          (!needle || d.name.toLowerCase().includes(needle) || d.specialization.toLowerCase().includes(needle))
        );
      }),
    [doctors, q, spec]
  );

  useEffect(() => {
    if (params.get("q") && filtered.length === 1) setSelected(filtered[0]);
  }, [doctors]);

  return (
    <>
      <PageHeader title="Find Doctor and Book Slot" subtitle="Choose a doctor yourself, or let the assistant do the legwork. You approve every step." />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          <AIBookingAssistant
            onHandoff={({ specialty }) => specialty && setSpec(specialty)}
            onBooked={() => setRefreshKey((k) => k + 1)}
          />

          <form onSubmit={(e) => e.preventDefault()} className="flex flex-wrap items-end gap-3">
            <Field label="Search doctors" className="min-w-[160px] flex-1">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by doctor name" className={inputCls} />
            </Field>
            <Field label="Specialty" className="w-44">
              <select value={spec} onChange={(e) => setSpec(e.target.value)} className={inputCls}>
                <option value="">All specialties</option>
                {specialties.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Button type="submit">Search</Button>
          </form>

          {loadErr && <Alert tone="error">{loadErr}</Alert>}
          <p className="text-xs text-slate-500">{loading ? "Loading doctors…" : `${filtered.length} doctor${filtered.length === 1 ? "" : "s"} available`}</p>

          {loading ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : filtered.length === 0 ? (
            <Card className="p-8 text-center text-sm text-slate-500">No approved doctors match your search.</Card>
          ) : (
            <div className="space-y-3">
              {filtered.map((d) => {
                const active = selected?.doctorId === d.doctorId;
                return (
                  <Card key={d.doctorId} className={cn("flex items-center gap-4 p-4", active && "border-blue-500 bg-blue-50/40")}>
                    <Avatar name={d.name} src={d.profilePhotoUrl} className="h-14 w-14" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{d.name}</p>
                      <p className="text-xs text-slate-500">{d.specialization} · {d.qualification}</p>
                      <p className="text-xs text-slate-500">{d.experience} yrs experience</p>
                      {d.bio && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{d.bio}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-base font-bold text-slate-900">{money(d.consultationFee)}</p>
                      {active ? (
                        <span className="text-xs font-medium text-blue-600">Selected</span>
                      ) : (
                        <Button variant="outline" size="sm" className="mt-1" onClick={() => setSelected(d)}>Select doctor</Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {selected ? (
          <BookingPanel key={`${selected.doctorId}-${refreshKey}`} doctor={selected} />
        ) : (
          <Card className="flex items-center justify-center p-10 text-sm text-slate-500">Select a doctor to see their available dates.</Card>
        )}
      </div>
    </>
  );
}


function BookingPanel({ doctor }) {
  const today = todayIST();
  const horizon = addDays(today, 90);

  const [avail, setAvail] = useState(null);
  const [ym, setYm] = useState([Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1]);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotMsg, setSlotMsg] = useState("");
  const [slot, setSlot] = useState(null);
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState("upi");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [payment, setPayment] = useState(null);

  const loadAvail = async () => {
    try {
      const r = await api.doctorAvailability(doctor.doctorId, today, horizon);
      setAvail(r.dates);
      return r.dates;
    } catch (e) {
      setAvail({});
      setErr(e.message);
      return {};
    }
  };

  useEffect(() => {
    loadAvail().then((dates) => {
      const first = Object.keys(dates).sort()[0];
      if (first) setYm([Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1]);
    });
  }, []);

  const loadSlots = async (d) => {
    setSlotsLoading(true);
    setSlot(null);
    setSlotMsg("");
    try {
      const r = await api.doctorSlots(doctor.doctorId, d);
      setSlots(r.availableSlots);
      setSlotMsg(r.message);
    } catch (e) {
      setSlots([]);
      setSlotMsg(e.message);
    } finally {
      setSlotsLoading(false);
    }
  };

  const pickDate = (d) => {
    setDate(d);
    setOk("");
    setErr("");
    loadSlots(d);
  };

  const reasonOk = reason.trim().length >= 5;
  const prettyDate = date ? new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }) : "";

  const book = async () => {
    setBusy(true);
    setErr("");
    setOk("");
    try {
      const r = await api.bookAppointment({
        doctorId: doctor.doctorId,
        appointmentDate: date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        paymentMethod: method,
        reasonForVisit: reason.trim(),
      });
      if (method === "cash") {
        setOk("Appointment confirmed. Please pay the doctor in cash at your visit.");
        setReason("");
        loadAvail();
        loadSlots(date);
      } else {
        setPayment({
          id: r.appointment._id,
          order: r.paymentOrder,
          expiresAt: r.expiresAt,
          summary: { doctor: doctor.name, when: `${prettyDate} · ${to12h(slot.startTime)} – ${to12h(slot.endTime)}`, reason: reason.trim() },
        });
      }
    } catch (e) {
      setErr(e.message);
      if (e.status === 409) {
        loadAvail();
        loadSlots(date);
      }
    } finally {
      setBusy(false);
    }
  };

  const [y, m] = ym;
  const firstDow = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const total = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells = [...Array(firstDow).fill(null), ...Array.from({ length: total }, (_, i) => i + 1)];
  const iso = (d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const monthLabel = new Date(Date.UTC(y, m, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const shift = (n) =>
    setYm(([yy, mm]) => {
      const d = new Date(Date.UTC(yy, mm + n, 1));
      return [d.getUTCFullYear(), d.getUTCMonth()];
    });
  const atFirstMonth = y === Number(today.slice(0, 4)) && m === Number(today.slice(5, 7)) - 1;
  const atLastMonth = `${y}-${pad(m + 1)}` >= horizon.slice(0, 7);
  const monthHasAvail = avail ? Object.keys(avail).some((k) => k.startsWith(`${y}-${pad(m + 1)}`)) : false;
  const nextDate = avail ? Object.keys(avail).sort().find((k) => k > `${y}-${pad(m + 1)}-31`) : null;
  const noDatesAtAll = avail && Object.keys(avail).length === 0;

  return (
    <Card>
      <CardHeader title="Book a slot" subtitle={`${doctor.name} · ${doctor.specialization}`} action={<Badge tone="green">Live availability</Badge>} />
      <div className="space-y-4 p-5">
        {avail === null ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : noDatesAtAll ? (
          <Alert tone="warn">{doctor.name} has no open slots in the next 90 days. Please check another doctor.</Alert>
        ) : (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-900">{monthLabel}</p>
              <div className="flex gap-1">
                <button disabled={atFirstMonth} onClick={() => shift(-1)} className="h-7 w-7 rounded-md border border-slate-200 text-slate-600 disabled:opacity-40">‹</button>
                <button disabled={atLastMonth} onClick={() => shift(1)} className="h-7 w-7 rounded-md border border-slate-200 text-slate-600 disabled:opacity-40">›</button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <div key={d} className="py-1 text-slate-400">{d}</div>
              ))}
              {cells.map((d, i) => {
                if (!d) return <div key={i} />;
                const key = iso(d);
                const count = avail[key];
                const enabled = Boolean(count);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!enabled}
                    onClick={() => pickDate(key)}
                    title={enabled ? `${count} open slot${count === 1 ? "" : "s"}` : "Doctor unavailable"}
                    className={cn(
                      "relative rounded-md py-1.5 text-sm",
                      !enabled && "cursor-not-allowed text-slate-300",
                      enabled && date !== key && "bg-blue-50/60 font-medium text-slate-800 hover:bg-blue-100",
                      date === key && "bg-blue-600 font-semibold text-white"
                    )}
                  >
                    {d}
                    {enabled && date !== key && <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-blue-500" />}
                  </button>
                );
              })}
            </div>

            <p className="mt-2 text-xs text-slate-500">Highlighted dates have open slots. Greyed-out dates are unavailable.</p>
            {!monthHasAvail && nextDate && (
              <Button variant="outline" size="sm" className="mt-2" onClick={() => setYm([Number(nextDate.slice(0, 4)), Number(nextDate.slice(5, 7)) - 1])}>
                Next availability: {fmtDate(nextDate, { month: "short", day: "numeric" })} →
              </Button>
            )}
          </div>
        )}

        {date && (
          <div>
            <p className="mb-2 text-sm font-semibold text-slate-900">{prettyDate} · Available times</p>
            {slotsLoading ? (
              <Spinner />
            ) : slots?.length ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((s) => (
                  <button
                    key={s.startTime}
                    onClick={() => setSlot(s)}
                    className={cn(
                      "rounded-md border px-2 py-1.5 text-xs font-medium",
                      slot?.startTime === s.startTime ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                    )}
                  >
                    {to12h(s.startTime)}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">{slotMsg || "No available slots."}</p>
            )}
          </div>
        )}

        {slot && (
          <>
            <Field as="div" label="Reason for visit" required hint={`${reason.trim().length}/300 · Visible to ${doctor.name} before your appointment.`}>
              <textarea
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Chest discomfort for the last 3 days, worse after climbing stairs"
                className={inputCls}
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {REASON_CHIPS.map((c) => (
                  <button key={c} type="button" onClick={() => setReason((r) => (r.trim() ? r : c))} className="rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:border-blue-400 hover:text-blue-600">
                    {c}
                  </button>
                ))}
              </div>
            </Field>

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-900">Payment method</p>
              <div className="flex flex-wrap gap-2">
                {METHODS.map(([v, label]) => (
                  <button key={v} onClick={() => setMethod(v)} className={cn("rounded-lg border px-3 py-1.5 text-sm", method === v ? "border-blue-600 bg-blue-50 font-semibold text-blue-600" : "border-slate-200 text-slate-600")}>
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-900">Appointment summary</span>
                <span className="font-bold text-slate-900">{money(doctor.consultationFee)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {prettyDate} · {to12h(slot.startTime)} – {to12h(slot.endTime)} · {METHODS.find(([v]) => v === method)[1]}
              </p>
              {reasonOk && <p className="mt-1 text-xs text-slate-600">Reason: {reason.trim()}</p>}
            </div>
          </>
        )}

        {err && <Alert tone="error">{err}</Alert>}
        {ok && <Alert tone="success">{ok}</Alert>}

        <Button className="w-full" disabled={!slot || !reasonOk} loading={busy} onClick={book}>Book Appointment</Button>
        {slot && !reasonOk && <p className="text-center text-xs text-slate-500">Please add a reason for your visit (at least 5 characters).</p>}
        {method !== "cash" && slot && reasonOk && <p className="text-center text-xs text-slate-500">Online bookings hold your slot for 10 minutes while you pay.</p>}
      </div>

      {payment && (
        <PaymentModal
          appointmentId={payment.id}
          fee={doctor.consultationFee}
          order={payment.order}
          expiresAt={payment.expiresAt}
          summary={payment.summary}
          onClose={() => {
            setPayment(null);
            setOk("Your slot is held for 10 minutes. Finish payment from My Appointments.");
            setReason("");
            loadAvail();
            loadSlots(date);
          }}
          onFinished={({ ok: paid, message }) => {
            setPayment(null);
            paid ? setOk(message) : setErr(message);
            if (paid) setReason("");
            loadAvail();
            loadSlots(date);
          }}
        />
      )}
    </Card>
  );
}