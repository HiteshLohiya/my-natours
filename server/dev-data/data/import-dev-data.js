const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

// Load environment variables from server root config.env
dotenv.config({ path: path.join(__dirname, "../../config.env") });

const Tour = require("../../models/tourModel.js");
const User = require("../../models/userModel.js");
const Review = require("../../models/reviewModel.js");

// Resolve database connection string
let DB = process.env.MONGO_URI;
if (!DB && process.env.DATABASE) {
  DB = process.env.DATABASE.replace(
    "<PASSWORD>",
    encodeURIComponent(process.env.DATABASE_PASSWORD || "")
  );
}

mongoose
  .connect(DB)
  .then(() => console.log("DB connection successful for data script!"))
  .catch((err) => {
    console.error("DB connection error:", err.message);
    process.exit(1);
  });

// Read JSON files
const tours = JSON.parse(
  fs.readFileSync(path.join(__dirname, "tours.json"), "utf-8")
);
const users = JSON.parse(
  fs.readFileSync(path.join(__dirname, "users.json"), "utf-8")
);
const reviews = JSON.parse(
  fs.readFileSync(path.join(__dirname, "reviews.json"), "utf-8")
);

// Import data into DB
const importData = async () => {
  try {
    await Tour.create(tours);
    await User.create(users, { validateBeforeSave: false });
    await Review.create(reviews);
    console.log("Data successfully loaded into MongoDB!");
  } catch (err) {
    console.error("Error importing data:", err);
  }
  process.exit();
};

// Delete all data from DB
const deleteData = async () => {
  try {
    await Tour.deleteMany();
    await User.deleteMany();
    await Review.deleteMany();
    console.log("Data successfully deleted from MongoDB!");
  } catch (err) {
    console.error("Error deleting data:", err);
  }
  process.exit();
};

if (process.argv[2] === "--import") {
  importData();
} else if (process.argv[2] === "--delete") {
  deleteData();
} else {
  console.log("Please specify --import or --delete option.");
  process.exit();
}
