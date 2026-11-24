const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const path = require("node:path");
const fs = require("node:fs/promises");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const nodemailer = require("nodemailer");
const express = require("express");
const jwt = require("jsonwebtoken");
const replica = require("./helpers/replica");
const Email = require("../utils/email");

test("offline templates escape names and link attributes, keeping a valid HTTP link", async t => {
  const mail = new Email({ name: "A&B<Explorer>", email: "test@example.invalid" }, "https://example.invalid/me?a=1&b=2");
  const stream = nodemailer.createTransport({ streamTransport: true, buffer: true });
  const messages = [];
  t.mock.method(mail, "newTransport", () => ({ async sendMail(options) {
    assert.ok(options.html.includes("A&amp;B&lt;Explorer&gt;"));
    assert.ok(options.html.includes('href="https://example.invalid/me?a=1&amp;b=2"'));
    assert.ok(options.text.toLowerCase().includes("a&b<explorer>"));
    messages.push(await stream.sendMail(options));
  } }));
  await mail.sendWelcome();
  await mail.sendPasswordReset();
  assert.equal(messages.length, 2);
  mail.url = "file:///fixture";
  await assert.rejects(mail.sendWelcome(), /Invalid email link/);
});

test("purchase history, catalog, signup and account flows on a disposable database", { skip: !process.env.NATOURS_TEST_MONGOD }, async t => {
  const { uri, dir } = await replica(t);
  await mongoose.connect(uri, { dbName: "functional", autoIndex: false, autoCreate: false });
  const site = express();
  const server = site.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = "http://127.0.0.1:" + server.address().port;
  Object.assign(process.env, { CLIENT_URL: origin, NODE_ENV: "test", JWT_SECRET: crypto.randomBytes(32).toString("hex"),
    JWT_EXPIRES_IN: "1h", STRIPE_SECRET_KEY: "sk_test_offline" });
  const uploads = path.join(dir, "avatars");
  await fs.mkdir(uploads);
  const write = fs.writeFile.bind(fs);
  t.mock.method(fs, "writeFile", (file, bytes, options) => {
    assert.equal(path.dirname(file), path.resolve(__dirname, "../public/img/users"));
    return write(path.join(uploads, path.basename(file)), bytes, options);
  });
  const app = require("../app");
  const User = require("../models/userModel");
  const Tour = require("../models/tourModel");
  const Review = require("../models/reviewModel");
  const Booking = require("../models/bookingModel");
  const dist = path.resolve(__dirname, "../../client/dist");
  site.use("/img/users", express.static(uploads));
  site.use((req, res, next) => /^\/(api|img)\//.test(req.path) ? app(req, res, next) : next());
  site.use(express.static(dist));
  site.get("*", (req, res) => res.sendFile(path.join(dist, "index.html")));
  for (const model of [Tour, Review, User]) await model.createIndexes();
  const password = "LocalFixture123";
  const other = await User.create({ name: "Other reviewer", email: "other@example.invalid", password, passwordConfirm: password });
  const admin = await User.create({ name: "Administrator", role: "admin", email: "admin@example.invalid", password, passwordConfirm: password });
  const tours = [];
  for (let i = 0; i < 15; i++) tours.push(await Tour.create({ name: 'Forest Explorer ' + i, duration: 3, difficulty: 'easy',
    price: 200 + i, maxGroupSize: 5, summary: 'Local forest walk', imageCover: 'tour-1-cover.jpg', guides: [admin._id],
    startLocation: { type: 'Point', coordinates: [0, 0], description: 'Local forest' }, secretTour: i === 14 }));
  const tour = tours[0];
  const archived = await Tour.create({ ...tour.toObject(), _id: new mongoose.Types.ObjectId(), name: "Archived Explorer", archived: true });
  await new Review({ review: "Other review", rating: 4, tour: tour._id, user: other._id }).save();
  const token = jwt.sign({ id: other.id }, process.env.JWT_SECRET);
  async function get(path) {
    const res = await fetch(origin + '/api/v1' + path, { headers: { Authorization: 'Bearer ' + token } });
    return { code: res.status, body: await res.json() };
  }

  await t.test("pages select visible card and purchase fields and retain historical rows", async () => {
    const cards = await get('/tours/catalog/cards?search=local+forest&sort=price-asc');
    assert.equal(cards.code, 200);
    assert.equal(cards.body.data.tours.length, 12);
    assert.equal(cards.body.data.hasNext, true);
    assert.ok(!('guides' in cards.body.data.tours[0]) && !('description' in cards.body.data.tours[0]));
    const last = await get('/tours/catalog/cards?page=2&sort=price-asc');
    assert.deepEqual(last.body.data.tours.map(r => r.price), [212, 213]);
    assert.equal((await get('/tours/catalog/cards?search=%5B')).body.data.tours.length, 0);
    const rows = Array.from({ length: 11 }, (_, i) => ({ user: other._id, tour: tour._id, price: 20 + i,
      paid: true, createdAt: new Date(Date.UTC(2020,0,i+1)), stripeCheckoutSessionId: 'cs_offline_' + i }));
    await Booking.collection.insertMany([...rows, { user: other._id, tour: archived._id },
      { user: other._id, tour: tours[14]._id },
      { user: admin._id, tour: tour._id, price: 999 }]);
    const first = (await get('/bookings/purchases')).body.data;
    assert.equal(first.purchases.length, 10);
    assert.equal(first.hasNext, true);
    assert.deepEqual(first.purchases.map(r => r.price), rows.slice(1).reverse().map(r => r.price));
    for (const r of first.purchases) {
      assert.deepEqual(Object.keys(r).sort(), ['_id', 'createdAt', 'paid', 'price', 'tour']);
      assert.deepEqual(Object.keys(r.tour).sort(), ['_id','imageCover','name','slug']);
    }
    const second = (await get('/bookings/purchases?page=2')).body.data;
    assert.equal(second.hasNext, false);
    assert.equal(second.purchases[0].price, 20);
    assert.equal(second.purchases.length, 3);
    assert.ok(second.purchases.slice(1).every(b => b.tour === null));
    assert.ok(!('price' in second.purchases[1]));
    assert.equal((await get('/bookings/purchases?page=0')).code, 400);
    assert.equal((await get('/bookings/purchases?user=' + admin.id)).code, 400);
  });

  await t.test("signup returns a usable session while offline welcome delivery is pending and survives rejection", async t => {
    let rejectMail;
    const delivery = new Promise((resolve, reject) => { rejectMail = reject; });
    let logged;
    const failed = new Promise(resolve => { logged = resolve; });
    t.mock.method(console, "error", () => logged());
    t.mock.method(Email.prototype, "sendWelcome", () => delivery);
    const res = await fetch(origin + '/api/v1/users/signup', { method: 'POST', signal: AbortSignal.timeout(5000),
      headers: { 'X-Natours-Request':'1', 'Content-Type':'application/json' },
      body: JSON.stringify({ name: 'Fixture', email:'delayed@example.invalid', password, passwordConfirm:password }) });
    assert.equal(res.status, 201);
    rejectMail(new Error('Fixture transport failed'));
    await failed;
    const me = await fetch(origin + '/api/v1/users/me', { headers: { Cookie: res.headers.get('set-cookie').split(';')[0] } });
    assert.equal(me.status, 200);
    assert.equal(await User.countDocuments({ email: 'delayed@example.invalid' }), 1);
  });

  await t.test("desktop and mobile account, review, history, retry and stale navigation workflows", {
    skip: !process.env.NATOURS_TEST_PLAYWRIGHT || !process.env.NATOURS_TEST_CHROME,
  }, async t => {
    const runBrowser = require("./helpers/browserWorkflows");
    await runBrowser(t, { origin, password, tour, other, admin, tours, archived, Booking, User });
  });
});
