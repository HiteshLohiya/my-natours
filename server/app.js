const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const mongoSanitizer = require("express-mongo-sanitize");
const xss = require("xss-clean");
const hpp = require("hpp");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const compression = require("compression");

const AppError = require("./utils/appError.js");
const tourRouter = require("./routes/tourRoutes.js");
const userRouter = require("./routes/userRoutes.js");
const reviewRouter = require("./routes/reviewRoutes.js");
const bookingRouter = require("./routes/bookingRoutes.js");
const bookingController = require("./controllers/bookingController");
const globalErrorHandler = require("./controllers/errorController.js");

const app = express();

const { clientOrigin, protectMutation } = require("./middleware/browserSecurity");
// Express defaults to trusting only the socket peer. Configure trusted proxy
// IPs/subnets explicitly when deploying behind a reverse proxy.
if (process.env.TRUSTED_PROXIES) app.set("trust proxy", process.env.TRUSTED_PROXIES);

// 1) Global Middlewares

// Enable CORS with credentials for React frontend
const corsOptions = {
  origin: clientOrigin,
  credentials: true,
};
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));

// Apply headers to HTML, bundles and images as well as the API.
app.use(helmet({
  crossOriginResourcePolicy: { policy: "same-origin" },
  referrerPolicy: { policy: "no-referrer" },
  contentSecurityPolicy: { directives: { objectSrc: ["'none'"], frameAncestors: ["'none'"] } },
}));
app.use(compression());
app.use("/img", express.static(path.join(__dirname, "public/img")));

app.get("/api/v1/health", (req, res) => res.json({ status: "success", message: "Natours API is healthy" }));
app.get("/api/v1/ready", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    if (!app.locals.draining && mongoose.connection.readyState === 1) {
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1500 });
      if (!app.locals.draining) return res.json({ status: "ready" });
    }
  } catch { /* A disconnected or unresponsive database is unready. */ }
  res.status(503).json({ status: "unavailable" });
});

// Development logging
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev", { skip: req => req.path.startsWith("/api/v1/users/resetPassword/") }));
}

// Rate limiting: 500 requests per hour in development, adjustable for production
const limiter = rateLimit({
  max: 500,
  windowMs: 60 * 60 * 1000,
  message: "Too many requests from this IP, please try again in an hour!",
});
app.use("/api", limiter);

// Stripe webhook route (needs raw stream before express.json)
app.post(
  "/webhook-checkout",
  express.raw({ type: "application/json" }),
  bookingController.webhookCheckout
);

// Body parser, reading data from body into req.body (max 10kb)
app.use("/api", protectMutation);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(cookieParser());

// Data sanitization against NoSQL query injection
app.use(mongoSanitizer());

// Data sanitization against XSS
app.use(xss());

// Prevent parameter pollution
app.use(
  hpp({
    whitelist: [
      "duration",
      "ratingsQuantity",
      "ratingsAverage",
      "maxGroupSize",
      "difficulty",
      "price",
    ],
  })
);

// 2) API Routes
app.use("/api/v1/tours", tourRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/reviews", reviewRouter);
app.use("/api/v1/bookings", bookingRouter);

const missing = (req, res, next) => next(new AppError("Route not found.", 404));
app.use(["/api", "/img", "/webhook-checkout"], missing);
if (process.env.NODE_ENV === "production") {
  const dist = path.join(__dirname, "../client/dist");
  app.use(express.static(dist, { index: false, redirect: false }));
  app.use("/assets", missing);
  app.get("*", (req, res, next) => {
    if (path.extname(req.path) || !req.accepts("html")) return next();
    res.set("Cache-Control", "no-cache").sendFile(path.join(dist, "index.html"));
  });
}
app.use(missing);
app.use(globalErrorHandler);

module.exports = app;
