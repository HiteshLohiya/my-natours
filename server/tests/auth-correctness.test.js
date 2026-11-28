const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/userModel");
const auth = require("../controllers/authController");

const invoke = (handler, req) => new Promise((resolve, reject) => {
  const res = { locals: {}, cookie(name, value) { this.token = value; }, status(code) { this.code = code; return this; },
    json(body) { resolve({ code: this.code, body, token: this.token }); } };
  handler(req, res, err => err ? reject(err) : resolve(req.user));
});
const fixture = password => new User({ name: "Fixture", email: "fixture@example.invalid", password, passwordConfirm: password });

test("password writes enforce byte boundaries, while existing long passwords remain usable for login", async t => {
  for (const password of ["a".repeat(72), "é".repeat(36), "🔐".repeat(18)]) await fixture(password).validate();
  for (const password of ["a".repeat(73), "é".repeat(36) + "a", "🔐".repeat(19)]) {
    await assert.rejects(fixture(password).validate(), e => e.errors.password.message.includes("72 UTF-8 bytes"));
  }
  const oldPassword = "x".repeat(72) + "legacy suffix";
  const hash = await bcrypt.hash(oldPassword, 12);
  const legacy = User.hydrate({ _id: new mongoose.Types.ObjectId(), name: "Legacy", email: "legacy@example.invalid", password: hash });
  assert.equal(await legacy.correctPassword(oldPassword, hash), true);
  assert.equal(legacy.credentialVersion, undefined);
  assert.equal(legacy.changedPasswordAfter(Math.floor(Date.now() / 1000)), false);
  t.mock.method(User, "findOne", () => ({ select: async () => legacy }));
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.JWT_EXPIRES_IN = "1h";
  const login = await invoke(auth.login, { body: { email: legacy.email, password: oldPassword } });
  assert.equal(login.code, 200);
  assert.equal(jwt.verify(login.token, process.env.JWT_SECRET).id, legacy.id);
  t.mock.method(User, "findById", async () => legacy);
  assert.equal((await invoke(auth.protect, { headers: { authorization: "Bearer " + login.token } })).id, legacy.id);
  const boundary = "é".repeat(36);
  const compliant = fixture(boundary);
  compliant.credentialVersion = crypto.randomUUID();
  const compliantHash = await bcrypt.hash(boundary, 12);
  assert.equal(await compliant.correctPassword(boundary, compliantHash), true);
  assert.equal(await compliant.correctPassword(boundary + "suffix", compliantHash), false);
});

test("conditional reset saves hash passwords, consume once under concurrent reads and keep only the new session valid", async t => {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.JWT_EXPIRES_IN = "1h";
  const id = new mongoose.Types.ObjectId();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  let stored = { _id: id, name: "Fixture", email: "fixture@example.invalid", __v: 0,
    password: await bcrypt.hash("OriginalFixture123", 12), passwordResetToken: tokenHash,
    passwordResetExpires: new Date(Date.now() + 60000) };
  const oldToken = jwt.sign({ id }, process.env.JWT_SECRET);
  let reads = 0, release;
  const bothRead = new Promise(resolve => { release = resolve; });
  t.mock.method(User, "findOne", async filter => {
    const row = stored.passwordResetToken === filter.passwordResetToken ? User.hydrate({ ...stored }) : null;
    if (row && ++reads <= 2) { if (reads === 2) release(); await bothRead; }
    return row;
  });
  let writes = 0;
  t.mock.method(User.collection, "updateOne", async (filter, update) => {
    assert.equal(filter.passwordResetToken, tokenHash);
    assert.ok(filter.passwordResetExpires.$gt instanceof Date);
    assert.match(update.$set.password, /^\$2[aby]\$12\$/);
    if (stored.passwordResetToken !== filter.passwordResetToken || stored.passwordResetExpires <= filter.passwordResetExpires.$gt) {
      return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
    }
    writes++;
    Object.assign(stored, update.$set);
    for (const key of Object.keys(update.$unset || {})) delete stored[key];
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
  });
  const req = password => ({ params: { token }, body: { password, passwordConfirm: password } });
  const results = await Promise.allSettled([
    invoke(auth.resetPassword, req("FirstFixture123")), invoke(auth.resetPassword, req("SecondFixture123")),
  ]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(results.find(r => r.status === "rejected").reason.statusCode, 400);
  assert.equal(writes, 1);
  await assert.rejects(invoke(auth.resetPassword, req("ThirdFixture123")), e => e.statusCode === 400);
  const winner = results.find(r => r.status === "fulfilled").value;
  const decoded = jwt.verify(winner.token, process.env.JWT_SECRET);
  assert.equal(decoded.credentialVersion, stored.credentialVersion);
  assert.ok(!("credentialVersion" in winner.body.data.user));
  t.mock.method(User, "findById", async () => User.hydrate(stored));
  await assert.rejects(invoke(auth.protect, { headers: { authorization: "Bearer " + oldToken } }), e => e.statusCode === 401);
  const sameSecondLegacy = jwt.sign({ id, iat: decoded.iat }, process.env.JWT_SECRET);
  await assert.rejects(invoke(auth.protect, { headers: { authorization: "Bearer " + sameSecondLegacy } }), e => e.statusCode === 401);
  assert.equal((await invoke(auth.protect, { headers: { authorization: "Bearer " + winner.token } })).id, String(id));
  assert.equal(await bcrypt.compare("FirstFixture123", stored.password) || await bcrypt.compare("SecondFixture123", stored.password), true);
});

test("same-second password changes invalidate previous versions and legacy JWTs but not the new JWT", async t => {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.JWT_EXPIRES_IN = "1h";
  const id = new mongoose.Types.ObjectId();
  let stored = { _id: id, name: "Fixture", email: "fixture@example.invalid", __v: 0,
    password: await bcrypt.hash("OriginalFixture123", 12), credentialVersion: crypto.randomUUID() };
  const iat = Math.floor(Date.now() / 1000);
  const prior = jwt.sign({ id, iat, credentialVersion: stored.credentialVersion }, process.env.JWT_SECRET);
  const legacy = jwt.sign({ id, iat }, process.env.JWT_SECRET);
  t.mock.method(User, "findById", () => {
    const doc = User.hydrate({ ...stored });
    doc.select = async () => doc;
    return doc;
  });
  t.mock.method(User.collection, "updateOne", async (filter, update) => {
    stored = { ...stored, ...update.$set };
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
  });
  const changed = await invoke(auth.updatePassword, { user: { id }, body: {
    passwordCurrent: "OriginalFixture123", password: "ChangedFixture123", passwordConfirm: "ChangedFixture123",
  } });
  const current = jwt.verify(changed.token, process.env.JWT_SECRET);
  // Equal issue seconds must not affect version-based invalidation.
  const sameSecondPrior = jwt.sign({ id, iat: current.iat, credentialVersion: jwt.decode(prior).credentialVersion }, process.env.JWT_SECRET);
  for (const token of [prior, legacy, sameSecondPrior]) {
    await assert.rejects(invoke(auth.protect, { headers: { authorization: "Bearer " + token } }), e => e.statusCode === 401);
  }
  assert.equal((await invoke(auth.protect, { headers: { authorization: "Bearer " + changed.token } })).id, String(id));
  assert.equal(await bcrypt.compare("ChangedFixture123", stored.password), true);
});
