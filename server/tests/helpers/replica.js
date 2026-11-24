const { once } = require("node:events");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const fs = require("node:fs/promises");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const mongoose = require("mongoose");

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

module.exports = replica;
