const express = require("express");
const fs = require("fs");
const path = require("path");

const User = require("../models/user");
const Doctor = require("../models/doctor");
const authMiddleware = require("../middleware/authMiddleware");
const photoUpload = require("../middleware/profilePhotoMiddleware");

const router = express.Router();
router.use(authMiddleware);

const GENDERS = ["male", "female", "other", "prefer_not_to_say"];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;
const LOCAL_PREFIX = "/uploads/profile-photos/";

function removeLocalPhoto(url) {
  if (typeof url === "string" && url.startsWith(LOCAL_PREFIX)) {
    const file = path.join(__dirname, "..", "uploads", "profile-photos", path.basename(url));
    fs.unlink(file, () => {});
  }
}

async function buildProfile(userId) {
  const user = await User.findById(userId)
    .select("-passwordHash -resetPasswordToken -resetPasswordExpires")
    .lean();
  if (!user) return null;

  const profile = {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: user.role,
    dateOfBirth: user.dateOfBirth || null,
    gender: user.gender || "",
    bloodGroup: user.bloodGroup || "",
    allergies: user.allergies || [],
    profilePhotoUrl: user.profilePhotoUrl || null,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt || null,
  };

  if (user.role === "doctor") {
    const d = await Doctor.findOne({ userId }).lean();
    if (d) {
      profile.doctor = {
        doctorId: d._id,
        specialization: d.specialization,
        qualification: d.qualification,
        experience: d.experience,
        consultationFee: d.consultationFee,
        medicalRegistrationNumber: d.medicalRegistrationNumber,
        bio: d.bio || "",
        verificationStatus: d.verificationStatus,
      };
    }
  }
  return profile;
}


router.get("/", async (req, res) => {
  try {
    const profile = await buildProfile(req.user.userId);
    if (!profile) return res.status(404).json({ message: "User not found." });
    return res.status(200).json({ message: "Profile fetched successfully.", profile });
  } catch (error) {
    console.error("Profile fetch error:", error.message);
    return res.status(500).json({ message: "Unable to fetch profile." });
  }
});

router.patch("/", async (req, res) => {
  try {
    const body = req.body || {};
    const bad = (message) => res.status(400).json({ message });

    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: "User not found." });

    const userUpdates = {};
    const doctorUpdates = {};

    if (body.fullName !== undefined) {
      const v = String(body.fullName).trim();
      if (v.length < 2 || v.length > 100) return bad("Full name must be between 2 and 100 characters.");
      userUpdates.fullName = v;
    }

    if (body.phoneNumber !== undefined) {
      const v = String(body.phoneNumber).trim();
      if (!PHONE_RE.test(v)) return bad("Please enter a valid phone number.");
      userUpdates.phoneNumber = v;
    }

    if (body.dateOfBirth !== undefined && user.role === "patient") {
      const v = String(body.dateOfBirth);
      const dob = new Date(v);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
        Number.isNaN(dob.getTime()) ||
        dob.toISOString().slice(0, 10) !== v ||
        dob >= new Date()
      ) {
        return bad("Please enter a valid date of birth in YYYY-MM-DD format.");
      }
      userUpdates.dateOfBirth = dob;
    }

    if (body.gender !== undefined) {
      if (body.gender !== "" && !GENDERS.includes(body.gender)) return bad("Invalid gender.");
      userUpdates.gender = body.gender;
    }

    if (body.bloodGroup !== undefined) {
      if (body.bloodGroup !== "" && !BLOOD_GROUPS.includes(body.bloodGroup)) return bad("Invalid blood group.");
      userUpdates.bloodGroup = body.bloodGroup;
    }

    if (body.allergies !== undefined) {
      if (!Array.isArray(body.allergies)) return bad("Allergies must be a list.");
      const clean = [...new Set(body.allergies.map((s) => String(s).trim()).filter(Boolean))];
      if (clean.length > 20 || clean.some((s) => s.length > 50)) {
        return bad("Up to 20 allergies, each at most 50 characters.");
      }
      userUpdates.allergies = clean;
    }


    if (user.role === "doctor") {
      if (body.qualification !== undefined) {
        const v = String(body.qualification).trim();
        if (!v) return bad("Qualification cannot be empty.");
        doctorUpdates.qualification = v;
      }
      if (body.experience !== undefined) {
        const n = Number(body.experience);
        if (!Number.isFinite(n) || n < 0 || n > 70) return bad("Please enter valid years of experience.");
        doctorUpdates.experience = n;
      }
      if (body.consultationFee !== undefined) {
        const n = Number(body.consultationFee);
        if (!Number.isFinite(n) || n < 0) return bad("Please enter a valid consultation fee.");
        doctorUpdates.consultationFee = n;
      }
      if (body.bio !== undefined) {
        const v = String(body.bio).trim();
        if (v.length > 500) return bad("Bio must be 500 characters or fewer.");
        doctorUpdates.bio = v;
      }
    }

    if (Object.keys(userUpdates).length) {
      await User.updateOne({ _id: user._id }, { $set: userUpdates }, { runValidators: true });
    }
    if (user.role === "doctor" && Object.keys(doctorUpdates).length) {
      await Doctor.updateOne({ userId: user._id }, { $set: doctorUpdates }, { runValidators: true });
    }

    return res.status(200).json({
      message: "Profile updated successfully.",
      profile: await buildProfile(user._id),
    });
  } catch (error) {
    console.error("Profile update error:", error.message);
    return res.status(500).json({ message: "Unable to update profile." });
  }
});


router.post(
  "/photo",
  (req, res, next) => {
    photoUpload.single("photo")(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          message: err.code === "LIMIT_FILE_SIZE" ? "Image must be smaller than 5 MB." : err.message || "Upload failed.",
        });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: "Please choose an image." });

      const url = /^https?:\/\//.test(req.file.path)
        ? req.file.path
        : `${LOCAL_PREFIX}${req.file.filename}`;

      const user = await User.findById(req.user.userId).select("profilePhotoUrl");
      removeLocalPhoto(user?.profilePhotoUrl);
      await User.updateOne({ _id: req.user.userId }, { $set: { profilePhotoUrl: url } });

      return res.status(200).json({ message: "Profile photo updated.", profilePhotoUrl: url });
    } catch (error) {
      console.error("Photo upload error:", error.message);
      return res.status(500).json({ message: "Unable to save profile photo." });
    }
  }
);


router.delete("/photo", async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("profilePhotoUrl");
    removeLocalPhoto(user?.profilePhotoUrl);
    await User.updateOne({ _id: req.user.userId }, { $set: { profilePhotoUrl: null } });
    return res.status(200).json({ message: "Profile photo removed.", profilePhotoUrl: null });
  } catch (error) {
    return res.status(500).json({ message: "Unable to remove profile photo." });
  }
});

module.exports = router;