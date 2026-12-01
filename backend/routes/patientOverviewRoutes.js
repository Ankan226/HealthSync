const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/user");
const Appointment = require("../models/appointment");
const authMiddleware = require("../middleware/authMiddleware");
const doctorVerificationMiddleware = require("../middleware/doctorVerificationMiddleware");

const router = express.Router();


router.get("/:patientId/overview", authMiddleware, doctorVerificationMiddleware, async (req, res) => {
  try {
    const { patientId } = req.params;
    if (!mongoose.isValidObjectId(patientId)) return res.status(400).json({ message: "Invalid patient ID." });

    const related = await Appointment.exists({ doctorId: req.doctor._id, patientId });
    if (!related) return res.status(403).json({ message: "You can only view patients you have an appointment with." });

    const patient = await User.findOne({ _id: patientId, role: "patient" })
      .select("fullName email phoneNumber dateOfBirth gender bloodGroup allergies profilePhotoUrl")
      .lean();
    if (!patient) return res.status(404).json({ message: "Patient not found." });

    return res.status(200).json({ patient: { ...patient, allergies: patient.allergies || [] } });
  } catch (error) {
    console.error("Patient overview error:", error.message);
    return res.status(500).json({ message: "Unable to load the patient." });
  }
});

module.exports = router;