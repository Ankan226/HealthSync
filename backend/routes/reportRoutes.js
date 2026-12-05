const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");

const MedicalReport = require("../models/medicalReport");
const User = require("../models/user");
const Doctor = require("../models/doctor");
const Appointment = require("../models/appointment");
const authMiddleware = require("../middleware/authMiddleware");
const doctorVerificationMiddleware = require("../middleware/doctorVerificationMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();
const TYPES = ["visit", "diagnosis", "report"];
const isUrl = (p) => /^https?:\/\//i.test(p || "");
const doctorOnly = [authMiddleware, doctorVerificationMiddleware];

const cleanupLocalFile = (file) => {
  if (file && file.path && !isUrl(file.path)) fs.unlink(file.path, () => {});
};

const relatedDoctor = (doctorId, patientId) => Appointment.exists({ doctorId, patientId });


async function authorize(req, report) {
  if (req.user.role === "patient") return String(report.patientId) === req.user.userId;
  if (req.user.role === "admin") return true;
  if (req.user.role === "doctor") {
    const doctor = await Doctor.findOne({ userId: req.user.userId, verificationStatus: "approved" }).select("_id");
    if (!doctor) return false;
    return String(report.doctorId) === String(doctor._id) || Boolean(await relatedDoctor(doctor._id, report.patientId));
  }
  return false;
}

const doctorPopulate = { path: "doctorId", select: "specialization qualification", populate: { path: "userId", select: "fullName email phoneNumber" } };


router.post(
  "/upload",
  ...doctorOnly,
  (req, res, next) => {
    upload.single("reportFile")(req, res, (err) => {
      if (err) return res.status(400).json({ message: err.message || "File upload failed." });
      next();
    });
  },
  async (req, res) => {
    const fail = (status, message) => {
      cleanupLocalFile(req.file);
      return res.status(status).json({ message });
    };
    try {
      const { patientId, description, appointmentId, reportDate } = req.body;
      const recordType = TYPES.includes(req.body.recordType) ? req.body.recordType : "report";
      const diagnosis = (req.body.diagnosis || "").trim();
      const title = (req.body.title || "").trim() || (recordType === "diagnosis" ? diagnosis : "");

      if (!mongoose.isValidObjectId(patientId)) return fail(400, "A valid patientId is required.");
      if (!title) return fail(400, "A title is required.");
      if (recordType === "diagnosis" && !diagnosis) return fail(400, "Diagnosis is required.");
      if (recordType === "report" && !req.file) return fail(400, "Report file (JPG, PNG, or PDF) is required.");

      const patient = await User.findOne({ _id: patientId, role: "patient" });
      if (!patient) return fail(404, "Patient not found.");
      if (!(await relatedDoctor(req.doctor._id, patient._id))) return fail(403, "You can only add records for patients you have an appointment with.");

      let linkedAppointment = null;
      if (appointmentId) {
        if (!mongoose.isValidObjectId(appointmentId)) return fail(400, "Invalid appointment ID.");
        const appt = await Appointment.findOne({ _id: appointmentId, doctorId: req.doctor._id, patientId: patient._id });
        if (!appt) return fail(400, "That appointment doesn't belong to this patient.");
        linkedAppointment = appt._id;
      }

      const date = reportDate ? new Date(reportDate) : new Date();
      if (Number.isNaN(date.getTime())) return fail(400, "Invalid record date.");

      const record = await MedicalReport.create({
        patientId: patient._id,
        doctorId: req.doctor._id,
        appointmentId: linkedAppointment,
        recordType,
        title,
        diagnosis,
        description: (description || "").trim(),
        reportDate: date,
        ...(req.file
          ? { filePath: req.file.path || req.file.secure_url, fileName: req.file.originalname, fileType: req.file.mimetype, fileSize: req.file.size || 0 }
          : {}),
      });

      return res.status(201).json({ message: "Record saved to the patient's medical history.", report: record });
    } catch (error) {
      cleanupLocalFile(req.file);
      console.error("Report upload error:", error.message);
      if (error.name === "ValidationError") return res.status(400).json({ message: error.message });
      return res.status(500).json({ message: "Server error while saving the record." });
    }
  }
);



router.get("/patient/my", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "patient") return res.status(403).json({ message: "Only patients can view their records from this route." });
    const reports = await MedicalReport.find({ patientId: req.user.userId })
      .populate(doctorPopulate)
      .populate("appointmentId", "appointmentDate startTime endTime")
      .sort({ reportDate: -1, createdAt: -1 });
    return res.status(200).json({ message: "Patient records fetched successfully.", totalReports: reports.length, reports });
  } catch (error) {
    console.error("Fetch patient reports error:", error.message);
    return res.status(500).json({ message: "Server error while fetching records." });
  }
});


