const express = require("express");
const mongoose = require("mongoose");

const Doctor = require("../models/doctor");
const authMiddleware = require("../middleware/authMiddleware");
const { getAvailabilityCalendar, todayIST, addDays } = require("../services/doctorAvailabilityService");

const router = express.Router();
router.use(authMiddleware);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


router.get("/", async (req, res) => {
  try {
    const { q, specialization } = req.query;
    const filter = { verificationStatus: "approved" };

    if (typeof specialization === "string" && specialization.trim()) {
      filter.specialization = new RegExp(`^${escapeRegex(specialization.trim())}$`, "i");
    }

    const docs = await Doctor.find(filter)
      .populate("userId", "fullName profilePhotoUrl isActive")
      .select("userId specialization qualification experience consultationFee bio")
      .lean();

    let list = docs
      .filter((d) => d.userId && d.userId.isActive)
      .map((d) => ({
        doctorId: d._id.toString(),
        name: d.userId.fullName,
        profilePhotoUrl: d.userId.profilePhotoUrl || null,
        specialization: d.specialization,
        qualification: d.qualification,
        experience: d.experience,
        consultationFee: d.consultationFee,
        bio: d.bio || "",
      }));

    if (typeof q === "string" && q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter(
        (d) => d.name.toLowerCase().includes(needle) || d.specialization.toLowerCase().includes(needle)
      );
    }

    list.sort((a, b) => a.name.localeCompare(b.name));

    return res.status(200).json({ success: true, total: list.length, doctors: list });
  } catch (error) {
    console.error("Doctor directory error:", error.message);
    return res.status(500).json({ message: "Unable to fetch doctors." });
  }
});



router.get("/:doctorId/availability", async (req, res) => {
  try {
    const { doctorId } = req.params;

    if (!mongoose.isValidObjectId(doctorId)) {
      return res.status(400).json({ success: false, message: "Invalid doctor ID." });
    }

    const today = todayIST();
    const from = req.query.from || today;
    const to = req.query.to || addDays(from, 30);

    const result = await getAvailabilityCalendar(doctorId, from, to);

    let nextAvailable;
    if (req.query.next === "1") {
      const horizon = await getAvailabilityCalendar(doctorId, today, addDays(today, 90));
      nextAvailable = Object.keys(horizon.dates).sort()[0] || null;
    }

    return res.status(200).json({ success: true, ...result, nextAvailable });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
});

module.exports = router;