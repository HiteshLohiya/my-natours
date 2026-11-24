// Opt-in integration fixture. Only the freshly spawned loopback mongod is used.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs/promises");
const { spawn, execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { setTimeout: delay } = require("node:timers/promises");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const sharp = require("sharp");
const crypto = require("node:crypto");

async function replica(t) {
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "natours-db-test-"));
  const proc = spawn(process.env.NATOURS_TEST_MONGOD, ["--replSet", "bundle4", "--bind_ip", "127.0.0.1",
    "--port", String(port), "--dbpath", dir, "--oplogSize", "64", "--logpath", path.join(dir, "mongo.log")],
    { stdio: "ignore" });
  const stopped = once(proc, "exit");
  const host = "127.0.0.1:" + port;
  const uri = "mongodb://" + host + "/?directConnection=true";
  const client = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 12000 });
  t.after(async () => {
    await mongoose.disconnect();
    await client.close();
    proc.kill("SIGTERM");
    await stopped;
    await fs.rm(dir, { recursive: true, force: true });
  });
  await client.connect();
  const admin = client.db("admin");
  await admin.command({ replSetInitiate: { _id: "bundle4", members: [{ _id: 0, host }] } });
  for (let i = 0; i < 100; i++) {
    if ((await admin.command({ hello: 1 })).isWritablePrimary) return { port, client, uri, dir };
    await delay(100);
  }
  throw new Error("Disposable replica set did not elect a primary.");
}

