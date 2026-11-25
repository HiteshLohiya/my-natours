const path = require("node:path");
const dotenv = require("dotenv");
const jwt = require("jsonwebtoken");

function invalid(name) {
  throw new Error("Invalid or missing configuration: " + name);
}

function validate(env) {
  const mode = env.NODE_ENV || "development";
  if (!["development", "test", "production"].includes(mode)) invalid("NODE_ENV");
  let database = env.MONGO_URI || env.DATABASE;
  if (!database || !/^mongodb(?:\+srv)?:\/\//.test(database)) invalid("MONGO_URI or DATABASE");
  if (database.includes("<PASSWORD>")) {
    if (!env.DATABASE_PASSWORD) invalid("DATABASE_PASSWORD");
    database = database.replace("<PASSWORD>", () => encodeURIComponent(env.DATABASE_PASSWORD));
  }
  if (!env.JWT_SECRET?.trim() || (mode === "production" && env.JWT_SECRET.length < 32)) invalid("JWT_SECRET");
  try {
    const token = jwt.sign({}, "validate-duration", { expiresIn: env.JWT_EXPIRES_IN });
    const { exp, iat } = jwt.decode(token);
    if (!Number.isSafeInteger(exp) || exp <= iat) invalid("JWT_EXPIRES_IN");
  } catch { invalid("JWT_EXPIRES_IN"); }
  const cookieDays = Number(env.JWT_COOKIE_EXPIRES_IN ?? 90);
  if (!Number.isFinite(cookieDays) || cookieDays <= 0) invalid("JWT_COOKIE_EXPIRES_IN");
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) invalid("PORT");
  let url;
  try { url = new URL(env.CLIENT_URL || (mode === "production" ? "" : "http://localhost:5173")); }
  catch { invalid("CLIENT_URL"); }
  if (!["http:", "https:"].includes(url.protocol) || url.pathname !== "/" || url.search ||
      url.hash || url.username || url.password || (mode === "production" && url.protocol !== "https:")) invalid("CLIENT_URL");
  return { database, port, origin: url.origin, mode };
}

function load() {
  const file = process.env.NATOURS_ENV_FILE || path.join(__dirname, "config.env");
  const result = dotenv.config({ path: file });
  if (result.error && (process.env.NATOURS_ENV_FILE || result.error.code !== "ENOENT")) invalid("environment file");
  const config = validate(process.env);
  process.env.CLIENT_URL = config.origin;
  process.env.NODE_ENV = config.mode;
  return config;
}

module.exports = { load, validate };
