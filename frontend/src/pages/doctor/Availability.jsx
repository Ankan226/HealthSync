import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { DAYS } from "@/lib/constants";
import { useAsync } from "@/lib/hooks";
import { fromMin, to12h, toMin } from "@/lib/format";
import { Alert, Button, Card, CardHeader, ErrorState, Loading, PageHeader, cn } from "@/components/ui";

const TIMES = Array.from({ length: 33 }, (_, i) => fromMin(360 + i * 30)); 
const LENGTHS = [15, 30, 45, 60];
const BLANK = { on: false, start: "09:00", end: "17:00", len: 30, id: null, extra: [] };

export default function Availability() {
  const { data, error, reload } = useAsync(() => api.schedules().then((r) => r.schedules.filter((s) => s.scheduleType === "weekly")), []);
  const [rows, setRows] = useState(null);
  const [sel, setSel] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const orig = useRef({});

  useEffect(() => {
    if (!data) return;
    const init = {};
    DAYS.forEach(({ dow }) => {
      const s = data.find((x) => x.dayOfWeek === dow);
      init[dow] = s
        ? { on: true, start: s.timeSlots[0].startTime, end: s.timeSlots[0].endTime, len: s.timeSlots[0].slotDurationMinutes || 30, id: s._id, extra: s.timeSlots.slice(1) }
        : { ...BLANK };
    });
    orig.current = JSON.parse(JSON.stringify(init));
    setRows(init);
  }, [data]);

  if (!rows) return error ? <ErrorState error={error} onRetry={reload} /> : <Loading />;

  const set = (dow, patch) => setRows((r) => ({ ...r, [dow]: { ...r[dow], ...patch } }));


  const save = async () => {
    setMsg(null);
    for (const { label, dow } of DAYS) {
      const r = rows[dow];
      if (!r.on) continue;
      if (toMin(r.start) >= toMin(r.end)) return setMsg({ tone: "error", text: `${label}: start time must be before end time.` });
      if (toMin(r.end) - toMin(r.start) < r.len) return setMsg({ tone: "error", text: `${label}: slot length doesn't fit the working hours.` });
    }
    setBusy(true);
    try {
      for (const { dow } of DAYS) {
        const r = rows[dow];
        const o = orig.current[dow];
        const slots = [{ startTime: r.start, endTime: r.end, slotDurationMinutes: r.len }, ...r.extra];
        if (r.on && !r.id) await api.createWeekly(dow, slots);
        else if (r.on && r.id && JSON.stringify([r.start, r.end, r.len]) !== JSON.stringify([o.start, o.end, o.len])) await api.updateSchedule(r.id, slots);
        else if (!r.on && r.id) await api.deleteSchedule(r.id);
      }
      setMsg({ tone: "success", text: "Availability saved." });
    } catch (e) {
      setMsg({ tone: "error", text: e.message });
    } finally {
      setBusy(false);
      reload();
    }
  };

  const sr = rows[sel];
  const preview = [];
  if (sr.on) for (let t = toMin(sr.start); t + sr.len <= toMin(sr.end); t += sr.len) preview.push(fromMin(t));
  const selLabel = DAYS.find((d) => d.dow === sel).label;
  const selectCls = "w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400";

  return (
    <>
      <PageHeader title="Weekly Availability" subtitle="Set your working hours. Patients can book open slots." />
      {msg && <Alert tone={msg.tone} className="mb-4">{msg.text}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Weekly rules" subtitle="Slot length options: 15, 30, 45, 60 min · Turn days off to close booking." />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr><th className="px-4 py-2">Day</th><th className="px-2">On / off</th><th className="px-2">Start time</th><th className="px-2">End time</th><th className="px-2">Slot length</th></tr>
              </thead>
              <tbody>
                {DAYS.map(({ label, dow }) => {
                  const r = rows[dow];
                  return (
                    <tr key={dow} onClick={() => setSel(dow)} className={cn("cursor-pointer border-t border-slate-100", sel === dow && "bg-blue-50/50", !r.on && "bg-slate-50/60")}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{label}{sel === dow && <p className="text-xs font-normal text-blue-600">Selected for preview</p>}</td>
                      <td className="px-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); set(dow, { on: !r.on }); }}
                          className={cn("relative h-5 w-9 rounded-full transition", r.on ? "bg-blue-600" : "bg-slate-300")}
                          aria-label={`Toggle ${label}`}
                        >
                          <span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all", r.on ? "left-[18px]" : "left-0.5")} />
                        </button>
                      </td>
                      <td className="px-2"><select disabled={!r.on} value={r.start} onChange={(e) => set(dow, { start: e.target.value })} className={selectCls}>{TIMES.map((t) => <option key={t} value={t}>{to12h(t)}</option>)}</select></td>
                      <td className="px-2"><select disabled={!r.on} value={r.end} onChange={(e) => set(dow, { end: e.target.value })} className={selectCls}>{TIMES.map((t) => <option key={t} value={t}>{to12h(t)}</option>)}</select></td>
                      <td className="px-2"><select disabled={!r.on} value={r.len} onChange={(e) => set(dow, { len: Number(e.target.value) })} className={selectCls}>{LENGTHS.map((l) => <option key={l} value={l}>{l} min</option>)}</select></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <CardHeader title="Preview of generated slots" />
          <div className="p-5">
            <p className="text-xs font-medium text-blue-600">{selLabel} · Selected</p>
            {sr.on ? (
              <>
                <p className="mt-1 text-sm font-semibold text-slate-900">{to12h(sr.start)} – {to12h(sr.end)}</p>
                <p className="text-xs text-slate-500">{sr.len}-minute appointments</p>
                {sr.extra.length > 0 && <p className="mt-1 text-xs text-slate-500">+{sr.extra.length} more time range(s) on this day are kept unchanged.</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {preview.map((t) => <span key={t} className="rounded-md bg-blue-50 py-1.5 text-center text-xs font-medium text-blue-700">{to12h(t)}</span>)}
                </div>
                <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">{preview.length} slots generated from your rules</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">{selLabel} is off — no slots will be generated.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs text-slate-500">Changes apply to future open slots only. Existing appointments are not affected.</p>
        <Button loading={busy} onClick={save}>Save availability</Button>
      </div>
    </>
  );
}