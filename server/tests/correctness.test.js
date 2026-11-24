const { test } = require("node:test");
const assert = require("node:assert/strict");
const { setTimeout: delay } = require("node:timers/promises");
const mongoose = require("mongoose");
const Tour = require("../models/tourModel");
const Review = require("../models/reviewModel");
const Booking = require("../models/bookingModel");
const importer = require("../dev-data/data/import-dev-data");
const errorHandler = require("../controllers/errorController");
const AppError = require("../utils/appError");

test("creation defaults advance per document and validate price precision, duration and capacity", async () => {
  const models = [Tour, Review, Booking];
  const first = models.map(Model => new Model().createdAt);
  await delay(10);
  models.forEach((Model, i) => assert.ok(new Model().createdAt > first[i]));
  const id = new mongoose.Types.ObjectId();
  for (const price of [undefined, null, true, [], -1, 0.001, Infinity, Number.MAX_VALUE]) {
    assert.ok(new Booking({ user: id, tour: id, price }).validateSync().errors.price);
  }
  for (const price of [0, 0.29, 12.99]) assert.equal(new Booking({ user: id, tour: id, price }).validateSync(), undefined);
  for (const invalid of [{ maxGroupSize: 0 }, { duration: 2.5 }, { price: -1 }, { priceDiscount: 20000 }]) {
    await assert.rejects(new Tour({ ...importer.readFixtures().tours[0], ...invalid }).validate(), { name: "ValidationError" });
  }
});

test("production errors preserve classification and withhold submitted values and stacks", t => {
  const original = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  t.after(() => { if (original === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original; });
  const unsafe = "private-fixture-detail";
  const expired = new Error(unsafe);
  Object.defineProperty(expired, "name", { value: "TokenExpiredError" });
  const cases = [
    [expired, 401], [new mongoose.Error.CastError("ObjectId", unsafe, "_id"), 400],
    [new mongoose.Error.ValidationError(), 400], [Object.assign(new Error(unsafe), { code: 11000 }), 409],
    [Object.assign(new Error(unsafe), { type: "entity.parse.failed" }), 400],
    [Object.assign(new Error(unsafe), { type: "entity.too.large" }), 413],
    [new Error(unsafe), 500], [new AppError("Not found.", 404), 404],
  ];
  for (const [err, expected] of cases) {
    const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; } };
    errorHandler(err, {}, res, assert.fail);
    assert.equal(res.code, expected);
    assert.deepEqual(Object.keys(res.body).sort(), ["message", "status"]);
    assert.ok(!JSON.stringify(res.body).includes(unsafe));
  }
  const err = new Error();
  errorHandler(err, {}, { headersSent: true }, forwarded => assert.equal(forwarded, err));
});

test("seed validation rejects malformed hashes, identifiers, references, collisions and dates before connecting", async () => {
  for (const args of [[], ["--delete"], ["--import", "production"], ["--import", "natours_seed_x", "27017/?x"]]) {
    assert.throws(() => importer.target(args));
  }
  for (const corrupt of [
    f => { f.users[0].password = "not-a-hash"; }, f => { f.tours[0]._id = null; },
    f => { f.reviews[0].user = String(new mongoose.Types.ObjectId()); },
    f => { f.tours[0].guides.push(String(new mongoose.Types.ObjectId())); },
    f => { f.tours[0].startDates = ["invalid"]; }, f => { f.tours[0].name = f.tours[1].name; },
    f => { f.users.push(f.users[0]); },
  ]) {
    const fixture = importer.readFixtures();
    corrupt(fixture);
    await assert.rejects(importer.prepare(fixture));
  }
  const simple = require("../dev-data/data/tours-simple.json");
  for (const tour of importer.readFixtures().tours) {
    const demo = simple.find(t => t.name === tour.name);
    assert.deepEqual(tour.startDates.map(d => d.slice(0, 10)), demo.startDates.map(d => d.slice(0, 10)));
    assert.ok(tour.startDates.every(d => d.startsWith("2027-")));
  }
  assert.equal(mongoose.connection.readyState, 0);
});

test("failed reset delivery cleans up its own token after the single response", async t => {
  const User = require("../models/userModel");
  const Email = require("../utils/email");
  const { forgotPassword } = require("../controllers/authController");
  const user = new User({ name: "Fixture", email: "fixture@example.invalid" });
  t.mock.method(User, "findOne", async () => user);
  t.mock.method(user, "save", async () => {});
  t.mock.method(Email.prototype, "sendPasswordReset", async () => { throw new Error("Offline fixture"); });
  let finish;
  const handled = new Promise(resolve => { finish = resolve; });
  t.mock.method(console, "error", () => finish());
  const cleanup = t.mock.method(User, "updateOne", async () => {});
  const res = { status(code) { assert.equal(code, 200); return this; }, json: t.mock.fn() };
  forgotPassword({ body: { email: user.email } }, res);
  await handled;
  assert.equal(res.json.mock.callCount(), 1);
  assert.equal(cleanup.mock.callCount(), 1);
  const [filter, update] = cleanup.mock.calls[0].arguments;
  assert.ok(filter._id.equals(user._id) && filter.passwordResetToken === user.passwordResetToken);
  assert.deepEqual(update.$unset, { passwordResetToken: 1, passwordResetExpires: 1 });
});
