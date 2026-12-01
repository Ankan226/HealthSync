const express = require("express");
const mongoose = require("mongoose");

const Prescription = require("../models/prescription");
const Appointment = require("../models/appointment");
const authMiddleware = require("../middleware/authMiddleware");
const doctorVerificationMiddleware = require("../middleware/doctorVerificationMiddleware");

const router = express.Router();
const doctorOnly = [authMiddleware, doctorVerificationMiddleware];

const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

function computeRevision(p, patientAppts, rxApptIds, today) {
  const followUp = iso(p.followUpDate);
  if (p.status === "draft") return { canRevise: true, reason: "draft", followUpDate: followUp, closedReason: null, newerAppointment: null };

  const baseId = String(p.appointmentId?._id || p.appointmentId);
  const baseDate = iso(p.appointmentId?.appointmentDate);
  const newer = patientAppts
    .filter((a) => String(a._id) !== baseId && baseDate && iso(a.appointmentDate) > baseDate && followUp && iso(a.appointmentDate) <= followUp)
    .sort((a, b) => iso(a.appointmentDate).localeCompare(iso(b.appointmentDate)) || a.startTime.localeCompare(b.startTime));
  const pick = newer.find((a) => a.appointmentStatus === "completed" && !rxApptIds.has(String(a._id))) || newer[0] || null;

  let closedReason = null;
  if (!followUp) closedReason = "No follow-up date was set on this prescription.";
  else if (today > followUp) closedReason = "The follow-up date has passed.";
  else if (!newer.length) closedReason = "Editing unlocks only if the patient has another visit with you before the follow-up date.";

  return {
    canRevise: !closedReason,
    reason: closedReason ? null : "follow_up_window",
    followUpDate: followUp,
    closedReason,
    newerAppointment: pick && {
      _id: pick._id,
      appointmentDate: pick.appointmentDate,
      startTime: pick.startTime,
      endTime: pick.endTime,
      appointmentStatus: pick.appointmentStatus,
      hasPrescription: rxApptIds.has(String(pick._id)),
    },
  };
}

async function revisionFor(prescription, doctorId) {
  const appts = await Appointment.find({ doctorId, patientId: prescription.patientId, appointmentStatus: { $in: ["confirmed", "completed"] } })
    .select("appointmentDate startTime endTime appointmentStatus")
    .lean();
  const withRx = await Prescription.find({ appointmentId: { $in: appts.map((a) => a._id) } }).select("appointmentId").lean();
  const base = await Appointment.findById(prescription.appointmentId).select("appointmentDate").lean();
  const p = { ...prescription.toObject(), appointmentId: base ? { _id: prescription.appointmentId, appointmentDate: base.appointmentDate } : prescription.appointmentId };
  return computeRevision(p, appts, new Set(withRx.map((r) => String(r.appointmentId))), todayIST());
}


router.get("/doctor/overview", ...doctorOnly, async (req, res) => {
  try {
    const filter = { doctorId: req.doctor._id };
    if (req.query.patientId) {
      if (!mongoose.isValidObjectId(req.query.patientId)) return res.status(400).json({ message: "Invalid patient ID." });
      filter.patientId = req.query.patientId;
    }

    const list = await Prescription.find(filter)
      .populate("patientId", "fullName email phoneNumber profilePhotoUrl")
      .populate("appointmentId", "appointmentDate startTime endTime appointmentStatus")
      .sort({ createdAt: -1 })
      .lean();

    const patientIds = [...new Set(list.map((p) => String(p.patientId?._id)).filter(Boolean))];
    const appts = await Appointment.find({ doctorId: req.doctor._id, patientId: { $in: patientIds }, appointmentStatus: { $in: ["confirmed", "completed"] } })
      .select("patientId appointmentDate startTime endTime appointmentStatus")
      .lean();
    const withRx = await Prescription.find({ appointmentId: { $in: appts.map((a) => a._id) } }).select("appointmentId").lean();
    const rxApptIds = new Set(withRx.map((r) => String(r.appointmentId)));
    const today = todayIST();

    const prescriptions = list.map((p) => ({
      ...p,
      revision: computeRevision(p, appts.filter((a) => String(a.patientId) === String(p.patientId?._id)), rxApptIds, today),
    }));

    return res.status(200).json({ total: prescriptions.length, prescriptions });
  } catch (error) {
    console.error("Prescription overview error:", error.message);
    return res.status(500).json({ message: "Unable to load prescriptions." });
  }
});



