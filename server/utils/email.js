const nodemailer = require("nodemailer");
const { convert } = require("html-to-text");

function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, char => entities[char]);
}

module.exports = class Email {
  constructor(user, url) {
    this.to = user.email;
    this.firstName = user.name ? user.name.split(" ")[0] : "Explorer";
    this.url = url;
    this.from = process.env.EMAIL_FROM || "Natours <admin@natours.io>";
  }

  newTransport() {
    const timeouts = { connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 };
    if (process.env.NODE_ENV === "production" && process.env.BREVO_HOST) {
      return nodemailer.createTransport({
        ...timeouts,
        host: process.env.BREVO_HOST,
        port: process.env.BREVO_PORT,
        auth: {
          user: process.env.BREVO_LOGIN,
          pass: process.env.BREVO_PASSWORD,
        },
      });
    }

    return nodemailer.createTransport({
      ...timeouts,
      host: process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io",
      port: process.env.EMAIL_PORT || 2525,
      auth: {
        user: process.env.EMAIL_USERNAME,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }

  generateHtml(template, subject) {
    const link = new URL(this.url);
    if (!["https:", "http:"].includes(link.protocol) || link.username || link.password) {
      throw new Error("Invalid email link.");
    }
    const href = escapeHtml(link.href);
    const name = escapeHtml(this.firstName);
    if (template === "welcome") {
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
          <h2 style="color: #059669; margin-top: 0;">Welcome to Natours, ${name}!</h2>
          <p style="color: #475569; line-height: 1.6;">We're thrilled to have you join our global community of adventurers and explorers.</p>
          <p style="color: #475569; line-height: 1.6;">Ready to book your next mountain or forest trek? Head over to your profile to get started:</p>
          <div style="margin: 24px 0;">
            <a href="${href}" style="background-color: #059669; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">View Profile</a>
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 16px;">© ${new Date().getFullYear()} Natours Inc. All rights reserved.</p>
        </div>
      `;
    }

    // Password reset template
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <h2 style="color: #059669; margin-top: 0;">Password Reset Request</h2>
        <p style="color: #475569; line-height: 1.6;">Hi ${name},</p>
        <p style="color: #475569; line-height: 1.6;">Forgot your password? Click the link below to set a new password. This link is valid for 10 minutes:</p>
        <div style="margin: 24px 0;">
          <a href="${href}" style="background-color: #059669; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">Reset Your Password</a>
        </div>
        <p style="color: #475569; font-size: 13px;">If you didn't request a password reset, please ignore this email.</p>
        <p style="color: #94a3b8; font-size: 12px; margin-top: 32px; border-top: 1px solid #e2e8f0; padding-top: 16px;">© ${new Date().getFullYear()} Natours Inc. All rights reserved.</p>
      </div>
    `;
  }

  async send(template, subject) {
    const html = this.generateHtml(template, subject);

    const mailOptions = {
      from: this.from,
      to: this.to,
      subject,
      html,
      text: convert(html, { wordwrap: 130 }),
    };

    await this.newTransport().sendMail(mailOptions);
  }

  async sendWelcome() {
    await this.send("welcome", "Welcome to the Natours Family!");
  }

  async sendPasswordReset() {
    await this.send(
      "passwordReset",
      "Your password reset token (valid for 10 minutes)"
    );
  }
};
