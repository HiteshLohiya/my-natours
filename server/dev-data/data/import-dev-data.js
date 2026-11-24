const fs = require("node:fs");
const path = require("node:path");
const mongoose = require("mongoose");
const Tour = require("../../models/tourModel");
const User = require("../../models/userModel");
const Review = require("../../models/reviewModel");

function readFixtures() {
  const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, name + ".json"), "utf8"));
  return { tours: read("tours"), users: read("users"), reviews: read("reviews") };
}

function unique(values, label) {
  if (new Set(values).size !== values.length) throw new Error("Duplicate seed " + label);
}

async function prepare({ users, tours, reviews }) {
  for (const rows of [users, tours, reviews]) {
    if (!Array.isArray(rows) || !rows.length || rows.some(r => !mongoose.isObjectIdOrHexString(r._id))) {
      throw new Error("Missing or invalid seed identifiers.");
    }
    unique(rows.map(r => String(r._id).toLowerCase()), "identifier");
  }
  const userDocs = [];
  for (const row of users) {
    if (!/^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(row.password)) {
      throw new Error("Expected a bcrypt hash in the seed fixture.");
    }
    const user = new User({ ...row, passwordConfirm: row.password });
    await user.validate();
    user.passwordConfirm = undefined;
    userDocs.push(user);
  }
  unique(userDocs.map(u => u.email), "email");
  const userIds = new Set(userDocs.map(u => u.id));
  const guideIds = new Set(userDocs.filter(u => ["lead-guide", "guide"].includes(u.role)).map(u => u.id));
  const tourIds = new Set(tours.map(t => String(t._id)));
  const reviewDocs = reviews.map(r => new Review(r));
  const ratings = new Map();
  for (const r of reviewDocs) {
    await r.validate();
    if (!tourIds.has(String(r.tour)) || !userIds.has(String(r.user))) throw new Error("Invalid review reference.");
    const bucket = ratings.get(String(r.tour)) || { count: 0, sum: 0 };
    bucket.count++;
    bucket.sum += r.rating;
    ratings.set(String(r.tour), bucket);
  }
  unique(reviewDocs.map(r => r.tour + ":" + r.user), "review author/tour pair");
  const tourDocs = [];
  for (const row of tours) {
    if (!Array.isArray(row.startDates) || !row.startDates.length ||
        row.startDates.some(d => !Number.isFinite(Date.parse(d)))) throw new Error("Invalid departure schedule.");
    if (!Array.isArray(row.guides) || row.guides.some(g => !guideIds.has(g))) throw new Error("Invalid guide reference.");
    const rating = ratings.get(String(row._id));
    const tour = new Tour({ ...row, ratingsAverage: rating ? rating.sum / rating.count : 4.5,
      ratingsQuantity: rating?.count || 0 });
    await tour.validate();
    tourDocs.push(tour);
  }
  unique(tourDocs.map(t => t.slug), "slug");
  return { users: userDocs, tours: tourDocs, reviews: reviewDocs };
}

function target(args) {
  const [mode, name, port = "27017"] = args;
  if (args.length > 3 || mode !== "--import" || !/^natours_seed_[a-z0-9_]{1,32}$/.test(name || "") ||
      !/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
    throw new Error("Use --import natours_seed_NAME [local-port].");
  }
  return `mongodb://127.0.0.1:${port}/${name}?directConnection=true`;
}

async function assertEmpty(session) {
  const managed = ["users", "tours", "reviews", "bookings"];
  if (!session) {
    const existing = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
    if (existing.some(c => !managed.includes(c.name))) throw new Error("Unrelated collections in seed database.");
  }
  for (const name of managed) {
    if (await mongoose.connection.db.collection(name).findOne({}, { session, projection: { _id: 1 } })) {
      throw new Error("Seed target must be empty.");
    }
  }
}

async function importFixtures(args, fixtures = readFixtures) {
  const uri = target(args);
  const records = await prepare(fixtures());
  if (mongoose.connection.readyState !== 0) throw new Error("Importer requires its own connection.");
  try {
    await mongoose.connect(uri, { autoCreate: false, autoIndex: false, serverSelectionTimeoutMS: 5000 });
    await assertEmpty();
    // Only the named local seed database gets these indexes. Payment stays gated.
    for (const Model of [User, Tour, Review]) await Model.createIndexes();
    await mongoose.connection.transaction(async session => {
      await assertEmpty(session);
      for (const [name, docs] of Object.entries(records)) {
        // Already validated. Raw inserts preserve bcrypt hashes and computed summaries.
        const rows = docs.map(doc => ({ ...doc.toObject({ virtuals: false }), __v: 0 }));
        await mongoose.connection.db.collection(name).insertMany(rows, { session });
      }
    });
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  importFixtures(process.argv.slice(2)).then(() => console.log("Seed import committed.")).catch(() => {
    console.error("Seed import failed. Check the fixture, empty local replica set, and --import natours_seed_NAME [port].");
    process.exitCode = 1;
  });
}
module.exports = { readFixtures, prepare, target, importFixtures };
