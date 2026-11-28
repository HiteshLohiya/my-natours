function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, char => entities[char]);
}

function templateValues({ firstName = "Explorer", url }) {
  const link = new URL(url);
  if (!["https:", "http:"].includes(link.protocol) || link.username || link.password) {
    throw new Error("Invalid email link.");
  }
  return { href: escapeHtml(link.href), name: escapeHtml(firstName) };
}

function welcome(values) {
  const { href, name } = templateValues(values);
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

function passwordReset(values) {
  const { href, name } = templateValues(values);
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

module.exports = { welcome, passwordReset };
