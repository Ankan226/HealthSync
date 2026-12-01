const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const TOKEN_KEY = "vs_token";

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export const assetUrl = (u) => (!u ? null : /^https?:\/\//.test(u) ? u : `${BASE}${u}`);

const qs = (obj = {}) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => v !== undefined && v !== null && v !== "" && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

async function request(path, { method = "GET", body, formData, auth = true, raw = false } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (formData) payload = formData; 
  else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  } catch {
    throw new ApiError("Cannot reach the server. Please check your connection.", 0, null);
  }

  if (raw) {
    if (!res.ok) {
      let msg = "Request failed.";
      try {
        msg = (await res.json()).message || msg;
      } catch {}
      if (res.status === 401 && auth && token) onUnauthorized();
      throw new ApiError(msg, res.status, null);
    }
    return res;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    if (res.status === 401 && auth && token) onUnauthorized();
    throw new ApiError(data?.message || `Request failed (${res.status}).`, res.status, data);
  }
  return data;
}

const send = (method, body) => ({ method, body });

export const api = {
  ping: () => request("/api/message", { auth: false }),


  login: (email, password) => request("/api/auth/login", { ...send("POST", { email, password }), auth: false }),
  registerPatient: (body) => request("/api/auth/patient/register", { ...send("POST", body), auth: false }),
  registerDoctor: (formData) => request("/api/auth/doctor/register", { method: "POST", formData, auth: false }),
  forgotPassword: (email) => request("/api/auth/forgot-password", { ...send("POST", { email }), auth: false }),
  resetPassword: (body) => request("/api/auth/reset-password", { ...send("POST", body), auth: false }),
  me: () => request("/api/auth/me"),


  profile: () => request("/api/profile"),
  updateProfile: (body) => request("/api/profile", send("PATCH", body)),
  uploadPhoto: (formData) => request("/api/profile/photo", { method: "POST", formData }),
  removePhoto: () => request("/api/profile/photo", { method: "DELETE" }),


  pendingDoctors: () => request("/api/auth/admin/doctors/pending"),
  approveDoctor: (id) => request(`/api/auth/admin/doctors/${id}/approve`, { method: "PATCH" }),
  rejectDoctor: (id, rejectionReason) => request(`/api/auth/admin/doctors/${id}/reject`, send("PATCH", { rejectionReason })),
  adminStats: () => request("/api/admin/stats"),
  adminDoctors: (status) => request(`/api/admin/doctors${qs({ status })}`),
  adminUsers: (params) => request(`/api/admin/users${qs(params)}`),
  setUserStatus: (id, isActive) => request(`/api/admin/users/${id}/status`, send("PATCH", { isActive })),
  auditLog: (params) => request(`/api/admin/audit-log${qs(params)}`),


  doctorProfile: () => request("/api/doctor/profile"),
  patientOverview: (patientId) => request(`/api/patients/${patientId}/overview`),
  schedules: () => request("/api/doctor/schedules"),
  createWeekly: (dayOfWeek, timeSlots) => request("/api/doctor/schedules/weekly", send("POST", { dayOfWeek, timeSlots })),
  updateSchedule: (id, timeSlots) => request(`/api/doctor/schedules/${id}`, send("PATCH", { timeSlots })),
  deleteSchedule: (id) => request(`/api/doctor/schedules/${id}`, { method: "DELETE" }),


  doctors: (params) => request(`/api/doctors${qs(params)}`),
  doctorAvailability: (id, from, to) => request(`/api/doctors/${id}/availability${qs({ from, to })}`),
  doctorSlots: (doctorId, date) => request(`/api/ai/doctors/${doctorId}/slots?date=${date}`),


  myAppointments: () => request("/api/appointments/my"),
  doctorAppointments: () => request("/api/appointments/doctor"),
  bookAppointment: (body) => request("/api/appointments/book", send("POST", body)),
  cancelAppointment: (id, reason) => request(`/api/appointments/${id}/cancel`, send("PATCH", { reason })),
  completeAppointment: (id) => request(`/api/appointments/${id}/complete`, { method: "PATCH" }),
  markCashPaid: (id) => request(`/api/appointments/${id}/cash-payment`, { method: "PATCH" }),
  createPaymentOrder: (id) => request(`/api/appointments/${id}/create-payment-order`, { method: "POST" }),
  verifyPayment: (id, body) => request(`/api/appointments/${id}/verify-payment`, send("POST", body)),


  myPrescriptions: () => request("/api/prescriptions/my"),
  doctorPrescriptions: () => request("/api/prescriptions/doctor"),
  prescriptionOverview: (patientId) => request(`/api/prescriptions/doctor/overview${qs({ patientId })}`),
  createPrescription: (body) => request("/api/prescriptions", send("POST", body)),
  revisePrescription: (id, body) => request(`/api/prescriptions/${id}/revise`, send("PATCH", body)),
  issuePrescription: (id) => request(`/api/prescriptions/${id}/issue`, { method: "PATCH" }),
  deletePrescription: (id) => request(`/api/prescriptions/${id}`, { method: "DELETE" }),


  myReports: () => request("/api/reports/patient/my"),
  patientReports: (patientId) => request(`/api/reports/doctor/patient/${patientId}`),
  uploadReport: (formData) => request("/api/reports/upload", { method: "POST", formData }),
  deleteReport: (id) => request(`/api/reports/${id}`, { method: "DELETE" }),


  agentStatus: () => request("/api/agent/status"),
  agentStart: (message) => request("/api/agent/start", send("POST", { message })),
  agentMessage: (id, message) => request(`/api/agent/${id}/message`, send("POST", { message })),
  agentAction: (id, action, payload) => request(`/api/agent/${id}/action`, send("POST", { action, payload })),
  agentPayment: (id, body) => request(`/api/agent/${id}/payment`, send("POST", body)),


  summarizeReport: (id, language) => request(`/api/medical-summary/report/${id}`, send("POST", { language })),
  summarizePrescription: (id, language) => request(`/api/medical-summary/prescription/${id}`, send("POST", { language })),
};


export async function openOrDownload(path, filename, download = false) {
  const win = download ? null : window.open("", "_blank"); 
  try {
    const res = await request(path, { raw: true });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    if (download) {
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "file";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else if (win) {
      win.location.href = url;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    if (win) win.close();
    throw e;
  }
}