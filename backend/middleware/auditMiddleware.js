const AuditLog = require("../models/auditLog");

const HEX24 = /^[0-9a-fA-F]{24}$/;

const RESOURCE_BY_PREFIX = [
  ["/api/auth/admin/doctors", "doctor_profile"],
  ["/api/admin/users", "user"],
  ["/api/profile", "user_profile"],
  ["/api/doctor/schedules", "doctor_schedule"],
  ["/api/appointments", "appointment"],
  ["/api/prescriptions", "prescription"],
  ["/api/reports", "medical_record"],
];

const SENSITIVE_READ_PREFIXES = ["/api/reports", "/api/prescriptions"];
const BODY_KEYS = ["appointment", "prescription", "report", "schedule", "doctor", "user"];

function resolveAction(method, path, hasIdInPath) {
  if (path.endsWith("/approve")) return "APPROVE";
  if (path.endsWith("/reject")) return "REJECT";
  if (method === "GET") return "READ";
  if (method === "DELETE") return "DELETE";
  if (method === "PATCH" || method === "PUT") return "UPDATE";
  if (method === "POST") return hasIdInPath || path.startsWith("/api/profile") ? "UPDATE" : "CREATE";
  return null;
}

function record(req, res) {
  if (!req.user || res.statusCode >= 400) return;

  const path = req.originalUrl.split("?")[0].replace(/\/+$/, "");
  const match = RESOURCE_BY_PREFIX.find(([prefix]) => path.startsWith(prefix));
  if (!match) return;
  if (req.method === "GET" && !SENSITIVE_READ_PREFIXES.some((p) => path.startsWith(p))) return;

  const idInPath = path.split("/").find((s) => HEX24.test(s));
  const action = resolveAction(req.method, path, Boolean(idInPath));
  if (!action) return;

  let resourceId = idInPath || "";
  if (!resourceId) {
    const body = res.locals.auditBody || {};
    for (const key of BODY_KEYS) {
      const obj = body[key];
      if (obj && (obj._id || obj.id)) {
        resourceId = String(obj._id || obj.id);
        break;
      }
    }
  }
  if (!resourceId && path.startsWith("/api/profile")) resourceId = String(req.user.userId);

  AuditLog.create({
    actorId: req.user.userId,
    actorRole: req.user.role,
    action,
    resourceType: match[1],
    resourceId,
    details: `${req.method} ${path.replace(/[0-9a-fA-F]{24}/g, ":id")}`,
    ipAddress: (req.ip || "").replace(/^::ffff:/, ""),
  }).catch((err) => console.error("Audit log write failed:", err.message));
}


module.exports = function auditMiddleware(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    res.locals.auditBody = body;
    return originalJson(body);
  };
  res.on("finish", () => {
    try {
      record(req, res);
    } catch (e) {
      console.error("Audit error:", e.message);
    }
  });
  next();
};