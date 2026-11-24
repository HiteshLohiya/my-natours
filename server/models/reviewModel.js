// Modelling reviews Model
const mongoose = require("mongoose");
const AppError = require("../utils/appError");
const Tour = require("./tourModel.js");

const reviewSchema = new mongoose.Schema(
  {
    review: {
      type: String,
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now(),
    },
    tour: {
      type: mongoose.Schema.ObjectId,
      ref: "Tour",
      required: [true, "Review must belong to a tour"],
    },
    user: {
      type: mongoose.Schema.ObjectId,
      ref: "User",
      required: [true, "Review must belong to a user"],
    },
  },
  // Virtual properties are basically a field that is not stored in the db actually but calculated using some other value
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Setting the tour and user as compound index so that they both are unique together.
reviewSchema.index({ tour: 1, user: 1 }, { unique: true });

// Populating the tour reference and user reference in the reviews Model
reviewSchema.pre(/^find/, function (next) {
  this.populate({
    path: "user",
    // We will display name and photo of the user assosciated with the review
    select: "name photo",
  });
  next();
});

// Use the mutation's session so both the review and its summary commit together.
reviewSchema.statics.calAverageRatings = async function (tourId, session) {
  const [stats] = await this.aggregate([
    { $match: { tour: tourId } },
    { $group: { _id: "$tour", count: { $sum: 1 }, average: { $avg: "$rating" } } },
  ]).session(session);

  const result = await Tour.updateOne(
    { _id: tourId },
    {
      $set: { ratingsQuantity: stats?.count ?? 0, ratingsAverage: stats?.average ?? 4.5 },
      // Ensure concurrent transactions conflict even if rounded summaries are equal.
      $inc: { __v: 1 },
    },
    { session }
  );
  if (!result.matchedCount) throw new AppError("Tour not found.", 404);
};

reviewSchema.post("save", async function (review) {
  await this.constructor.calAverageRatings(review.tour, this.$session());
});

reviewSchema.post(["findOneAndUpdate", "findOneAndDelete"], async function (review) {
  if (review) await this.model.calAverageRatings(review.tour, this.getOptions().session);
});

const Review = mongoose.model("Review", reviewSchema);

module.exports = Review;
