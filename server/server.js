const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const config = require("./config");

let app;
let server;
let stopping = false;

async function shutdown(code) {
  if (code) process.exitCode = 1;
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(1), 10000);
  deadline.unref();
  try {
    if (server?.listening) {
      app.locals.draining = true;
      await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    }
    await mongoose.disconnect();
  } catch {
    process.exitCode = 1;
  }
}
for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => shutdown(0));
for (const event of ["uncaughtException", "unhandledRejection"]) process.on(event, () => {
  console.error("Unexpected application failure. Shutting down.");
  shutdown(1);
});

async function start() {
  const { database, port, mode } = config.load();
  if (mode === "production" && !fs.existsSync(path.join(__dirname, "../client/dist/index.html"))) {
    throw new Error("Missing production frontend. Run npm run build.");
  }
  app = require("./app");
  await mongoose.connect(database, { serverSelectionTimeoutMS: 5000, autoIndex: false, autoCreate: false });
  // These constraints protect account and review writes. Startup only inspects them.
  for (const [collection, key] of [["users", { email: 1 }], ["reviews", { tour: 1, user: 1 }]]) {
    const indexes = await mongoose.connection.db.collection(collection).listIndexes().toArray()
      .catch(err => { if (err.code === 26) return []; throw err; });
    if (!indexes.some(i => i.unique && !i.sparse && !i.partialFilterExpression && JSON.stringify(i.key) === JSON.stringify(key))) {
      throw new Error("Required unique index missing on " + collection + ". See the deployment guide.");
    }
  }
  if (stopping) return mongoose.disconnect();
  server = app.listen(port, () => console.log("Natours listening on port " + port));
  server.on("error", () => { console.error("HTTP listener failed."); shutdown(1); });
}

start().catch(err => {
  const safe = /^(Invalid or missing configuration:|Missing production frontend\.|Required unique index missing on )/.test(err.message);
  console.error(safe ? err.message : "Application startup failed. Check database connectivity and deployment configuration.");
  shutdown(1);
});
