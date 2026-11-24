const { imageUpload, jpeg } = require("../utils/imageUpload");
const { writeFile, unlink } = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const Tour = require("../models/tourModel.js");
const User = require("../models/userModel");
const mongoose = require("mongoose");
const catchAsync = require("../utils/catchAsync.js");
const AppError = require("../utils/appError.js");
const factory = require("./handlerFactory.js");

exports.uploadTourImages = imageUpload([
  { name: "imageCover", maxCount: 1 }, { name: "images", maxCount: 3 },
]);

exports.resizeTourImages = catchAsync(async (req, res, next) => {
  if (Object.hasOwn(req.body || {}, "imageCover") || Object.hasOwn(req.body || {}, "images")) {
    throw new AppError("Send replacement images as uploaded files.", 400);
  }
  const photos = [];
  for (const field of ["imageCover", "images"]) {
    for (const file of req.files?.[field] || []) {
      photos.push({ field, filename: `tour-${randomUUID()}.jpeg`, data: await jpeg(file.buffer, 2000, 1333) });
    }
  }
  if (req.files?.images) req.body.images = [];
  for (const { field, filename, data } of photos) {
    const destination = path.join(__dirname, "../public/img/tours", filename);
    req.newTourImages ??= [];
    try {
      await writeFile(destination, data, { flag: "wx" });
    } catch (err) {
      if (err.code !== "EEXIST") req.newTourImages.push(destination);
      throw err;
    }
    req.newTourImages.push(destination);
    if (field === "imageCover") req.body.imageCover = filename;
    else req.body.images.push(filename);
  }
  next();
});

exports.aliasTopTours = (req, res, next) => {
  req.listDefaults = { limit: "5", sort: "-ratingsAverage,price", fields: "name,price,ratingsAverage,summary,difficulty" };
  next();
};

const editable = new Set(["name", "duration", "maxGroupSize", "difficulty", "price",
  "priceDiscount", "summary", "description", "startDates", "secretTour", "startLocation",
  "locations", "guides", "imageCover", "images"]);

async function tourInput(body) {
  if (!body || !Object.keys(body).length || Object.keys(body).some(k => !editable.has(k))) {
    throw new AppError("Invalid tour fields.", 400);
  }
  if (Object.hasOwn(body, "guides")) {
    if (!Array.isArray(body.guides) || !body.guides.every(id => mongoose.isObjectIdOrHexString(id))) {
      throw new AppError("Invalid guide IDs.", 400);
    }
    const count = await User.countDocuments({ _id: { $in: body.guides }, active: { $ne: false },
      role: { $in: ["guide", "lead-guide"] } });
    if (count !== body.guides.length) throw new AppError("Guides must exist and be distinct.", 400);
  }
  return body;
}

exports.getAllTours = factory.getAll(Tour);
exports.getTour = factory.getOne(Tour, { path: "reviews" });
exports.addTour = catchAsync(async (req, res) => {
  const tour = await Tour.create(await tourInput(req.body));
  res.status(201).json({ status: "success", data: { data: tour } });
});
exports.updateTour = catchAsync(async (req, res) => {
  const tour = await Tour.findById(req.params.id).setOptions({ includeSecret: req.user.role === "admin" });
  if (!tour) throw new AppError("Tour not found.", 404);
  // Guard the first edit of a legacy document that has no version key yet.
  if (tour.__v === undefined) tour.$where = { __v: { $exists: false } };
  tour.set(await tourInput(req.body));
  req.tourSaveStarted = true;
  await tour.save();
  res.status(200).json({ status: "success", data: { data: tour } });
});
// A network error during save may follow a committed write. Retain those files.
exports.cleanupFailedImages = async (err, req, res, next) => {
  const rejected = err instanceof AppError || err.code === 11000 ||
    ["ValidationError", "VersionError", "DocumentNotFoundError"].includes(err.name);
  if (req.newTourImages && (!req.tourSaveStarted || rejected)) {
    await Promise.allSettled(req.newTourImages.map(file => unlink(file)));
  }
  next(err);
};

