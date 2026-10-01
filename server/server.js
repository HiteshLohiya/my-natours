// 1) Handle uncaught exceptions at the very top before any modules load
process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT EXCEPTION! 💥 Shutting down...");
  console.error(err.name, err.message, err.stack);
  process.exit(1);
});

const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config({ path: "./config.env" });

const app = require("./app.js");

// Resolve database connection string
let DB = process.env.MONGO_URI;
if (!DB && process.env.DATABASE) {
  DB = process.env.DATABASE.replace(
    "<PASSWORD>",
    encodeURIComponent(process.env.DATABASE_PASSWORD || "")
  );
}

// Connect to MongoDB using modern Mongoose options
mongoose
  .connect(DB)
  .then(() => console.log("Connected to MongoDB successfully!"))
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });

const port = process.env.PORT || 3000;
const server = app.listen(port, () => {
  console.log(`Server running on port ${port} in ${process.env.NODE_ENV || "development"} mode`);
});

// Handle unhandled promise rejections gracefully
process.on("unhandledRejection", (err) => {
  console.error("UNHANDLED REJECTION! 💥 Shutting down...");
  console.error(err.name, err.message);
  server.close(() => {
    process.exit(1);
  });
});

// Handle SIGTERM (e.g., Render, Railway, Docker graceful shutdown)
process.on("SIGTERM", () => {
  console.log("👋 SIGTERM RECEIVED. Shutting down gracefully...");
  server.close(() => {
    console.log("💥 Process terminated.");
  });
});