test("backend correctness on a disposable replica set", { skip: !process.env.NATOURS_TEST_MONGOD }, async t => {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.STRIPE_SECRET_KEY = "sk_test_offline";
  process.env.NODE_ENV = "production";
  const { port, client, uri, dir } = await replica(t);
  const Tour = require("../models/tourModel");
  const User = require("../models/userModel");
  const Review = require("../models/reviewModel");
  const Booking = require("../models/bookingModel");
  const importer = require("../dev-data/data/import-dev-data");
  const cli = (mode, db) => promisify(execFile)(process.execPath,
    [require.resolve("../dev-data/data/import-dev-data"), mode, db, String(port)]);
  const name = "natours_seed_regression";
  const db = client.db(name);

  await t.test("import guard, failed final batch rollback, successful import and replay refusal", async () => {
    const failed = client.db("natours_seed_rollback");
    await failed.createCollection("reviews", { validator: { blockFixture: true } });
    await assert.rejects(cli("--import", failed.databaseName), e => e.code === 1);
    for (const c of ["tours", "users", "reviews"]) assert.equal(await failed.collection(c).countDocuments(), 0);
    await assert.rejects(cli("--delete", name), e => e.code === 1);
    await assert.rejects(cli("--import", "production"), e => e.code === 1);
    await cli("--import", name);
    await assert.rejects(cli("--import", name), e => e.code === 1);
    const fixture = importer.readFixtures();
    const user = await db.collection("users").findOne({ _id: new mongoose.Types.ObjectId(fixture.users[0]._id) });
    assert.ok(user.password === fixture.users[0].password);
    assert.ok(!Object.hasOwn(user, "passwordConfirm"));
    assert.equal(await db.collection("reviews").countDocuments(), 60);
    assert.equal(await db.collection("users").countDocuments(), 20);
    const rows = await db.collection("tours").find().toArray();
    assert.equal(rows.length, 9);
    assert.equal(rows.reduce((n, r) => n + r.ratingsQuantity, 0), 60);
    assert.equal(rows.flatMap(r => r.startDates).filter(d => d.getUTCFullYear() === 2027).length, 27);
  });
  await mongoose.connect(uri, { dbName: name, autoIndex: false, autoCreate: false });
  const admin = await User.findOne({ role: "admin" });
  const guide = await User.findOne({ role: "lead-guide" });
  const user = await User.findOne({ role: "user" });
  // Exercise actual file I/O, but keep generated images in the disposable directory.
  const images = path.join(dir, "test-images");
  await fs.mkdir(images);
  const publicImages = path.resolve(__dirname, "../public/img/tours");
  for (const method of ["writeFile", "unlink"]) {
    const real = fs[method].bind(fs);
    t.mock.method(fs, method, (file, ...args) => real(
      path.dirname(file) === publicImages ? path.join(images, path.basename(file)) : file, ...args
    ));
  }
  const app = require("../app");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  async function request(method, route, actor, data) {
    const headers = { "X-Natours-Request": "1" };
    if (actor) headers.Authorization = "Bearer " + jwt.sign({ id: actor.id }, process.env.JWT_SECRET);
    const multipart = data instanceof FormData;
    if (!multipart) headers["Content-Type"] = "application/json";
    const res = await fetch("http://127.0.0.1:" + server.address().port + "/api/v1" + route, {
      method, headers, body: multipart ? data : JSON.stringify(data),
    });
    return { code: res.status, body: res.status === 204 ? null : await res.json() };
  }
  const input = { name: "Fixture Summit Tour", price: 100, priceDiscount: 80, duration: 5,
    maxGroupSize: 10, difficulty: "easy", summary: "Isolated fixture", imageCover: "cover.jpg",
    images: ["gallery.jpg"], startLocation: { type: "Point", coordinates: [15, 20] },
    startDates: ["2035-01-01T00:00:00Z", "2035-12-31T23:59:59.999Z", "2036-01-01T00:00:00Z"] };
  const created = await request("POST", "/tours", admin, input);
  assert.equal(created.code, 201);
  const id = created.body.data.data._id;
  const route = "/tours/" + id;
  const missing = new mongoose.Types.ObjectId();

  await t.test("an unmigrated slug index gates creates and renames but allows legacy price edits", async () => {
    const isolated = mongoose.connection.useDb("natours_seed_unmigrated");
    const Legacy = isolated.model("Tour", Tour.schema);
    await Legacy.collection.createIndex({ slug: 1 });
    await assert.rejects(Legacy.create(input), e => e.statusCode === 503);
    const row = { ...input, slug: "fixture-summit-tour" };
    const { insertedId } = await Legacy.collection.insertOne(row);
    // Avoid population against unrelated models in this deliberately minimal database.
    const old = Legacy.hydrate(await Legacy.collection.findOne({ _id: insertedId }));
    old.price = 101;
    await old.save();
    old.name = "Legacy Renamed Tour";
    await assert.rejects(old.save(), e => e.statusCode === 503);
    await isolated.db.command({ collMod: "tours", index: { name: "slug_1", prepareUnique: true } });
    const conversion = { collMod: "tours", index: { name: "slug_1", unique: true } };
    await isolated.db.command({ ...conversion, dryRun: true });
    await isolated.db.command(conversion);
    await old.save();
    assert.equal(old.slug, "legacy-renamed-tour");
  });

  await t.test("JSON, partial uploads, collision and old slug lookup, discounts and concurrent writes", async () => {
    const edit = data => request("PATCH", route, admin, data);
    const renamed = await edit({ name: "Renamed Summit Tour" });
    assert.equal(renamed.code, 200);
    assert.equal(renamed.body.data.data.imageCover, "cover.jpg");
    assert.deepEqual(renamed.body.data.data.images, ["gallery.jpg"]);
    assert.equal((await request("GET", "/tours/fixture-summit-tour")).code, 404);
    assert.equal((await request("GET", "/tours/renamed-summit-tour")).code, 200);
    assert.equal((await request("POST", "/tours", admin, { ...input, name: "Renamed Summit Tour!" })).code, 409);
    assert.equal((await edit({ price: 70 })).code, 400);
    assert.equal((await edit({ priceDiscount: 105 })).code, 400);
    assert.equal((await edit({ price: 120, priceDiscount: 90 })).code, 200);
    assert.equal((await edit({ images: [] })).code, 400);
    assert.equal((await edit({ guides: [String(missing)] })).code, 400);
    assert.equal((await request("PATCH", "/tours/" + missing, admin, { price: 10 })).code, 404);
    const a = await Tour.findById(id), b = await Tour.findById(id);
    a.price = 100;
    b.priceDiscount = 110;
    await a.save();
    await assert.rejects(b.save(), { name: "VersionError" });
    assert.equal((await Tour.findById(id)).priceDiscount, 90);

    const png = await sharp({ create: { width: 3, height: 3, channels: 3, background: "red" } }).png().toBuffer();
    const refused = new FormData();
    refused.append("price", "-1");
    refused.append("imageCover", new Blob([png], { type: "image/png" }), "sample.png");
    assert.equal((await edit(refused)).code, 400);
    assert.deepEqual(await fs.readdir(images), []);
    let cover;
    for (const field of ["imageCover", "images"]) {
      const form = new FormData();
      form.append(field, new Blob([png], { type: "image/png" }), "sample.png");
      const edited = await edit(form);
      assert.equal(edited.code, 200);
      const tour = edited.body.data.data;
      const file = field === "images" ? tour.images[0] : tour.imageCover;
      assert.match(file, /^tour-[0-9a-f-]{36}\.jpeg$/);
      assert.equal((await sharp(path.join(images, file)).metadata()).format, "jpeg");
      if (field === "imageCover") { cover = file; assert.deepEqual(tour.images, ["gallery.jpg"]); }
      else assert.equal(tour.imageCover, cover);
    }
  });

  await t.test("concurrent review writes and a failed rating update preserve the committed summary", async t => {
    const other = await User.findOne({ role: "user", _id: { $ne: user._id } });
    const reviewRoute = route + "/reviews";
    const [low, high] = await Promise.all([
      request("POST", reviewRoute, user, { rating: 2, review: "Good" }),
      request("POST", reviewRoute, other, { rating: 4, review: "Very good" }),
    ]);
    assert.equal(low.code, 201);
    assert.equal(high.code, 201);
    const summary = async () => {
      const tour = await Tour.findById(id);
      return [tour.ratingsQuantity, tour.ratingsAverage];
    };
    assert.deepEqual(await summary(), [2, 3]);
    const lowRoute = "/reviews/" + low.body.data.data._id;
    const fail = t.mock.method(Tour, "updateOne", async () => { throw new Error("Injected summary write failure."); });
    assert.equal((await request("PATCH", lowRoute, user, { rating: 5 })).code, 500);
    fail.mock.restore();
    assert.equal((await request("GET", lowRoute, user)).body.data.data.rating, 2);
    assert.deepEqual(await summary(), [2, 3]);
    assert.equal((await request("DELETE", lowRoute, user)).code, 204);
    assert.equal((await request("DELETE", "/reviews/" + high.body.data.data._id, admin)).code, 204);
    assert.deepEqual(await summary(), [0, 4.5]);
  });

  await t.test("strict list parameters, UTC boundaries and secret visibility for each read path", async () => {
    for (const qs of ["price[gte]=bad", "limit=0", "page=10001", "limit=101", "sort=name&sort=price",
      "fields=+password", "fields=name,-price", "price[unknown]=1", "price=10&price[gt]=9", "sort[0]=name",
      "secretTour=true", "difficulty=hard", "unknown=x"]) {
      assert.equal((await request("GET", "/tours?" + qs)).code, 400, qs);
    }
    const filtered = await request("GET", "/tours?price[gte]=99&price[lte]=101&sort=-price&fields=name,price&limit=2");
    assert.equal(filtered.code, 200);
    assert.ok(filtered.body.data.data.some(t => t._id === id && t.summary === undefined));
    assert.equal((await request("GET", "/tours/top-5-cheap")).body.results, 5);
    assert.equal((await request("GET", "/tours/top-5-cheap?limit=bad")).code, 400);
    const months = async actor => (await request("GET", "/tours/monthly-plan/2035", actor)).body.data.plan;
    assert.deepEqual((await months(guide)).map(m => [m.month, m.totalToursStart]).sort((a,b) => a[0]-b[0]), [[1, 1], [12, 1]]);
    const nextYear = await request("GET", "/tours/monthly-plan/2036", guide);
    assert.deepEqual(nextYear.body.data.plan.map(m => [m.month, m.totalToursStart]), [[1, 1]]);
    assert.equal((await request("GET", "/tours/monthly-plan/bad", admin)).code, 400);
    const review = await request("POST", route + "/reviews", user, { review: "Fixture review", rating: 5 });
    assert.equal(review.code, 201);
    assert.equal((await request("PATCH", route, admin, { secretTour: true })).code, 200);
    assert.equal((await request("GET", route)).code, 404);
    assert.ok(!(await request("GET", "/tours")).body.data.data.some(t => t._id === id));
    assert.ok(!(await request("GET", "/tours/distances/20,15/unit/km")).body.data.data.some(t => t._id === id));
    assert.equal((await request("GET", "/tours/tours-within/1/centre/20,15/unit/km")).body.results, 0);
    const stats = (await request("GET", "/tours/tour-stats")).body.data.stats;
    const expected = await Tour.collection.countDocuments({ archived: { $ne: true }, secretTour: { $ne: true }, ratingsAverage: { $gte: 4.5 } });
    assert.equal(stats.reduce((n, row) => n + row.numTours, 0), expected);
    assert.equal((await months(guide)).length, 0);
    assert.equal((await months(admin)).length, 2);
    assert.equal((await request("PATCH", route, guide, { price: 300 })).code, 404);
    assert.equal((await request("GET", route + "/reviews", user)).code, 404);
    assert.equal((await request("GET", "/reviews/" + review.body.data.data._id, user)).code, 404);
    assert.equal((await request("GET", "/reviews?tour=" + id, user)).body.results, 0);
    assert.equal((await request("GET", "/reviews?tour=" + id, admin)).body.results, 1);
    assert.equal((await request("PATCH", route, admin, { secretTour: false })).code, 200);
  });

  await t.test("manual booking validation, PATCH status, payment history and soft parents", async () => {
    const booking = { user: user.id, tour: id, price: 20 };
    for (const body of [{ ...booking, price: null }, { ...booking, price: -1 }, { ...booking, price: "NaN" }]) {
      assert.equal((await request("POST", "/bookings", admin, body)).code, 400);
    }
    assert.equal((await request("POST", "/bookings", admin, { ...booking, user: missing })).code, 404);
    const made = await request("POST", "/bookings", admin, booking);
    assert.equal(made.code, 201);
    const path = "/bookings/" + made.body.data.data._id;
    assert.equal((await request("PATCH", path, admin, { price: 15 })).code, 200);
    assert.equal((await request("PATCH", "/bookings/" + missing, admin, { price: 1 })).code, 404);
    assert.equal(await Booking.countDocuments(), 1);
    assert.equal((await request("DELETE", path, admin)).code, 409);
    const paid = await Booking.create({ ...booking, stripeCheckoutSessionId: "cs_local_fixture" });
    assert.equal((await request("PATCH", "/bookings/" + paid.id, admin, { paid: false })).code, 404);
    assert.equal((await request("DELETE", "/bookings/" + paid.id, admin)).code, 409);
    assert.equal((await request("DELETE", route, admin)).code, 204);
    assert.equal((await request("DELETE", route, admin)).code, 404);
    assert.equal((await request("DELETE", "/users/" + user.id, admin)).code, 204);
    assert.equal((await request("DELETE", "/users/" + missing, admin)).code, 404);
    assert.equal((await request("GET", "/users/me", user)).code, 401);
    assert.ok(await User.exists({ _id: user.id }, { historical: true }));
    assert.ok(await Tour.exists({ _id: id }, { historical: true }));
    assert.equal((await Booking.collection.findOne({ _id: paid._id })).tour.toString(), id);
    assert.ok(await Review.exists({ tour: id }));
  });
});