router.get("/doctor/patient/:patientId", ...doctorOnly, async (req, res) => {
  try {
    const { patientId } = req.params;
    if (!mongoose.isValidObjectId(patientId)) return res.status(400).json({ message: "Invalid patient ID." });
    if (!(await relatedDoctor(req.doctor._id, patientId))) return res.status(403).json({ message: "You can only view records of patients you have an appointment with." });

    const reports = await MedicalReport.find({ patientId })
      .populate("patientId", "fullName email phoneNumber dateOfBirth")
      .populate(doctorPopulate)
      .populate("appointmentId", "appointmentDate startTime")
      .sort({ reportDate: -1, createdAt: -1 });
    return res.status(200).json({ message: "Patient records fetched successfully.", totalReports: reports.length, reports });
  } catch (error) {
    console.error("Doctor fetch patient reports error:", error.message);
    return res.status(500).json({ message: "Server error while fetching patient records." });
  }
});


router.get("/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid record ID." });
    const report = await MedicalReport.findById(req.params.id)
      .populate("patientId", "fullName email phoneNumber")
      .populate(doctorPopulate)
      .populate("appointmentId", "appointmentDate startTime endTime");
    if (!report) return res.status(404).json({ message: "Record not found." });
    if (!(await authorize(req, { patientId: report.patientId._id, doctorId: report.doctorId?._id }))) return res.status(403).json({ message: "Access denied to this record." });
    return res.status(200).json({ message: "Record fetched successfully.", report });
  } catch (error) {
    console.error("Fetch single report error:", error.message);
    return res.status(500).json({ message: "Server error while fetching the record." });
  }
});


async function sendFile(req, res, asDownload) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid record ID." });
    const report = await MedicalReport.findById(req.params.id);
    if (!report) return res.status(404).json({ message: "Record not found." });
    if (!(await authorize(req, report))) return res.status(403).json({ message: "Access denied." });
    if (!report.filePath) return res.status(404).json({ message: "This record has no attached file." });

    if (isUrl(report.filePath)) {
      const url = asDownload && report.filePath.includes("/upload/") ? report.filePath.replace("/upload/", "/upload/fl_attachment/") : report.filePath;
      return res.redirect(url);
    }
    let resolved = path.resolve(report.filePath);
    if (!fs.existsSync(resolved)) {
      const fileNameOnly = path.basename(String(report.filePath).replace(/\\/g, "/"));
      resolved = path.join(__dirname, "..", "uploads", fileNameOnly);
    }
    if (!fs.existsSync(resolved)) return res.status(404).json({ message: "Physical file was not found on the server." });
    if (asDownload) return res.download(resolved, report.fileName);

    res.setHeader("Content-Type", report.fileType);
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(report.fileName)}"`);
    return fs.createReadStream(resolved).pipe(res);
  } catch (error) {
    console.error("Send report file error:", error.message);
    return res.status(500).json({ message: "Server error while opening the file." });
  }
}
router.get("/:id/view", authMiddleware, (req, res) => sendFile(req, res, false));
router.get("/:id/download", authMiddleware, (req, res) => sendFile(req, res, true));


router.delete("/:id", ...doctorOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid record ID." });
    const report = await MedicalReport.findOne({ _id: req.params.id, doctorId: req.doctor._id });
    if (!report) return res.status(404).json({ message: "Record not found or not created by you." });

    if (report.filePath && !isUrl(report.filePath) && fs.existsSync(report.filePath)) {
      fs.unlink(report.filePath, (err) => err && console.error("Error removing file:", err.message));
    }
    await MedicalReport.deleteOne({ _id: report._id });
    return res.status(200).json({ message: "Record deleted." });
  } catch (error) {
    console.error("Delete report error:", error.message);
    return res.status(500).json({ message: "Server error while deleting the record." });
  }
});

module.exports = router;