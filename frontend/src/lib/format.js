export const todayIST = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());


export const dateKey = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export const fmtDate = (d, opts = { month: "short", day: "numeric", year: "numeric" }) =>
  d ? new Date(d).toLocaleDateString("en-US", { timeZone: "UTC", ...opts }) : "—";


export const fmtStamp = (d) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

export const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (n) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

export const to12h = (t) => {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

export const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

export const initials = (name) =>
  (name || "?")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

export const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const mondayOf = (iso) => {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, dow === 0 ? -6 : 1 - dow);
};

export const withDr = (name) => (name ? (/^dr\.?\s/i.test(name) ? name : `Dr. ${name}`) : "");


export const doctorLabel = (doc) => withDr(doc?.userId?.fullName) || "Doctor";

export function ageFromDob(dob) {
  if (!dob) return null;
  const b = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - b.getUTCFullYear();
  const m = now.getMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getUTCDate())) age--;
  return age;
}


export function prescriptionIsActive(p) {
  const days = (p.medicines || [])
    .map((m) => {
      const mt = /(\d+)\s*(day|week|month)?/i.exec(m.duration || "");
      if (!mt) return null;
      const n = Number(mt[1]);
      const unit = (mt[2] || "day").toLowerCase();
      return unit === "week" ? n * 7 : unit === "month" ? n * 30 : n;
    })
    .filter((x) => x !== null);
  if (!days.length || !p.issuedAt) return true;
  return Date.now() < new Date(p.issuedAt).getTime() + Math.max(...days) * 86400000;
}