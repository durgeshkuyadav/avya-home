const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendOTPEmail = async (email, otp, name) => {
  if (!process.env.SMTP_USER) {
    console.log(`[DEV] OTP for ${email}: ${otp}`);
    return true;
  }
  await transporter.sendMail({
    from: `"${process.env.COMPANY_NAME}" <${process.env.SMTP_USER}>`,
    to: email,
    subject: 'Your OTP — Avya Home CRM',
    html: `
      <div style="font-family:Arial;max-width:500px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
        <h2 style="color:#1A1A2E">Avya Home Private Limited</h2>
        <p>Dear <strong>${name}</strong>,</p>
        <p>Your OTP for password reset is:</p>
        <div style="font-size:36px;font-weight:bold;color:#B8860B;text-align:center;padding:20px;background:#FDF6E3;border-radius:8px;letter-spacing:8px">${otp}</div>
        <p style="color:#888;margin-top:16px">This OTP expires in 10 minutes. Do not share it with anyone.</p>
        <hr style="border:none;border-top:1px solid #eee;margin:20px 0">
        <p style="font-size:12px;color:#aaa">Avya Home Private Limited — Real Estate Plot Management</p>
      </div>
    `,
  });
  return true;
};

const sendWelcomeEmail = async (email, name, associateCode, joiningDate) => {
  if (!process.env.SMTP_USER) {
    console.log(`[DEV] Welcome email for ${email}: ${associateCode}`);
    return true;
  }
  await transporter.sendMail({
    from: `"${process.env.COMPANY_NAME}" <${process.env.SMTP_USER}>`,
    to: email,
    subject: `Welcome to Avya Home Private Limited — ${associateCode}`,
    html: `
      <div style="font-family:Arial;max-width:600px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
        <div style="background:#1A1A2E;padding:20px;border-radius:8px;text-align:center;margin-bottom:20px">
          <h1 style="color:#B8860B;margin:0">AVYA HOME</h1>
          <p style="color:#fff;margin:4px 0">Private Limited</p>
        </div>
        <h2 style="color:#1A1A2E">Welcome Letter</h2>
        <p>Dear <strong>${name}</strong>,</p>
        <p>Welcome to the family of <strong>"AVYA HOME PRIVATE LIMITED"</strong> — your complete solution for wealth through real estate investment.</p>
        <p>We have developed an effective and proven plan to help you build a profitable real estate business. TDS will be deducted as per Income Tax Act 1961.</p>
        <p style="color:#B8860B;font-style:italic">Keep it up… See you at the top.</p>
        <table style="width:100%;border-top:1px solid #eee;border-bottom:1px solid #eee;padding:12px 0;margin:16px 0">
          <tr>
            <td><strong>Associate ID:</strong> ${associateCode}</td>
            <td style="text-align:right"><strong>Joining Date:</strong> ${joiningDate}</td>
          </tr>
        </table>
        <p>Thanking You,<br><strong>For AVYA HOME PRIVATE LIMITED,</strong></p>
        <p style="font-size:12px;color:#aaa;margin-top:20px">Note: This is a computer generated receipt and does not require signature.</p>
      </div>
    `,
  });
  return true;
};

module.exports = { sendOTPEmail, sendWelcomeEmail };
