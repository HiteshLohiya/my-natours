const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const sharp = require("sharp");
const mongoose = require("mongoose");
mongoose.set("bufferCommands", false);
process.env.NODE_ENV = "production";
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.JWT_EXPIRES_IN = "1h";
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_offline";
process.env.CLIENT_URL = "https://natours.example";
const app = require("../app");
const User = require("../models/userModel");
const Email = require("../utils/email");
const stripe = require("../utils/stripeClient");
const { jpeg } = require("../utils/imageUpload");

test("security routes with isolated users and offline services", async t => {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = "http://127.0.0.1:" + server.address().port;
  const user = new User({ name: "Explorer", email: "explorer@example.invalid",
    passwordResetToken: "synthetic", passwordResetExpires: new Date() });
  const admin = new User({ name: "Administrator", role: "admin" });
  const token = u => jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: "1h" });
  t.mock.method(User, "findById", async id => id === admin.id ? admin : user);
  const update = t.mock.method(User, "findByIdAndUpdate", async () => user);

  function request(path, { method = "GET", actor, headers = {}, body, form } = {}) {
    return fetch(url + path, { method, headers: {
      "X-Natours-Request": "1", Origin: process.env.CLIENT_URL,
      ...(actor ? { Cookie: "jwt=" + token(actor) } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}), ...headers,
    }, body: form || JSON.stringify(body) });
  }

  await t.test("login and restoration issue an HttpOnly cookie and whitelist private profile fields", async t => {
    t.mock.method(User, "findOne", () => ({ select: async () => user }));
    t.mock.method(user, "correctPassword", async () => true);
    const login = await request("/api/v1/users/login", { method: "POST", body: { email: user.email, password: "fixture" } });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie");
    for (const attribute of ["HttpOnly", "SameSite=Lax", "Secure", "Path=/"]) assert.ok(cookie.includes(attribute));
    const body = await login.json();
    assert.equal(body.token, undefined);
    assert.deepEqual(Object.keys(body.data.user).sort(), ["_id", "email", "name", "photo", "role"]);
    const me = await request("/api/v1/users/me", { headers: { Cookie: cookie.split(";")[0] } });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).data.data.email, user.email);
    for (const value of ["invalid", jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: -1 })]) {
      assert.equal((await request("/api/v1/users/me", { headers: { Cookie: "jwt=" + value } })).status, 401);
    }
    assert.deepEqual(Object.keys(user.toJSON()).sort(), ["_id", "name", "photo", "role"]);
    assert.equal(User.schema.path("passwordResetToken").options.select, false);
    assert.equal(User.schema.path("passwordResetExpires").options.select, false);
  });

  await t.test("cross-site and simple mutations denied; logout expires matching cookie", async () => {
    for (const headers of [{ Origin: "https://elsewhere.example" }, { "X-Natours-Request": "" }]) {
      const rejected = await request("/api/v1/users/logout", { method: "POST", actor: user, headers });
      assert.equal(rejected.status, 403);
      assert.equal(rejected.headers.has("set-cookie"), false);
    }
    const ok = await request("/api/v1/users/logout", { method: "POST", actor: user });
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get("set-cookie"), /jwt=; Path=\/; Expires=Thu, 01 Jan 1970/);
    assert.equal((await request("/api/v1/users/logout", { actor: user })).headers.has("set-cookie"), false);
    assert.equal((await request("/api/v1/bookings/checkout-session/" + user.id, { method: "POST" })).status, 401);
    const payload = JSON.stringify({ type: "customer.created", data: { object: {} } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET });
    for (const [sig, expected] of [[signature, 200], ["invalid", 400]]) {
      const res = await fetch(url + "/webhook-checkout", { method: "POST", body: payload,
        headers: { "Content-Type": "application/json", "stripe-signature": sig } });
      assert.equal(res.status, expected);
    }
  });

  await t.test("only administrators may update approved fields; credentials never reach query update", async () => {
    const path = "/api/v1/users/" + user.id;
    for (const key of ["password", "passwordConfirm", "passwordResetToken"]) {
      assert.equal((await request(path, { method: "PATCH", actor: admin, body: { [key]: "fixture" } })).status, 400);
    }
    assert.equal((await request(path, { method: "PATCH", actor: user, body: { role: "guide" } })).status, 403);
    assert.equal(update.mock.callCount(), 0);
    assert.equal((await request(path, { method: "PATCH", actor: admin, body: { role: "guide" } })).status, 200);
    assert.deepEqual(update.mock.calls[0].arguments[1], { $set: { role: "guide" } });
  });

  await t.test("actual image decode and multipart limits", async () => {
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "blue" } }).png().toBuffer();
    assert.equal((await sharp(await jpeg(png, 10, 10)).metadata()).format, "jpeg");
    await assert.rejects(jpeg(png.subarray(0, 15), 10, 10), err => err.statusCode === 400);
    for (const [data, count, expected] of [[Buffer.from("not an image"), 1, 415],
      [Buffer.alloc(3 * 1024 * 1024 + 1), 1, 413], [png, 2, 400]]) {
      const form = new FormData();
      for (let i = 0; i < count; i++) form.append("photo", new Blob([data], { type: "image/jpeg" }), "photo.jpg");
      const res = await request("/api/v1/users/updateMe", { method: "PATCH", actor: user, form });
      assert.equal(res.status, expected);
    }
  });

  await t.test("reset responses match and endpoints enforce their rate limits", async t => {
    t.mock.method(User, "findOne", async ({ email }) => email === user.email ? user : null);
    t.mock.method(user, "save", async () => user);
    t.mock.method(Email.prototype, "sendPasswordReset", async () => {});
    const post = (route, body) => request("/api/v1/users/" + route, { method: "POST", body });
    const known = await post("forgotPassword", { email: user.email });
    const unknown = await post("forgotPassword", { email: "unknown@example.invalid" });
    assert.equal(known.status, unknown.status);
    assert.deepEqual(await known.json(), await unknown.json());
    for (let i = 0; i < 3; i++) await post("forgotPassword", {});
    assert.equal((await post("forgotPassword", {})).status, 429);
    for (let i = 0; i < 10; i++) assert.equal((await post("login", {})).status, 400);
    assert.equal((await post("login", {})).status, 429);
    t.mock.method(User, "create", async () => user);
    t.mock.method(Email.prototype, "sendWelcome", async () => {});
    for (let i = 0; i < 5; i++) assert.equal((await post("signup", {})).status, 201);
    assert.equal((await post("signup", {})).status, 429);
  });
});
