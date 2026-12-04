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

app.get("/health", (req, res) => res.status(200).json({ status: "OK" }));

if (process.env.ENABLE_CHAOS === "true") {
  app.post("/chaos/crash", (req, res) => {
    res.json({ status: "crashing" });
    setTimeout(() => process.exit(1), 100);
  });
}

app.set("trust proxy", 1);
app.use("/api/payments/razorpay/webhook", express.raw({ type: "application/json" }), paymentWebhookRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads/profile-photos", express.static(path.join(__dirname, "uploads", "profile-photos")));
app.use(auditMiddleware);

app.use("/api/auth", passwordResetRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/patients", patientOverviewRoutes);
app.use("/api/doctors", doctorDirectoryRoutes);
app.use("/api/doctor", doctorRoutes);
app.use("/api/doctor/schedules", scheduleRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/prescriptions", prescriptionRevisionRoutes);
app.use("/api/prescriptions", prescriptionRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/medical-summary", medicalSummaryRoutes);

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