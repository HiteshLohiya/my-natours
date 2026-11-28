const nodemailer = require("nodemailer");
const { convert } = require("html-to-text");

const { welcome, passwordReset } = require("./emailTemplates");

module.exports = class Email {
  constructor(user, url) {
    this.to = user.email;
    this.firstName = user.name ? user.name.split(" ")[0] : "Explorer";
    this.url = url;
    this.from = process.env.EMAIL_FROM || "Natours <admin@natours.io>";
  }

  newTransport() {
    const timeouts = { connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 };
    const brevo = process.env.NODE_ENV === "production" && process.env.BREVO_HOST;
    const host = brevo ? process.env.BREVO_HOST : process.env.EMAIL_HOST;
    const port = Number(brevo ? process.env.BREVO_PORT : process.env.EMAIL_PORT || 2525);
    const user = brevo ? process.env.BREVO_LOGIN : process.env.EMAIL_USERNAME;
    const pass = brevo ? process.env.BREVO_PASSWORD : process.env.EMAIL_PASSWORD;
    if (!host || !user || !pass || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("Email delivery is unavailable.");
    }
    return nodemailer.createTransport({ ...timeouts, host, port, secure: port === 465, auth: { user, pass } });
  }

  generateHtml(template) {
    const render = template === "welcome" ? welcome : passwordReset;
    return render({ firstName: this.firstName, url: this.url });
  }

  async send(template, subject) {
    const html = this.generateHtml(template);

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
