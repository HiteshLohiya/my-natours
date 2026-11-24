const mongoose = require("mongoose");
const Review = require("../models/reviewModel");
const Tour = require("../models/tourModel");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const factory = require("./handlerFactory");

function validateId(id, name) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError(`A valid ${name} ID is required.`, 400);
  }
}

async function requireTour(id, session, includeSecret = false) {
  validateId(id, "tour");
  if (!(await Tour.exists({ _id: id }, { includeSecret }).session(session))) {
    throw new AppError("Tour not found.", 404);
  }
}

function reviewFilter(req) {
  validateId(req.params.id, "review");
  const filter = { _id: req.params.id };
  if (req.params.tourId) filter.tour = req.params.tourId;
  return filter;
}

function mutationFilter(req) {
  const filter = reviewFilter(req);
  if (req.user.role !== "admin") filter.user = req.user.id;
  return filter;
}

function requireReview(review) {
  if (!review) throw new AppError("Review not found.", 404);
  return review;
}

exports.checkNestedTour = catchAsync(async (req, res, next) => {
  if (req.params.tourId) {
    // Creation checks existence inside its write transaction.
    if (req.method !== "POST") await requireTour(req.params.tourId, null, req.user.role === "admin");
    if (req.query.tour !== undefined) {
      throw new AppError("The nested route already specifies the tour.", 400);
    }
  }
  next();
});

const author = { path: "user", select: "name photo" };
exports.getAllReviews = factory.getAll(Review, async req => {
  if (req.params.tourId) return { tour: req.params.tourId };
  const hidden = req.user.role === "admin" ? { archived: true } :
    { $or: [{ secretTour: true }, { archived: true }] };
  return { tour: { $nin: await Tour.distinct("_id", hidden) } };
}, author);

exports.getReview = catchAsync(async (req, res) => {
  const review = requireReview(await Review.findOne(reviewFilter(req)).populate(author));
  await requireTour(review.tour, null, req.user.role === "admin");
  res.status(200).json({ status: "success", data: { data: review } });
});

exports.createReview = catchAsync(async (req, res) => {
  const { review, rating, tour, user } = req.body;
  if (user !== undefined && (typeof user !== "string" || user.toLowerCase() !== req.user.id)) {
    throw new AppError("You can only create reviews as yourself.", 403);
  }
  const tourId = req.params.tourId || tour;
  validateId(tourId, "tour");
  if (req.params.tourId && tour !== undefined &&
      (!mongoose.isObjectIdOrHexString(tour) || tour.toLowerCase() !== tourId.toLowerCase())) {
    throw new AppError("The tour must match the nested route.", 400);
  }

  const created = await mongoose.connection.transaction(async (session) => {
    await requireTour(tourId, session);
    return new Review({ review, rating, tour: tourId, user: req.user.id }).save({ session });
  });
  res.status(201).json({ status: "success", data: { data: created } });
});

exports.updateReview = catchAsync(async (req, res) => {
  const filter = mutationFilter(req);
  const fields = Object.keys(req.body);
  if (!fields.length || fields.some((key) => !["review", "rating"].includes(key))) {
    throw new AppError("Only review text and rating can be updated.", 400);
  }
  const updated = await mongoose.connection.transaction(async (session) => {
    const current = requireReview(await Review.findOne(filter).session(session));
    await requireTour(current.tour, session, req.user.role === "admin");
    return requireReview(await Review.findOneAndUpdate(filter, { $set: req.body }, {
      new: true, runValidators: true, session,
    }));
  });
  res.status(200).json({ status: "success", data: { data: updated } });
});

exports.deleteReview = catchAsync(async (req, res) => {
  const filter = mutationFilter(req);
  await mongoose.connection.transaction(async (session) => {
    const current = requireReview(await Review.findOne(filter).session(session));
    await requireTour(current.tour, session, req.user.role === "admin");
    requireReview(await Review.findOneAndDelete(filter, { session }));
  });
  res.status(204).end();
});
