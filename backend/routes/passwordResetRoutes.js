const express = require("express");
const crypto = require("crypto");

const User = require("../models/user");
const { sendEmail } = require("../services/emailService");

const router = express.Router();
const isProd = process.env.NODE_ENV === "production";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC = "If an account with that email exists, a password reset link has been sent.";
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const clearToken = (id) =>
  User.updateOne({ _id: id }, { $set: { resetPasswordToken: null, resetPasswordExpires: null } }, { runValidators: false }).catch(() => {});

router.post("/forgot-password", async (req, res) => {
  let user = null;
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!EMAIL_RE.test(email)) return res.status(400).json({ message: "Please provide a valid email address." });

    user = await User.findOne({ email });
    if (!user) return res.status(200).json({ message: GENERIC }); 

    const token = crypto.randomBytes(32).toString("hex");
    await User.updateOne(
      { _id: user._id },
      { $set: { resetPasswordToken: crypto.createHash("sha256").update(token).digest("hex"), resetPasswordExpires: new Date(Date.now() + 10 * 60 * 1000) } },
      { runValidators: false }
    );

    const frontendUrl = (process.env.FRONTEND_URL || (isProd ? "" : "http://localhost:5173")).replace(/\/$/, "");
    if (!frontendUrl) throw new Error("FRONTEND_URL is not set.");
    const link = `${frontendUrl}/reset-password?token=${token}&email=${encodeURIComponent(user.email)}`;
    const name = user.fullName || "there";

    try {
      await sendEmail({
        to: user.email,
        toName: user.fullName,
        subject: "HealthSync - Password Reset",
        text: `Hello ${name},\n\nWe received a request to reset your HealthSync password.\n\nOpen this link to create a new password:\n${link}\n\nThis link expires in 10 minutes. If you did not request this, you can ignore this email.\n\nHealthSync Team`,
        html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;line-height:1.6">
          <h2>Reset your HealthSync password</h2>
          <p>Hello ${escapeHtml(name)},</p>
          <p>We received a request to reset your HealthSync password.</p>
          <p><a href="${link}" style="display:inline-block;padding:10px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:6px">Reset Password</a></p>
          <p>This link expires in 10 minutes. If you did not request this, you can ignore this email.</p>
          <p>HealthSync Team</p></div>`,
      });
      return res.status(200).json({ message: "Password reset email sent successfully." });
    } catch (mailError) {
      if (mailError.code === "EMAIL_NOT_CONFIGURED" && !isProd && process.env.DEV_SHOW_RESET_LINK === "true") {
        console.log(`[DEV] Password reset link for ${user.email}: ${link}`);
        return res.status(200).json({ message: "Email isn't configured, so a demo reset link was generated.", devResetLink: link });
      }
      throw mailError;
    }
  } catch (error) {
    console.error("Forgot password error:", error.code || "", error.message);
    if (user) await clearToken(user._id);

    if (error.code === "EMAIL_NOT_CONFIGURED") {
      return res.status(503).json({
        message: isProd
          ? "Unable to send password reset email. Please try again later."
          : "Email isn't configured on the server. Set BREVO_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS (+ EMAIL_FROM) in backend/.env, or DEV_SHOW_RESET_LINK=true for local demos.",
      });
    }
    return res.status(500).json({
      message: "Unable to send password reset email. Please try again later.",
      ...(isProd ? {} : { detail: error.message }),
    });
  }
});

module.exports = router;