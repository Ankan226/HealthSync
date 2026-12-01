const mongoose = require("mongoose");
const Doctor = require("../models/doctor");
const DoctorSchedule = require("../models/doctorSchedule");
const Appointment = require("../models/appointment");

const MAX_SPAN_DAYS = 93;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const isoDay = (iso) => new Date(`${iso}T00:00:00.000Z`);
const validDate = (s) => typeof s === "string" && DATE_RE.test(s) && isoDay(s).toISOString().slice(0, 10) === s;
const addDays = (iso, n) => {
  const d = isoDay(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const nowTimeIST = () =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());


async function getAvailabilityCalendar(doctorId, from, to) {
  if (!mongoose.isValidObjectId(doctorId)) throw new Error("Invalid doctor ID.");
  if (!validDate(from) || !validDate(to) || to < from) {
    throw new Error("Provide a valid from/to date range (YYYY-MM-DD).");
  }

  const today = todayIST();
  const start = from < today ? today : from;
  if (to < start) return { doctorId, from: start, to, dates: {} };
  if ((isoDay(to) - isoDay(start)) / 86400000 > MAX_SPAN_DAYS) {
    throw new Error(`Date range cannot exceed ${MAX_SPAN_DAYS} days.`);
  }

  const doctor = await Doctor.findOne({ _id: doctorId, verificationStatus: "approved" }).select("_id").lean();
  if (!doctor) throw new Error("Approved doctor not found.");

  const schedules = await DoctorSchedule.find({ doctorId }).lean();
  const weekly = new Map();
  const byDate = new Map();
  schedules.forEach((s) => (s.scheduleType === "weekly" ? weekly.set(s.dayOfWeek, s) : byDate.set(s.date, s)));

  const now = new Date();
  const blocked = await Appointment.find({
    doctorId,
    appointmentDate: { $gte: isoDay(start), $lte: isoDay(to) },
    $or: [
      { appointmentStatus: "confirmed" },
      { appointmentStatus: "pending", paymentMethod: "cash" },
      {
        appointmentStatus: "pending",
        paymentMethod: { $in: ["upi", "card"] },
        paymentStatus: "pending",
        onlinePaymentExpiresAt: { $gt: now },
      },
    ],
  })
    .select("appointmentDate startTime endTime")
    .lean();

  const blockedByDate = {};
  blocked.forEach((a) => {
    const key = a.appointmentDate.toISOString().slice(0, 10);
    (blockedByDate[key] ||= []).push([toMinutes(a.startTime), toMinutes(a.endTime)]);
  });

  const nowMin = toMinutes(nowTimeIST());
  const dates = {};

  for (let d = start; d <= to; d = addDays(d, 1)) {
    const schedule = byDate.get(d) || weekly.get(isoDay(d).getUTCDay());
    if (!schedule || !schedule.isAvailable || !schedule.timeSlots?.length) continue;

    let free = 0;
    for (const range of schedule.timeSlots) {
      const duration = range.slotDurationMinutes || 30;
      for (let s = toMinutes(range.startTime); s + duration <= toMinutes(range.endTime); s += duration) {
        const e = s + duration;
        if (d === today && s <= nowMin) continue;
        if ((blockedByDate[d] || []).some(([bs, be]) => s < be && e > bs)) continue;
        free++;
      }
    }
    if (free > 0) dates[d] = free;
  }

  return { doctorId, from: start, to, dates };
}

module.exports = { getAvailabilityCalendar, todayIST, addDays };