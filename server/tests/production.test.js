const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const net = require("node:net");
const { once } = require("node:events");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const { randomBytes } = require("node:crypto");
const { validate } = require("../config");
const replica = require("./helpers/replica");

const base = { JWT_SECRET: randomBytes(32).toString("hex"), JWT_EXPIRES_IN: "1h", MONGO_URI: "mongodb://127.0.0.1/test" };
test("validate core configuration without optional services or secret-bearing diagnostics", () => {
  assert.equal(validate(base).port, 3000);
  for (const patch of [{ JWT_SECRET: "" }, { JWT_EXPIRES_IN: "0d" }, { JWT_COOKIE_EXPIRES_IN: "-1" },
    { PORT: "70000" }, { NODE_ENV: "production" }, { CLIENT_URL: "https://example.invalid/path" },
    { MONGO_URI: "invalid" }, { MONGO_URI: "", DATABASE: "mongodb://user:<PASSWORD>@localhost/test" }]) {
    assert.throws(() => validate({ ...base, ...patch }), /^Error: Invalid or missing configuration: [A-Z_ ]+$/i);
  }
});

async function freePort() {
  const probe = net.createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  return port;
}

test("production entry point, deep links, readiness, optional providers and shutdown", { skip: !process.env.NATOURS_TEST_MONGOD }, async t => {
  const { uri, dir, client } = await replica(t);
  const port = await freePort();
  const entry = require.resolve("../server");
  const configFile = path.join(dir, "fixture.env");
  const origin = "http://127.0.0.1:" + port;
  async function launch(uri) {
    await fs.writeFile(configFile, [
      "NODE_ENV=production", "CLIENT_URL=https://example.invalid", "PORT=" + port,
      "JWT_SECRET=" + base.JWT_SECRET, "JWT_EXPIRES_IN=1h", "MONGO_URI=" + uri,
    ].join("\n"), { mode: 0o600 });
    // No access to the developer's config or inherited provider credentials.
    const child = spawn(process.execPath, [entry], { cwd: dir, env: { PATH: process.env.PATH, NATOURS_ENV_FILE: configFile },
      stdio: ["ignore", "pipe", "pipe"] });
    const exited = once(child, "exit");
    t.after(() => { if (child.exitCode === null && !child.signalCode) child.kill("SIGKILL"); });
    return { child, exited };
  }

  const missingIndexes = await launch(uri);
  assert.deepEqual(await missingIndexes.exited, [1, null]);
  await client.db("test").collection("users").createIndex({ email: 1 }, { unique: true });
  await client.db("test").collection("reviews").createIndex({ tour: 1, user: 1 }, { unique: true });
  const { child, exited } = await launch(uri);
  await Promise.race([once(child.stdout, "data"), exited.then(() => { throw new Error("Production entry failed to start"); })]);
  const get = (route, options) => fetch(origin + route, options);
  for (const route of ["/api/v1/health", "/api/v1/ready"]) assert.equal((await get(route)).status, 200);
  for (const route of ["/", "/me", "/forgot-password", "/reset-password/example", "/tour/summit", "/my-bookings"]) {
    const res = await get(route, { headers: { Accept: "text/html" } });
    assert.equal(res.status, 200);
    assert.match(await res.text(), /id="root"/);
    assert.ok(res.headers.has("content-security-policy"));
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  }
  const image = await get("/img/users/default.jpg");
  assert.equal(image.status, 200);
  assert.match(image.headers.get("content-type"), /^image\/jpeg/);
  assert.equal(image.headers.get("x-content-type-options"), "nosniff");
  for (const route of ["/api/v1/no-such-route", "/assets/missing.js", "/img/missing.jpg", "/webhook-checkout"]) {
    const res = await get(route, { headers: { Accept: "text/html" } });
    assert.equal(res.status, 404);
    assert.equal((await res.json()).status, "fail");
  }
  const webhook = await get("/webhook-checkout", { method: "POST" });
  assert.equal(webhook.status, 503);
  const userId = new (require("mongoose").Types.ObjectId)();
  await client.db("test").collection("users").insertOne({ _id: userId, name: "Isolated user", active: true, role: "user" });
  const jwt = require("jsonwebtoken").sign({ id: userId }, base.JWT_SECRET);
  const checkout = await get("/api/v1/bookings/checkout-session/" + userId, {
    method: "POST", headers: { Authorization: "Bearer " + jwt, "X-Natours-Request": "1" } });
  assert.equal(checkout.status, 503);
  child.kill("SIGTERM");
  assert.deepEqual(await exited, [0, null]);
  await assert.rejects(get("/api/v1/ready"));
  // With an unreachable, loopback-only target, the port must never advertise readiness.
  const failure = await launch("mongodb://127.0.0.1:" + await freePort() + "/test");
  await delay(400);
  await assert.rejects(get("/api/v1/health"));
  assert.deepEqual(await failure.exited, [1, null]);
});

test("health remains live while a disconnected or draining API is unready", async t => {
  const app = require("../app");
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = "http://127.0.0.1:" + server.address().port + "/api/v1";
  assert.equal((await fetch(origin + "/ready")).status, 503);
  app.locals.draining = true;
  assert.equal((await fetch(origin + "/health")).status, 200);
  assert.equal((await fetch(origin + "/ready")).status, 503);
});