router.patch("/:id/revise", ...doctorOnly, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid prescription ID." });

    const prescription = await Prescription.findOne({ _id: id, doctorId: req.doctor._id });
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });

    const rev = await revisionFor(prescription, req.doctor._id);
    if (!rev.canRevise) return res.status(403).json({ message: rev.closedReason || "This prescription can't be edited." });

    const b = req.body || {};
    const updates = {};

    if (b.diagnosis !== undefined) {
      if (!String(b.diagnosis).trim()) return res.status(400).json({ message: "Diagnosis cannot be empty." });
      updates.diagnosis = String(b.diagnosis).trim();
    }
    if (b.symptoms !== undefined) updates.symptoms = String(b.symptoms).trim();
    if (b.additionalInstructions !== undefined) updates.additionalInstructions = String(b.additionalInstructions).trim();

    if (b.medicines !== undefined) {
      const meds = Array.isArray(b.medicines)
        ? b.medicines.map((m) => ({
            medicineName: String(m.medicineName || "").trim(),
            strength: String(m.strength || "").trim(),
            dosage: String(m.dosage || "").trim(),
            frequency: String(m.frequency || "").trim(),
            duration: String(m.duration || "").trim(),
            route: String(m.route || "Oral").trim() || "Oral",
            instructions: String(m.instructions || "").trim(),
            quantity: String(m.quantity || "").trim(),
          }))
        : [];
      if (!meds.length || meds.some((m) => !m.medicineName || !m.dosage || !m.frequency || !m.duration)) {
        return res.status(400).json({ message: "Each medicine needs a name, dosage, frequency and duration." });
      }
      updates.medicines = meds;
    }

    if (b.recommendedTests !== undefined) {
      updates.recommendedTests = (Array.isArray(b.recommendedTests) ? b.recommendedTests : []).map((t) => String(t).trim()).filter(Boolean);
    }
    if (b.followUpDate !== undefined) {
      if (!b.followUpDate) updates.followUpDate = null;
      else if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.followUpDate)) && !Number.isNaN(new Date(b.followUpDate).getTime())) updates.followUpDate = new Date(b.followUpDate);
      else return res.status(400).json({ message: "Follow-up date must be YYYY-MM-DD." });
    }

    prescription.set(updates);
    await prescription.save();

    return res.status(200).json({ message: prescription.status === "issued" ? "Prescription updated. The patient sees the revised version." : "Draft updated.", prescription });
  } catch (error) {
    console.error("Revise prescription error:", error.message);
    if (error.name === "ValidationError") return res.status(400).json({ message: error.message });
    return res.status(500).json({ message: "Unable to update the prescription." });
  }
});


router.delete("/:id", ...doctorOnly, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: "Invalid prescription ID." });

    const prescription = await Prescription.findOne({ _id: id, doctorId: req.doctor._id });
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });

    const rev = await revisionFor(prescription, req.doctor._id);
    if (!rev.canRevise) return res.status(403).json({ message: rev.closedReason || "This prescription can't be deleted." });

    await Prescription.deleteOne({ _id: id });
    return res.status(200).json({ message: "Prescription deleted." });
  } catch (error) {
    console.error("Delete prescription error:", error.message);
    return res.status(500).json({ message: "Unable to delete the prescription." });
  }
});

module.exports = router;