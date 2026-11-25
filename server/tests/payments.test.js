const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

// This worker never loads config.env, starts the app, or connects to MongoDB.
process.env.CHECKOUT_ENABLED = "true"; // Checkout API calls in this worker are mocked.
process.env.STRIPE_SECRET_KEY = "sk_test_offline";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_offline";
const stripe = require("../utils/stripeClient");
const Tour = require("../models/tourModel");
const User = require("../models/userModel");
const Booking = require("../models/bookingModel");
const { getCheckoutSession, webhookCheckout } = require("../controllers/bookingController");

const userId = new mongoose.Types.ObjectId().toString();
const tourId = new mongoose.Types.ObjectId().toString();
const paidSession = {
  id: "cs_test_fixture", mode: "payment", payment_status: "paid",
  currency: "usd", amount_total: 1299, customer_email: "old@example.invalid",
  client_reference_id: tourId, metadata: { userId, tourId, amountCents: "1299" },
};

function response() {
  return {
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

async function deliver(session = paidSession, options = {}) {
  const payload = JSON.stringify({
    id: options.eventId || "evt_first", type: options.type || "checkout.session.completed",
    data: { object: session },
  });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload, secret: options.wrongSignature ? "another-fixture" : process.env.STRIPE_WEBHOOK_SECRET,
  });
  const res = response();
  await webhookCheckout({ body: Buffer.from(payload), headers: { "stripe-signature": signature } }, res);
  return res.code;
}

function storage(t) {
  const rows = new Map();
  const index = { name: "uniq_booking_checkout_session", key: { stripeCheckoutSessionId: 1 }, sparse: true, unique: true };
  const indexes = t.mock.method(Booking.collection, "indexes", async () => [index]);
  const user = t.mock.method(User, "exists", async filter => filter._id === userId);
  const tour = t.mock.method(Tour, "exists", async filter => filter._id === tourId);
  const lookup = t.mock.method(Booking.collection, "findOne", async filter => {
    const row = rows.get(filter.stripeCheckoutSessionId);
    return row && row.user.equals(filter.user) && row.tour.equals(filter.tour) &&
      row.price === filter.price && row.paid === filter.paid ? { _id: row._id } : null;
  });
  function upsert(filter, update, options) {
    assert.equal(options.hint, index.name);
    assert.equal(options.upsert, true);
    assert.equal(options.writeConcern.w, "majority");
    assert.ok(update.$setOnInsert.createdAt instanceof Date);
    const key = filter.stripeCheckoutSessionId;
    if (rows.has(key)) throw Object.assign(new Error("Duplicate key"), { code: 11000 });
    rows.set(key, { ...filter, _id: new mongoose.Types.ObjectId() });
    return { acknowledged: true, upsertedCount: 1 };
  }
  const write = t.mock.method(Booking.collection, "updateOne", upsert);
  return { rows, lookup, user, tour, indexes, index, write, upsert };
}

test("checkout uses authenticated identity and server quote, fulfillment survives a changed email and price", async t => {
  const db = storage(t);
  const user = { id: userId, email: paidSession.customer_email };
  const tour = { id: tourId, slug: "test-tour", price: 12.99 };
  t.mock.method(Tour, "findById", async () => tour);
  let params;
  t.mock.method(stripe.checkout.sessions, "create", async input => {
    params = input;
    return { id: paidSession.id, url: "https://example.invalid/checkout" };
  });
  const res = response();
  await new Promise((resolve, reject) => {
    res.json = body => { res.body = body; resolve(); };
    getCheckoutSession({
      params: { tourId }, user, body: { userId: "other", price: 1 },
      protocol: "http", get: () => "localhost",
    }, res, reject);
  });
  assert.equal(res.code, 200);
  assert.equal(res.body.session.id, paidSession.id);
  assert.deepEqual(params.metadata, paidSession.metadata);
  assert.equal(params.line_items[0].price_data.unit_amount, 1299);
  user.email = "new@example.invalid";
  tour.price = 99;
  db.user.mock.mockImplementation(async filter => filter._id === user.id ? user : null);
  assert.equal(await deliver({ ...paidSession, metadata: params.metadata }), 200);
  const row = db.rows.get(paidSession.id);
  assert.equal(String(row.user), userId);
  assert.equal(String(row.tour), tourId);
  assert.equal(row.price, 12.99);
  assert.equal(row.paid, true);
});

