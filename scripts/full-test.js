const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
for (const name of ["NATOURS_TEST_MONGOD", "NATOURS_TEST_PLAYWRIGHT", "NATOURS_TEST_CHROME"]) {
  if (!process.env[name] || !fs.existsSync(process.env[name])) throw new Error("Set " + name + " to the installed test tool.");
}
for (const args of [["run", "build"], ["test"]]) {
  const result = spawnSync("npm", args, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) process.exit(result.status || 1);
}
