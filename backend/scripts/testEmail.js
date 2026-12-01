require("dotenv").config();
const { describeEmailConfig, emailProvider, sendEmail } = require("../services/emailService");

(async () => {
  console.log("Email config:", describeEmailConfig());
  if (!emailProvider()) {
    console.error("\n❌ No email provider configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS (and EMAIL_FROM) or BREVO_API_KEY in backend/.env");
    process.exit(1);
  }
  const to = process.argv[2] || process.env.SMTP_USER;
  try {
    const r = await sendEmail({
      to,
      subject: "HealthSync test email",
      text: "If you can read this, HealthSync email is working.",
      html: "<p>If you can read this, <b>HealthSync email is working</b>.</p>",
    });
    console.log(`\n✅ Sent to ${to} via ${r.provider}. Check your inbox (and spam).`);
  } catch (e) {
    console.error(`\n❌ ${e.message}`);
    process.exit(1);
  }
})();