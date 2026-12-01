
// const express = require("express");
// const mongoose = require("mongoose");
// require("dotenv").config();

// const authRoutes = require("./routes/authRoutes");
// const doctorRoutes = require("./routes/doctorRoutes");
// const scheduleRoutes = require("./routes/scheduleRoutes");
// const appointmentRoutes = require("./routes/appointmentRoutes");
// const paymentWebhookRoutes = require("./routes/paymentWebhookRoutes");
// const prescriptionRoutes = require("./routes/prescriptionRoutes");
// const reportRoutes = require("./routes/reportRoutes");
// const aiRoutes = require("./routes/aiRoutes");
// const medicalSummaryRoutes = require("./routes/medicalSummaryRoutes");

// const app = express();

// // Razorpay webhook MUST come before express.json()
// // It needs the raw request body for signature verification.
// app.use(
//   "/api/payments/razorpay/webhook",
//   express.raw({ type: "application/json" }),
//   paymentWebhookRoutes
// );

// // Parse JSON and URL-encoded request bodies
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // API routes
// app.use("/api/auth", authRoutes);
// app.use("/api/doctor", doctorRoutes);
// app.use("/api/doctor/schedules", scheduleRoutes);
// app.use("/api/appointments", appointmentRoutes);
// app.use("/api/prescriptions", prescriptionRoutes);
// app.use("/api/reports", reportRoutes);
// app.use("/api/ai", aiRoutes);
// app.use("/api/medical-summary", medicalSummaryRoutes);

// // Health check – used by Render
// app.get("/health", (req, res) => {
//   res.status(200).json({ status: "ok" });
// });

// app.get("/api/message", (req, res) => {
//   res.json({
//     message: "Hello from the Healthsync backend!",
//   });
// });

// async function startServer() {
//   try {
//     await mongoose.connect(process.env.MONGODB_URI);

//     console.log("Connected database:", mongoose.connection.name);
//     console.log("MongoDB Atlas connected successfully!");

//     const PORT = process.env.PORT || 5000;

//     app.listen(PORT, "0.0.0.0", () => {
//       console.log(`Backend running on port ${PORT}`);
//     });
//   } catch (error) {
//     console.error("MongoDB connection failed:", error.message);
//     process.exit(1);
//   }
// }

// startServer();










// const express = require("express");
// const mongoose = require("mongoose");
// const path = require("path");
// require("dotenv").config();

// const authRoutes = require("./routes/authRoutes");
// const doctorRoutes = require("./routes/doctorRoutes");
// const doctorDirectoryRoutes = require("./routes/doctorDirectoryRoutes");
// const scheduleRoutes = require("./routes/scheduleRoutes");
// const appointmentRoutes = require("./routes/appointmentRoutes");
// const paymentWebhookRoutes = require("./routes/paymentWebhookRoutes");
// const prescriptionRoutes = require("./routes/prescriptionRoutes");
// const reportRoutes = require("./routes/reportRoutes");
// const aiRoutes = require("./routes/aiRoutes");
// const medicalSummaryRoutes = require("./routes/medicalSummaryRoutes");
// const profileRoutes = require("./routes/profileRoutes");
// const adminRoutes = require("./routes/adminRoutes");
// const auditMiddleware = require("./middleware/auditMiddleware");

// const app = express();

// // Needed on Render/Heroku so req.ip (used by the audit log) is the real client IP.
// app.set("trust proxy", 1);

// // Razorpay webhook MUST come before express.json()
// app.use(
//   "/api/payments/razorpay/webhook",
//   express.raw({ type: "application/json" }),
//   paymentWebhookRoutes
// );

// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // Profile photos are public. Reports and licenses are NOT served statically.
// app.use(
//   "/uploads/profile-photos",
//   express.static(path.join(__dirname, "uploads", "profile-photos"))
// );

// // Records who did what (writes + sensitive reads) into the AuditLog collection.
// app.use(auditMiddleware);

// app.use("/api/auth", authRoutes);
// app.use("/api/profile", profileRoutes);
// app.use("/api/admin", adminRoutes);
// app.use("/api/doctors", doctorDirectoryRoutes);
// app.use("/api/doctor", doctorRoutes);
// app.use("/api/doctor/schedules", scheduleRoutes);
// app.use("/api/appointments", appointmentRoutes);
// app.use("/api/prescriptions", prescriptionRoutes);
// app.use("/api/reports", reportRoutes);
// app.use("/api/ai", aiRoutes);
// app.use("/api/medical-summary", medicalSummaryRoutes);

// app.get("/health", (req, res) => {
//   res.status(200).json({ status: "ok" });
// });

// app.get("/api/message", (req, res) => {
//   res.json({ message: "Hello from the Healthsync backend!" });
// });

// async function startServer() {
//   try {
//     await mongoose.connect(process.env.MONGODB_URI);

//     console.log("Connected database:", mongoose.connection.name);
//     console.log("MongoDB Atlas connected successfully!");

//     const PORT = process.env.PORT || 5000;

//     app.listen(PORT, "0.0.0.0", () => {
//       console.log(`Backend running on port ${PORT}`);
//     });
//   } catch (error) {
//     console.error("MongoDB connection failed:", error.message);
//     process.exit(1);
//   }
// }

// startServer();








const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const passwordResetRoutes = require("./routes/passwordResetRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const doctorDirectoryRoutes = require("./routes/doctorDirectoryRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const paymentWebhookRoutes = require("./routes/paymentWebhookRoutes");
const prescriptionRevisionRoutes = require("./routes/prescriptionRevisionRoutes");
const prescriptionRoutes = require("./routes/prescriptionRoutes");
const reportRoutes = require("./routes/reportRoutes");
const aiRoutes = require("./routes/aiRoutes");
const agentRoutes = require("./routes/agentRoutes");
const medicalSummaryRoutes = require("./routes/medicalSummaryRoutes");
const profileRoutes = require("./routes/profileRoutes");
const patientOverviewRoutes = require("./routes/patientOverviewRoutes");
const adminRoutes = require("./routes/adminRoutes");
const auditMiddleware = require("./middleware/auditMiddleware");

const app = express();

// Needed on Render/Heroku so req.ip (used by the audit log) is the real client IP.
app.set("trust proxy", 1);

// Razorpay webhook MUST come before express.json()
app.use("/api/payments/razorpay/webhook", express.raw({ type: "application/json" }), paymentWebhookRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Profile photos are public. Reports and licenses are NOT served statically.
app.use("/uploads/profile-photos", express.static(path.join(__dirname, "uploads", "profile-photos")));

// Records who did what (writes + sensitive reads) into the AuditLog collection.
app.use(auditMiddleware);

// passwordResetRoutes first: it overrides the old /forgot-password handler in authRoutes.
app.use("/api/auth", passwordResetRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/patients", patientOverviewRoutes);
app.use("/api/doctors", doctorDirectoryRoutes);
app.use("/api/doctor", doctorRoutes);
app.use("/api/doctor/schedules", scheduleRoutes);
app.use("/api/appointments", appointmentRoutes);
// revision routes first: they add edit/delete and the follow-up overview.
app.use("/api/prescriptions", prescriptionRevisionRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/medical-summary", medicalSummaryRoutes);

app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/message", (req, res) => {
  res.json({ message: "Hello from the Healthsync backend!" });
});

async function startServer() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("Connected database:", mongoose.connection.name);
    console.log("MongoDB Atlas connected successfully!");

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
}

startServer();