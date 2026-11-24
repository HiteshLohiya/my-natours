const AppError = require("../utils/appError");
const rateLimit = require("express-rate-limit");

const clientOrigin = new URL(process.env.CLIENT_URL || "http://localhost:5173").origin;

// Simple cross-site forms cannot set this header. Browsers preflight custom
// headers, and only our configured frontend origin is allowed by CORS.
function protectMutation(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("Origin");
  if ((origin && origin !== clientOrigin) || req.get("X-Natours-Request") !== "1") {
    return next(new AppError("This request must come from the Natours client.", 403));
  }
  next();
}

function authLimit(limit, keyGenerator) {
  return rateLimit({
    windowMs: 15 * 60 * 1000, limit, keyGenerator,
    standardHeaders: true, legacyHeaders: false,
    message: { status: "fail", message: "Too many attempts. Please try again later." },
  });
}

module.exports = { clientOrigin, protectMutation, authLimit };
