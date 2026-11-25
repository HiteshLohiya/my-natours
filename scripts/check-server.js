const { readdirSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
function check(dir) {
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory() && !["node_modules", "public"].includes(entry.name)) count += check(file);
    if (entry.isFile() && entry.name.endsWith(".js")) {
      execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
      count++;
    }
  }
  return count;
}
console.log(check("server") + " backend JavaScript files passed syntax checks.");
