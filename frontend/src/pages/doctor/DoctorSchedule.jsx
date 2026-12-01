import { useState } from "react";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { addDays, dateKey, fmtDate, mondayOf, to12h, todayIST } from "@/lib/format";
import { Badge, Button, Card, ErrorState, Loading, PageHeader, cn } from "@/components/ui";

const STYLE = {
  confirmed: "border-blue-600 bg-blue-50 text-blue-900",
  completed: "border-green-600 bg-green-50 text-green-900",
  cancelled: "border-slate-400 bg-slate-100 text-slate-500",
  pending: "border-amber-500 bg-amber-50 text-amber-900",
};
const LABEL = { confirmed: "Booked", completed: "Completed", cancelled: "Cancelled", pending: "Pending" };

export default function DoctorSchedule() {
  const today = todayIST();
  const [weekStart, setWeekStart] = useState(() => mondayOf(today));
  const { data, error, reload } = useAsync(() => api.doctorAppointments().then((r) => r.appointments.filter((a) => a.patientId)), []);

  if (!data) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const weekEnd = addDays(weekStart, 6);
  const inWeek = data.filter((a) => {
    const k = dateKey(a.appointmentDate);
    return k >= weekStart && k <= weekEnd;
  });
  const hasWeekend = inWeek.some((a) => [0, 6].includes(new Date(a.appointmentDate).getUTCDay()));
  const days = Array.from({ length: hasWeekend ? 7 : 5 }, (_, i) => addDays(weekStart, i));

  const hrs = inWeek.map((a) => Number(a.startTime.slice(0, 2)));
  const from = Math.min(8, ...hrs);
  const to = Math.max(17, ...hrs);
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);

  return (
    <>
      <PageHeader title="My Schedule" subtitle="Your weekly appointments at a glance." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setWeekStart(addDays(weekStart, -7))}>‹ Previous</Button>
            <span className="px-2 text-sm font-semibold text-slate-900">
              {fmtDate(weekStart, { month: "short", day: "numeric" })} – {fmtDate(addDays(weekStart, days.length - 1), { month: "short", day: "numeric" })}
            </span>
            <Button variant="outline" size="sm" onClick={() => setWeekStart(addDays(weekStart, 7))}>Next ›</Button>
            <Button variant="outline" size="sm" onClick={() => setWeekStart(mondayOf(today))}>Today</Button>
          </div>
          <div className="flex gap-2">
            <Badge tone="blue">Booked</Badge>
            <Badge tone="green">Completed</Badge>
            <Badge tone="slate">Cancelled</Badge>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="grid min-w-[760px]" style={{ gridTemplateColumns: `72px repeat(${days.length}, minmax(0, 1fr))` }}>
            <div className="border-b border-r border-slate-100 p-2 text-xs text-slate-400">IST</div>
            {days.map((d) => (
              <div key={d} className={cn("border-b border-r border-slate-100 p-2 text-center", d === today && "bg-blue-50")}>
                <p className={cn("text-xs font-semibold", d === today ? "text-blue-600" : "text-slate-700")}>{fmtDate(d, { weekday: "long" })}</p>
                <p className="text-xs text-slate-400">{fmtDate(d, { month: "short", day: "numeric" })}{d === today && " · Today"}</p>
              </div>
            ))}

            {hours.map((h) => (
              <div key={h} className="contents">
                <div className="border-b border-r border-slate-100 p-2 text-xs text-slate-400">{to12h(`${String(h).padStart(2, "0")}:00`)}</div>
                {days.map((d) => {
                  const cell = inWeek.filter((a) => dateKey(a.appointmentDate) === d && Number(a.startTime.slice(0, 2)) === h);
                  return (
                    <div key={d + h} className="min-h-[56px] space-y-1 border-b border-r border-slate-100 p-1">
                      {cell.map((a) => (
                        <div key={a._id} className={cn("rounded border-l-2 px-2 py-1 text-xs", STYLE[a.appointmentStatus])}>
                          <p className="font-semibold">{a.patientId.fullName}</p>
                          <p>{to12h(a.startTime)} · {LABEL[a.appointmentStatus]}</p>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        {inWeek.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No appointments this week.</p>}
      </Card>
    </>
  );
}