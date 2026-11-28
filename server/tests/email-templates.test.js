const { test } = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");
const { convert } = require("html-to-text");
const { welcome, passwordReset } = require("../utils/emailTemplates");
const Email = require("../utils/email");

test("native email templates retain welcome/reset content, shared styling, links and footer", () => {
  const values = { firstName: "Explorer", url: "https://example.invalid/me" };
  const messages = [
    [welcome(values), "Welcome to Natours, Explorer!", "View Profile",
      "We're thrilled to have you join our global community of adventurers and explorers."],
    [passwordReset({ ...values, url: "https://example.invalid/reset-password/fixture" }),
      "Password Reset Request", "Reset Your Password", "This link is valid for 10 minutes:"],
  ];
  for (const [html, heading, action, content] of messages) {
    assert.ok(html.includes(heading));
    assert.ok(html.includes(content));
    assert.ok(html.includes(">" + action + "</a>"));
    for (const style of ["font-family: Arial, sans-serif", "max-width: 600px", "padding: 24px",
      "border-radius: 12px", "background: #ffffff", "background-color: #059669"]) assert.ok(html.includes(style));
    assert.ok(html.includes("© " + new Date().getFullYear() + " Natours Inc. All rights reserved."));
  }
  assert.ok(messages[0][0].includes('href="https://example.invalid/me"'));
  assert.ok(messages[1][0].includes('href="https://example.invalid/reset-password/fixture"'));
  assert.ok(messages[1][0].includes("If you didn't request a password reset, please ignore this email."));
});

test("both native templates escape every HTML delimiter in names and validated link attributes", () => {
  const firstName = 'É<&>"\'Explorer';
  const url = "https://example.invalid/me/'quoted'?a=1&b=2";
  for (const render of [welcome, passwordReset]) {
    const html = render({ firstName, url });
    assert.ok(html.includes("É&lt;&amp;&gt;&quot;&#39;Explorer"));
    assert.ok(html.includes('href="https://example.invalid/me/&#39;quoted&#39;?a=1&amp;b=2"'));
    assert.ok(!html.includes(firstName));
    const injected = render({ firstName: '<img/src=x/onerror="alert(1)">', url });
    assert.ok(!injected.includes("<img"));
    assert.ok(injected.includes("&lt;img/src=x/onerror=&quot;alert(1)&quot;&gt;"));
    const text = convert(html, { wordwrap: 130 });
    assert.ok(text.toLowerCase().includes(firstName.toLowerCase()));
    assert.ok(text.includes(url));
  }
});

test("both templates reject unsafe, credential-bearing or relative URLs and allow HTTP(S)", () => {
  for (const render of [welcome, passwordReset]) {
    for (const url of ["javascript:alert(1)", "data:text/html,fixture", "file:///fixture", "ftp://example.invalid",
      "https://user:password@example.invalid/me", "https://user@example.invalid/me", "/me", "//example.invalid/me", "invalid"]) {
      assert.throws(() => render({ firstName: "Fixture", url }));
    }
    for (const url of ["http://localhost:5173/me", "https://example.invalid/me"]) {
      assert.ok(render({ firstName: "Fixture", url }).includes('href="' + url + '"'));
    }
  }
});

test("email utility preserves first-name/fallback behavior, subjects and escaped HTML/plain-text MIME offline", async t => {
  const email = new Email({ name: "É<&Explorer> Surname", email: "fixture@example.invalid" },
    "https://example.invalid/reset-password/fixture?a=1&b=2");
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const subjects = ["Welcome to the Natours Family!", "Your password reset token (valid for 10 minutes)"];
  const options = [];
  t.mock.method(email, "newTransport", () => ({ async sendMail(mail) {
    options.push(mail);
    const message = (await transport.sendMail(mail)).message.toString();
    assert.match(message, /multipart\/alternative/);
    assert.match(message, /text\/plain/);
    assert.match(message, /text\/html/);
  } }));
  await email.sendWelcome();
  await email.sendPasswordReset();
  assert.deepEqual(options.map(mail => mail.subject), subjects);
  for (const mail of options) {
    assert.ok(mail.html.includes("É&lt;&amp;Explorer&gt;"));
    assert.ok(!mail.html.includes("Surname"));
    assert.equal(mail.text, convert(mail.html, { wordwrap: 130 }));
    assert.ok(mail.text.includes(email.url));
    assert.ok(mail.text.toLowerCase().includes("é<&explorer>"));
  }
  assert.ok(new Email({ email: "fixture@example.invalid" }, "https://example.invalid/me")
    .generateHtml("welcome").includes("Welcome to Natours, Explorer!"));
});
