const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/user");
const Doctor = require("../models/doctor");
const Appointment = require("../models/appointment");
const AuditLog = require("../models/auditLog");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const router = express.Router();
router.use(authMiddleware, adminMiddleware);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ACTIONS = ["READ", "CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT"];

function pageParams(query, defaultLimit = 10, max = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}


router.get("/stats", async (req, res) => {
  try {
    const todayUtc = new Date(`${todayIST()}T00:00:00.000Z`);

    const approvedDocs = await Doctor.find({ verificationStatus: "approved" }).select("userId").lean();

    const [pending, rejected, activeDoctors, activePatients, appointmentsToday, totalAppointments] =
      await Promise.all([
        Doctor.countDocuments({ verificationStatus: "pending" }),
        Doctor.countDocuments({ verificationStatus: "rejected" }),
        User.countDocuments({ _id: { $in: approvedDocs.map((d) => d.userId) }, isActive: true }),
        User.countDocuments({ role: "patient", isActive: true }),
        Appointment.countDocuments({ appointmentDate: todayUtc, appointmentStatus: { $ne: "cancelled" } }),
        Appointment.countDocuments({}),
      ]);

    return res.status(200).json({
      stats: {
        pendingApplications: pending,
        approvedApplications: approvedDocs.length,
        rejectedApplications: rejected,
        activeDoctors,
        activePatients,
        appointmentsToday,
        totalAppointments,
      },
    });
  } catch (error) {
    console.error("Admin stats error:", error.message);
    return res.status(500).json({ message: "Unable to load platform statistics." });
  }
});


router.get("/doctors", async (req, res) => {
  try {
    const { status } = req.query;
    if (!["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "status must be pending, approved or rejected." });
    }

    const doctors = await Doctor.find({ verificationStatus: status })
      .populate("userId", "fullName email phoneNumber createdAt isActive profilePhotoUrl")
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({ status, total: doctors.length, doctors });
  } catch (error) {
    console.error("Admin doctors error:", error.message);
    return res.status(500).json({ message: "Unable to load doctor applications." });
  }
});


router.get("/users", async (req, res) => {
  try {
    const { role, status, q } = req.query;
    const { page, limit, skip } = pageParams(req.query);

    const filter = { role: { $in: ["doctor", "patient"] } };
    if (role === "doctor" || role === "patient") filter.role = role;
    if (status === "active") filter.isActive = true;
    if (status === "inactive") filter.isActive = false;
    if (typeof q === "string" && q.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), "i");
      filter.$or = [{ fullName: rx }, { email: rx }];
    }

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select("-passwordHash -resetPasswordToken -resetPasswordExpires")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const doctors = await Doctor.find({ userId: { $in: users.map((u) => u._id) } })
      .select("userId verificationStatus specialization")
      .lean();
    const byUser = new Map(doctors.map((d) => [d.userId.toString(), d]));

    const rows = users.map((u) => {
      const d = byUser.get(u._id.toString());
      return {
        id: u._id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        profilePhotoUrl: u.profilePhotoUrl || null,
        lastLoginAt: u.lastLoginAt || null,
        createdAt: u.createdAt,
        verificationStatus: d?.verificationStatus || null,
        specialization: d?.specialization || null,
      };
    });

    return res.status(200).json({ total, page, pages: Math.max(1, Math.ceil(total / limit)), users: rows });
  } catch (error) {
    console.error("Admin users error:", error.message);
    return res.status(500).json({ message: "Unable to load users." });
  }
});


router.patch("/users/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body || {};

    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid user ID." });
    if (typeof isActive !== "boolean") return res.status(400).json({ message: "isActive must be true or false." });
    if (id === req.user.userId) return res.status(400).json({ message: "You cannot change your own account status." });

    const user = await User.findById(id).select("role");
    if (!user) return res.status(404).json({ message: "User not found." });
    if (user.role === "admin") return res.status(403).json({ message: "Admin accounts cannot be changed here." });

    if (user.role === "doctor") {
      const doctor = await Doctor.findOne({ userId: user._id }).select("verificationStatus");
      if (!doctor || doctor.verificationStatus !== "approved") {
        return res.status(400).json({ message: "Approve the doctor's application first (Doctor Approvals)." });
      }
    }

    await User.updateOne({ _id: id }, { $set: { isActive } });

    return res.status(200).json({
      message: `Account ${isActive ? "activated" : "deactivated"} successfully.`,
      user: { id, isActive },
    });
  } catch (error) {
    console.error("User status error:", error.message);
    return res.status(500).json({ message: "Unable to update account status." });
  }
});



router.get("/audit-log", async (req, res) => {
  try {
    const { actor, action, resourceType, from, to } = req.query;
    const { page, limit, skip } = pageParams(req.query, 10, 1000);

    const filter = {};
    if (ACTIONS.includes(action)) filter.action = action;
    if (typeof resourceType === "string" && resourceType.trim()) filter.resourceType = resourceType.trim();

    if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) {
      return res.status(400).json({ message: "Dates must be in YYYY-MM-DD format." });
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00.000+05:30`);
      if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
    }

    if (typeof actor === "string" && actor.trim()) {
      const rx = new RegExp(escapeRegex(actor.trim()), "i");
      const actors = await User.find({ $or: [{ fullName: rx }, { email: rx }] }).select("_id").limit(100).lean();
      if (!actors.length) return res.status(200).json({ total: 0, page, pages: 1, logs: [] });
      filter.actorId = { $in: actors.map((a) => a._id) };
    }

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(filter),
      AuditLog.find(filter)
        .populate("actorId", "fullName email role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.status(200).json({
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      logs: logs.map((l) => ({
        _id: l._id,
        createdAt: l.createdAt,
        action: l.action,
        resourceType: l.resourceType,
        resourceId: l.resourceId,
        details: l.details,
        ipAddress: l.ipAddress,
        actor: l.actorId
          ? { id: l.actorId._id, fullName: l.actorId.fullName, email: l.actorId.email, role: l.actorId.role }
          : null,
      })),
    });
  } catch (error) {
    console.error("Audit log error:", error.message);
    return res.status(500).json({ message: "Unable to load the audit log." });
  }
});

module.exports = router;