exports.deleteTour = catchAsync(async (req, res) => {
  const tour = await Tour.findByIdAndUpdate(req.params.id,
    { $set: { archived: true }, $inc: { __v: 1 } }, { includeSecret: req.user.role === "admin" });
  if (!tour) throw new AppError("Tour not found.", 404);
  res.status(204).end();
});

exports.getTourStats = catchAsync(async (req, res, next) => {
  const stats = await Tour.aggregate([
    {
      $match: { ratingsAverage: { $gte: 4.5 } },
    },
    {
      $group: {
        _id: "$difficulty",
        numTours: { $sum: 1 },
        totalRatings: { $sum: "$ratingsQuantity" },
        avgRating: { $avg: "$ratingsAverage" },
        avgPrice: { $avg: "$price" },
        minPrice: { $min: "$price" },
        maxPrice: { $max: "$price" },
      },
    },
    {
      $sort: { avgPrice: 1 },
    },
  ]);

  res.status(200).json({
    status: "success",
    data: {
      stats,
    },
  });
});

exports.getMonthlyPlan = catchAsync(async (req, res, next) => {
  if (!/^[1-9]\d{3}$/.test(req.params.year)) throw new AppError("Invalid plan year.", 400);
  const year = Number(req.params.year);

  const plan = await Tour.aggregate([
    {
      $unwind: "$startDates",
    },
    {
      $match: {
        startDates: {
          $gte: new Date(Date.UTC(year, 0, 1)),
          $lt: new Date(Date.UTC(year + 1, 0, 1)),
        },
      },
    },
    {
      $group: {
        _id: { $month: "$startDates" },
        totalToursStart: { $sum: 1 },
        tours: { $push: "$name" },
      },
    },
    {
      $addFields: { month: "$_id" },
    },
    {
      $project: {
        _id: 0,
      },
    },
    {
      $sort: { totalToursStart: -1 },
    },
    // {
    //   $limit: 12,
    // },
  ]).option({ includeSecret: req.user.role === "admin" });

  res.status(200).json({
    status: "success",
    data: {
      plan,
    },
  });
});

// Geospetial Queries and Geospetial Aggregation
function coordinates(latlng, unit) {
  const parts = latlng.split(",");
  const [lat, lng] = parts.map(Number);
  if (!["mi", "km"].includes(unit) || parts.length !== 2 || parts.some(p => !p.trim()) ||
      !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new AppError("Invalid coordinates or distance unit.", 400);
  }
  return [lng, lat];
}

exports.getToursWithin = catchAsync(async (req, res, next) => {
  const { distance, latlng, unit } = req.params;
  const point = coordinates(latlng, unit);
  if (!Number.isFinite(Number(distance)) || Number(distance) <= 0) throw new AppError("Invalid distance.", 400);
  const radius = Number(distance) / (unit === "mi" ? 3963.2 : 6378.1);
  const tours = await Tour.find({
    startLocation: { $geoWithin: { $centerSphere: [point, radius] } }, //MongoDb accepts this radius in radians
  });

  res.status(200).json({
    status: "success",
    results: tours.length,
    data: {
      data: tours,
    },
  });
});

// Now let's use gespatial aggregation in order to calculate distances to all the tours from a certain point
exports.getDistances = catchAsync(async (req, res, next) => {
  const { latlng, unit } = req.params;
  const point = coordinates(latlng, unit);
  const multiplier = unit === "mi" ? 0.000621371 : 0.001;

  const distances = await Tour.aggregate([
    {
      $geoNear: {
        // near is the point from which to calculate the distances
        near: {
          // Specify in geoJson
          type: "Point",
          coordinates: point,
        },
        distanceField: "distance",
        distanceMultiplier: multiplier,
      },
    },
    // This will only give distances and names of the tours
    {
      $project: {
        distance: 1,
        name: 1,
      },
    },
  ]);

  res.status(200).json({
    status: "success",
    data: {
      data: distances,
    },
  });
});