test("response waits for the database write", async t => {
  const db = storage(t);
  let release, started;
  const waiting = new Promise(resolve => { release = resolve; });
  const insideWrite = new Promise(resolve => { started = resolve; });
  db.write.mock.mockImplementation(async (...args) => {
    started();
    await waiting;
    return db.upsert(...args);
  });
  let completed = false;
  const delivery = deliver().then(status => { completed = true; return status; });
  await insideWrite;
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(completed, false);
  release();
  assert.equal(await delivery, 200);
  assert.equal(db.rows.size, 1);
});

test("failed writes return 503 and later delivery can succeed", async t => {
  const db = storage(t);
  db.write.mock.mockImplementationOnce(async () => { throw new Error("DB unavailable"); });
  assert.equal(await deliver(), 503);
  assert.equal(db.rows.size, 0);
  assert.equal(await deliver(), 200);
  assert.equal(db.rows.size, 1);
});

test("simultaneous deliveries race on the unique key, later replays use the existing booking", async t => {
  const db = storage(t);
  let bothStarted;
  const barrier = new Promise(resolve => { bothStarted = resolve; });
  let attempts = 0;
  db.write.mock.mockImplementation(async (...args) => {
    if (++attempts === 2) bothStarted();
    await barrier;
    return db.upsert(...args);
  });
  assert.deepEqual(await Promise.all([deliver(), deliver(paidSession, { eventId: "evt_second" })]), [200, 200]);
  assert.equal(attempts, 2);
  assert.equal(await deliver(), 200);
  assert.equal(db.rows.size, 1);
  assert.equal(attempts, 2);
});

test("unrelated duplicate-key failure is retryable, never acknowledged as fulfilled", async t => {
  const db = storage(t);
  db.write.mock.mockImplementation(async () => { throw Object.assign(new Error(), { code: 11000 }); });
  assert.equal(await deliver(), 503);
});

test("invalid signatures and unrelated events never reach storage", async t => {
  const db = storage(t);
  assert.equal(await deliver(paidSession, { wrongSignature: true }), 400);
  assert.equal(await deliver({}, { type: "customer.created" }), 200);
  assert.equal(db.indexes.mock.callCount(), 0);
});

test("missing or inconsistent identity, unpaid sessions and invalid money cannot create bookings", async t => {
  const db = storage(t);
  for (const patch of [
    { metadata: null }, { metadata: { tourId } },
    { metadata: { ...paidSession.metadata, userId: "invalid" } },
    { metadata: { ...paidSession.metadata, tourId: "invalid" } },
    { client_reference_id: userId }, { id: "" }, { mode: "subscription" },
    { payment_status: "unpaid" }, { amount_total: 0 }, { amount_total: 1.5 },
    { amount_total: 99 }, { currency: "eur" }, { metadata: { userId, tourId } },
  ]) assert.equal(await deliver({ ...paidSession, ...patch }), 400);
  assert.equal(db.write.mock.callCount(), 0);
});

test("unknown user or tour cannot be fulfilled", async t => {
  const db = storage(t);
  db.user.mock.mockImplementationOnce(async () => null);
  assert.equal(await deliver(), 400);
  db.tour.mock.mockImplementationOnce(async () => null);
  assert.equal(await deliver(), 400);
  assert.equal(db.write.mock.callCount(), 0);
});

test("migration is manual, legacy bookings validate, missing or nonunique index blocks fulfillment", async t => {
  const db = storage(t);
  assert.equal(Booking.schema.options.autoIndex, false);
  assert.equal(new Booking({ user: userId, tour: tourId, price: 10 }).validateSync(), undefined);
  for (const indexes of [[], [{ ...db.index, unique: false }]]) {
    db.indexes.mock.mockImplementation(async () => indexes);
    assert.equal(await deliver(), 503);
  }
  assert.equal(db.write.mock.callCount(), 0);
});

test("checkout cannot open a payment session before the unique index is ready", async t => {
  const db = storage(t);
  db.indexes.mock.mockImplementation(async () => []);
  t.mock.method(Tour, "findById", async () => ({ id: tourId, price: 12.99 }));
  const create = t.mock.method(stripe.checkout.sessions, "create", async () => ({}));
  const err = await new Promise(resolve => {
    getCheckoutSession({ params: { tourId } }, response(), resolve);
  });
  assert.equal(err.statusCode, 503);
  assert.equal(create.mock.callCount(), 0);
});
