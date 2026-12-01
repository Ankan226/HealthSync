const express = require("express");
const mongoose = require("mongoose");

const authMiddleware = require("../middleware/authMiddleware");
const MedicalReport = require("../models/medicalReport");
const Prescription = require("../models/prescription");
const { extractDocumentText } = require("../services/documentExtractionService");
const { LANGUAGES, explainPrescription, explainReport } = require("../services/explainService");

const router = express.Router();
router.use(authMiddleware);
router.use((req, res, next) => {
  if (req.user.role !== "patient") return res.status(403).json({ success: false, message: "Only patients can use explanations." });
  next();
});

const isProd = process.env.NODE_ENV === "production";
const TTL_MS = 30 * 60 * 1000;


const textCache = new Map();
const resultCache = new Map();
const cacheGet = (map, key) => {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    map.delete(key);
    return null;
  }
  return hit.val;
};
const cachePut = (map, key, val) => {
  if (map.size >= 200) map.delete(map.keys().next().value);
  map.set(key, { at: Date.now(), val });
};

function languageOf(body, res) {
  const lang = body?.language === undefined ? "English" : body.language;
  if (LANGUAGES.includes(lang)) return lang;
  res.status(400).json({ success: false, message: "Unsupported language.", supportedLanguages: LANGUAGES });
  return null;
}

const fail = (res, label, error, message) => {
  console.error(`${label}:`, error.stack || error.message);
  return res.status(error.status || 500).json({ success: false, message: error.status ? error.message : message, ...(isProd ? {} : { detail: error.message }) });
};

router.post("/report/:reportId", async (req, res) => {
  try {
    const { reportId } = req.params;
    if (!mongoose.isValidObjectId(reportId)) return res.status(400).json({ success: false, message: "Invalid report ID." });
    const language = languageOf(req.body, res);
    if (!language) return;

    const report = await MedicalReport.findOne({ _id: reportId, patientId: req.user.userId });
    if (!report) return res.status(404).json({ success: false, message: "Medical report not found." });
    if (!report.filePath) return res.status(400).json({ success: false, message: "This record has no attached file to explain." });

    const stamp = new Date(report.updatedAt || report.createdAt || 0).getTime();
    const key = `${report._id}:${stamp}:${language}`;
    const cached = req.query.refresh === "1" ? null : cacheGet(resultCache, key);
    if (cached) return res.status(200).json({ success: true, message: "Report explained.", reportId: report._id, reportTitle: report.title, cached: true, result: cached });

    let text = cacheGet(textCache, `${report._id}:${stamp}`);
    if (!text) {
      try {
        text = await extractDocumentText(report);
      } catch (e) {
        e.status = 422;
        e.message = `We couldn't read the text in this file (${e.message}). A clear PDF works best; for photos, make sure the page is sharp and well lit.`;
        throw e;
      }
      cachePut(textCache, `${report._id}:${stamp}`, text);
    }

    const result = await explainReport({ text, language, title: report.title });
    if (result.mode === "ai") cachePut(resultCache, key, result);
    return res.status(200).json({ success: true, message: "Report explained.", reportId: report._id, reportTitle: report.title, cached: false, result });
  } catch (error) {
    return fail(res, "Report explanation failed", error, "We couldn't explain this report right now. Please try again.");
  }
});


router.post("/prescription/:prescriptionId", async (req, res) => {
  try {
    const { prescriptionId } = req.params;
    if (!mongoose.isValidObjectId(prescriptionId)) return res.status(400).json({ success: false, message: "Invalid prescription ID." });
    const language = languageOf(req.body, res);
    if (!language) return;

    const prescription = await Prescription.findOne({ _id: prescriptionId, patientId: req.user.userId, status: "issued" })
      .populate({ path: "doctorId", select: "userId", populate: { path: "userId", select: "fullName" } })
      .lean();
    if (!prescription) return res.status(404).json({ success: false, message: "Issued prescription not found." });

    const name = prescription.doctorId?.userId?.fullName || "";
    const result = explainPrescription({ prescription, language, doctorName: name && !/^dr\.?\s/i.test(name) ? `Dr. ${name}` : name });
    return res.status(200).json({ success: true, message: "Prescription explained.", prescriptionId: prescription._id, result });
  } catch (error) {
    return fail(res, "Prescription explanation failed", error, "We couldn't explain this prescription right now. Please try again.");
  }
});

module.exports = router;