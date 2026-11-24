const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { basename } = require("node:path");
const fs = require("node:fs/promises");
const express = require("express");
const sharp = require("sharp");
const nodemailer = require("nodemailer");
const Email = require("../utils/email");

test("multipart profile and tour images pass through Multer and resize to JPEG", async t => {
  const outputs = new Map();
  // Capture the final file writes so the test never touches public assets.
  t.mock.method(fs, "writeFile", async (path, bytes) => outputs.set(basename(path), bytes));
  const user = require("../controllers/userController");
  const tour = require("../controllers/tourController");
  const app = express();
  app.patch("/profile", user.uploadUserPhoto, user.resizeUserPhoto, (req, res) =>
    res.json([req.file.filename]));
  app.patch("/tour", tour.uploadTourImages, tour.resizeTourImages, (req, res) =>
    res.json([req.body.imageCover, ...req.body.images]));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const png = await sharp({ create: { width: 5, height: 4, channels: 3, background: "blue" } }).png().toBuffer();
  for (const [path, fields, width, height] of [
    ["/profile", ["photo"], 500, 500],
    ["/tour", ["imageCover", "images", "images"], 2000, 1333],
  ]) {
    const form = new FormData();
    for (const field of fields) form.append(field, new Blob([png], { type: "image/png" }), "fixture.png");
    const response = await fetch("http://127.0.0.1:" + server.address().port + path, { method: "PATCH", body: form });
    assert.equal(response.status, 200);
    const filenames = await response.json();
    assert.equal(new Set(filenames).size, fields.length);
    for (const filename of filenames) {
      const metadata = await sharp(outputs.get(filename)).metadata();
      assert.deepEqual([metadata.format, metadata.width, metadata.height], ["jpeg", width, height]);
    }
  }
});

test("welcome and password reset compose multipart email offline", async t => {
  const recipient = { email: "explorer@example.invalid", name: "A User" };
  const email = new Email(recipient, "https://example.invalid/link");
  email.from = "Natours <sender@example.invalid>";
  const transport = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const messages = [];
  t.mock.method(email, "newTransport", () => ({
    async sendMail(options) { messages.push(await transport.sendMail(options)); },
  }));
  await email.sendWelcome();
  await email.sendPasswordReset();
  assert.equal(messages.length, 2);
  for (const [index, info] of messages.entries()) {
    assert.deepEqual(info.envelope, { from: "sender@example.invalid", to: [recipient.email] });
    const mime = info.message.toString();
    assert.match(mime, index === 0 ? /Subject: Welcome to the Natours Family!/ : /Subject: Your password reset token/);
    assert.match(mime, /multipart\/alternative/i);
    assert.match(mime, /text\/plain/i);
    assert.match(mime, /text\/html/i);
    assert.ok(mime.includes(email.url));
  }
});
