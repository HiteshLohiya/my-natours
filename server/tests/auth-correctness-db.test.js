const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const replica = require("./helpers/replica");

test("password compatibility, single-use reset and same-second sessions on a disposable database", {
  skip: !process.env.NATOURS_TEST_MONGOD && "NATOURS_TEST_MONGOD is unset; a disposable local mongod is required (Atlas is never a fallback).",
}, async t => {
  const { uri } = await replica(t);
  await mongoose.connect(uri, { dbName: "auth_correctness", autoIndex: false, autoCreate: false });
  Object.assign(process.env, { NODE_ENV: "test", JWT_SECRET: crypto.randomBytes(32).toString("hex"),
    JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://localhost:5173" });
  const User = require("../models/userModel");
  await User.createIndexes();
  const Email = require("../utils/email");
  t.mock.method(Email.prototype, "sendWelcome", async () => {});
  t.mock.method(Email.prototype, "sendPasswordReset", async () => {});
  const app = require("../app");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = "http://127.0.0.1:" + server.address().port;
  async function request(path, body, cookie, method = "POST") {
    const res = await fetch(origin + "/api/v1/users" + path, { method,
      headers: { "Content-Type": "application/json", "X-Natours-Request": "1", ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body) });
    return { code: res.status, body: await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0] };
  }
  const long = "é".repeat(36) + "legacy suffix";
  const id = new mongoose.Types.ObjectId();
  await User.collection.insertOne({ _id: id, name: "Legacy account", email: "legacy@example.invalid",
    password: await bcrypt.hash(long, 12), active: true, role: "user" });
  const login = await request("/login", { email: "legacy@example.invalid", password: long });
  assert.equal(login.code, 200);
  assert.equal((await request("/me", undefined, login.cookie, "GET")).code, 200);
  assert.equal((await User.findById(id)).credentialVersion, undefined);

  for (const password of ["é".repeat(37), "x".repeat(73)]) {
    assert.equal((await request("/signup", { name: "Fixture", email: "new@example.invalid", password, passwordConfirm: password })).code, 400);
  }
  const resetUser = await User.findById(id);
  const reset = resetUser.createPasswordResetToken();
  await resetUser.save({ validateBeforeSave: false });
  const tooLong = "🔐".repeat(19);
  const invalid = await request("/resetPassword/" + reset, { password: tooLong, passwordConfirm: tooLong }, undefined, "PATCH");
  assert.equal(invalid.code, 400);
  assert.ok((await User.findById(id).select("+passwordResetToken")).passwordResetToken);
  // Force both valid token reads before either write, then use actual MongoDB saves.
  const original = User.findOne.bind(User);
  let reads = 0, release;
  const ready = new Promise(resolve => { release = resolve; });
  const readBarrier = t.mock.method(User, "findOne", filter => {
    if (!filter?.passwordResetToken) return original(filter);
    return (async () => {
      const doc = await original(filter);
      if (++reads <= 2) { if (reads === 2) release(); await ready; }
      return doc;
    })();
  });
  const newPassword = "🔐".repeat(18);
  const responses = await Promise.all([1, 2].map(() => request("/resetPassword/" + reset,
    { password: newPassword, passwordConfirm: newPassword }, undefined, "PATCH")));
  readBarrier.mock.restore();
  assert.deepEqual(responses.map(r => r.code).sort(), [200, 400]);
  const winner = responses.find(r => r.code === 200);
  assert.equal((await request("/resetPassword/" + reset, { password: "ReuseFixture123", passwordConfirm: "ReuseFixture123" }, undefined, "PATCH")).code, 400);
  assert.equal((await request("/me", undefined, login.cookie, "GET")).code, 401);
  assert.equal((await request("/me", undefined, winner.cookie, "GET")).code, 200);
  assert.equal((await request("/login", { email: "legacy@example.invalid", password: newPassword + "suffix" })).code, 401);
  const row = await User.findById(id).select("+password +passwordResetToken +passwordResetExpires");
  assert.equal(await bcrypt.compare(newPassword, row.password), true);
  assert.equal(row.passwordResetToken, undefined);
  assert.equal(row.passwordResetExpires, undefined);
  const resetVersion = row.credentialVersion;
  const changed = await request("/updateMyPassword", { passwordCurrent: newPassword,
    password: "ChangedFixture123", passwordConfirm: "ChangedFixture123" }, winner.cookie, "PATCH");
  assert.equal(changed.code, 200);
  assert.equal((await request("/me", undefined, changed.cookie, "GET")).code, 200);
  const decoded = jwt.decode(changed.cookie.slice(4));
  const previousSameSecond = jwt.sign({ id, iat: decoded.iat, credentialVersion: resetVersion }, process.env.JWT_SECRET);
  assert.equal((await request("/me", undefined, "jwt=" + previousSameSecond, "GET")).code, 401);
  assert.equal((await request("/me", undefined, winner.cookie, "GET")).code, 401);
  assert.equal((await request("/login", { email: row.email, password: "ChangedFixture123" })).code, 200);
  assert.equal((await request("/login", { email: row.email, password: long })).code, 401);
});
