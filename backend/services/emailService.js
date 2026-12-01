"use strict";

const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

function parseSender() {
  const raw = String(process.env.EMAIL_FROM || "").trim();
  const match = raw.match(/^(.*?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, "").trim() || "HealthSync",
      email: match[2].trim(),
    };
  }
  return {
    name: process.env.EMAIL_FROM_NAME || "HealthSync",
    email: process.env.EMAIL_FROM_EMAIL || raw || "ankanpal255@gmail.com",
  };
}

async function sendEmail({ to, email, subject, html, htmlContent, text, resetUrl }) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    throw new Error("BREVO_API_KEY is missing in .env");
  }

  const recipient = to || email;
  if (!recipient) {
    throw new Error("Recipient email address is required");
  }

  const sender = parseSender();
  const finalHtml =
    htmlContent ||
    html ||
    (resetUrl
      ? `<p>Reset your HealthSync password (expires in 10 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`
      : `<p>${text || ""}</p>`);

  const res = await fetch(BREVO_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      to: [{ email: recipient }],
      subject: subject || "Reset your HealthSync password",
      htmlContent: finalHtml,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Brevo API error (${res.status})`);
  }

  return data;
}

const sendResetPasswordEmail = sendEmail;

module.exports = sendEmail;
module.exports.sendEmail = sendEmail;
module.exports.sendResetPasswordEmail = sendResetPasswordEmail;