// Real Express routes, JWT middleware and Mongoose hooks. Only storage and the
// transaction boundary are mocked. No database connection or application startup.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/userModel");
const Tour = require("../models/tourModel");
const Review = require("../models/reviewModel");
const router = require("../routes/reviewRoutes");
const errorHandler = require("../controllers/errorController");

test("review API", async (t) => {
  process.env.JWT_SECRET = "isolated-review-test";
  const id = () => new mongoose.Types.ObjectId();
  const tour = id(), otherTour = id();
  const people = ["user", "user", "admin", "guide"].map(role =>
    new User({ _id: id(), role })
  );
  const [owner, other, admin, guide] = people;
  const rows = new Map();
  const summaries = new Map();
  // A client session carries identity through Mongoose without opening a socket.
  const client = new mongoose.mongo.MongoClient("mongodb://127.0.0.1:1");
  const session = client.startSession();
  t.after(async () => { await session.endSession(); await client.close(); });
  const stub = (object, method, fn) => t.mock.method(object, method, fn);
  stub(mongoose.connection, "transaction", fn => fn(session));
  stub(User, "findById", key => people.find(user => user.id === String(key)));
  stub(User.collection, "find", () => ({ toArray: async () => [] }));
  stub(Tour.collection, "findOne", async filter =>
    [tour, otherTour].some(key => key.equals(filter._id)) ? { _id: filter._id } : null
  );
  function findRow(filter) {
    const row = rows.get(String(filter._id));
    return row && ["user", "tour"].every(key => !filter[key] || row[key].equals(filter[key])) ? row : null;
  }
  stub(Review.collection, "findOne", async filter => findRow(filter));
  stub(Review.collection, "insertOne", async (doc, options) => {
    assert.equal(options.session, session);
    rows.set(String(doc._id), { ...doc });
    return { insertedId: doc._id };
  });
  stub(Review.collection, "findOneAndUpdate", async (filter, update, options) => {
    assert.equal(options.session, session);
    const row = findRow(filter);
    return row && { ...Object.assign(row, update.$set) };
  });
  stub(Review.collection, "findOneAndDelete", async (filter, options) => {
    assert.equal(options.session, session);
    const row = findRow(filter);
    if (row) rows.delete(String(row._id));
    return row && { ...row };
  });
  stub(Review.collection, "aggregate", (pipeline, options) => {
    assert.equal(options.session, session);
    const key = pipeline[0].$match.tour;
    assert.deepEqual(pipeline[1].$group, { _id: "$tour", count: { $sum: 1 }, average: { $avg: "$rating" } });
    const matching = [...rows.values()].filter(row => row.tour.equals(key));
    const count = matching.length;
    return { toArray: async () => count ? [{ count, average: matching.reduce((sum, row) => sum + row.rating, 0) / count }] : [] };
  });
  stub(Tour.collection, "updateOne", async (filter, update, options) => {
    assert.equal(options.session, session);
    await new Promise(resolve => setImmediate(resolve));
    summaries.set(String(filter._id), update.$set);
    return { matchedCount: 1 };
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use("/reviews", router);
  app.use("/tours/:tourId/reviews", router);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  async function request(method, path, user, body) {
    const headers = { "Content-Type": "application/json" };
    if (user) headers.Authorization = "Bearer " + jwt.sign({ id: user.id }, process.env.JWT_SECRET);
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method, headers, body: JSON.stringify(body),
    });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  }
  const nested = `/tours/${tour}/reviews`;
  const payload = { review: "Great trip", rating: 5 };
  await t.test("authentication and create role are enforced", async () => {
    for (const [method, path] of [["POST", nested], ["PATCH", "/reviews/" + id()], ["DELETE", "/reviews/" + id()]]) {
      assert.equal((await request(method, path, null, method === "DELETE" ? undefined : payload)).status, 401);
    }
    for (const person of [guide, admin]) assert.equal((await request("POST", nested, person, payload)).status, 403);
  });
  await t.test("author, parent, missing and invalid identifiers", async () => {
    for (const [path, body, status] of [
      [nested, { ...payload, user: other.id }, 403],
      [nested, { ...payload, tour: otherTour }, 400],
      ["/reviews", payload, 400],
      ["/reviews", { ...payload, tour: "invalid" }, 400],
      ["/reviews", { ...payload, tour: id() }, 404],
      ["/tours/bad/reviews", payload, 400],
    ]) assert.equal((await request("POST", path, owner, body)).status, status);
    for (const method of ["GET", "PATCH", "DELETE"]) {
      const body = method === "PATCH" ? payload : undefined;
      assert.equal((await request(method, "/reviews/bad", owner, body)).status, 400);
      assert.equal((await request(method, "/reviews/" + id(), owner, body)).status, 404);
    }
    assert.equal(rows.size, 0);
  });
  await t.test("owner and admin mutations preserve identity and awaited rating summaries", async () => {
    const summary = (count, average) => assert.deepEqual(summaries.get(String(tour)), {
      ratingsQuantity: count, ratingsAverage: average,
    });
    const first = await request("POST", nested, owner, payload);
    assert.equal(first.status, 201);
    assert.equal(first.body.data.data.user, owner.id);
    assert.equal(first.body.data.data.tour, String(tour));
    summary(1, 5);
    const second = await request("POST", "/reviews", other, { ...payload, tour, rating: 3 });
    assert.equal(second.status, 201);
    summary(2, 4);
    const detail = "/reviews/" + first.body.data.data._id;
    for (const method of ["PATCH", "DELETE"]) {
      const body = method === "PATCH" ? { rating: 1 } : undefined;
      assert.equal((await request(method, detail, other, body)).status, 404);
      assert.equal((await request(method, "/tours/" + otherTour + detail, admin, body)).status, 404);
    }
    for (const data of [{ user: other.id }, { tour: otherTour }, { createdAt: 0 }, {}, { rating: 7 }]) {
      assert.equal((await request("PATCH", detail, owner, data)).status, 400);
    }
    summary(2, 4);
    const edited = await request("PATCH", detail, owner, { review: "Updated", rating: 4 });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.data.data.review, "Updated");
    summary(2, 3.5);
    assert.equal((await request("PATCH", detail, admin, { rating: 1 })).status, 200);
    summary(2, 2);
    assert.equal((await request("DELETE", detail, admin)).status, 204);
    summary(1, 3);
    assert.equal((await request("DELETE", "/reviews/" + second.body.data.data._id, other)).status, 204);
    summary(0, 4.5);
  });
});
