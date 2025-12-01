require('dotenv').config();
const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER && process.env.SMTP_PASS ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    } : undefined
  });
  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  if (!process.env.SMTP_HOST) {
    console.log('SMTP not configured. Skipping email to', to);
    return;
  }
  const from = process.env.MAIL_FROM || 'no-reply@example.com';
  const t = getTransporter();
  await t.sendMail({ from, to, subject, html, text });
}

module.exports = { sendMail };
