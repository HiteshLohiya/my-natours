const mongoose = require("mongoose");
const { money, positiveInteger } = require("../utils/schemaNumbers");
const AppError = require("../utils/appError");
const slugify = require("slugify");
// const validator = require('validator');

// const User = require('./userModel');

const tourSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "A tour must have a name"],
      unique: true,
      trim: true,
      maxlength: [40, "A tour name must have less or equal then 40 characters"],
      minlength: [10, "A tour name must have more or equal then 10 characters"],
      // validate: [validator.isAlpha, 'Tour name must only contain characters']
    },
    slug: { type: String, required: true },
    archived: { type: Boolean, default: false, select: false },
    duration: {
      ...positiveInteger,
      required: [true, "A tour must have a duration"],
    },
    maxGroupSize: {
      ...positiveInteger,
      required: [true, "A tour must have a group size"],
    },
    difficulty: {
      type: String,
      required: [true, "A tour must have a difficulty"],
      enum: {
        values: ["easy", "medium", "difficult"],
        message: "Difficulty is either: easy, medium, difficult",
      },
    },
    ratingsAverage: {
      type: Number,
      default: 4.5,
      min: [1, "Rating must be above 1.0"],
      max: [5, "Rating must be below 5.0"],
      set: (val) => Math.round(val * 10) / 10, /// 4.666666, 46.6666. 47. 4.7
    },
    ratingsQuantity: {
      type: Number,
      default: 0,
    },
    price: {
      ...money,
      required: [true, "A tour must have a price"],
    },
    priceDiscount: { ...money },
    summary: {
      type: String,
      trim: true,
      required: [true, "A tour must have a description"],
    },
    description: {
      type: String,
      trim: true,
    },
    imageCover: {
      type: String,
      required: [true, "A tour must have a cover image"],
    },
    images: [String],
    createdAt: {
      type: Date,
      default: Date.now,
      select: false,
    },
    startDates: [Date],
    secretTour: {
      type: Boolean,
      default: false,
    },
    // We will have the sstartLocations data for our tours
    startLocation: {
      // GeoJSON
      // This object is really an embedded object and in here we can define a couple of properties and schemas for the object
      type: {
        type: String,
        default: "Point",
        enum: {
          values: ["Point"],
          message: "Location type is only Point",
        },
      },
      coordinates: [Number],
      address: String,
      description: String,
    },

    locations: [
      {
        type: {
          type: String,
          default: "Point",
          enum: {
            values: ["Point"],
            message: "Location type is only Point",
          },
        },
        coordinates: [Number],
        address: String,
        description: String,
        // Day of tour at which people will go to this location
        day: Number,
      },
    ],

    // Let's embedd user documents to tour documents
    guides: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    optimisticConcurrency: true,
    autoIndex: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Improving read performance with indexes
tourSchema.index({ price: 1, ratingsAverage: -1 });
tourSchema.index({ slug: 1 }, { unique: true });
// In order to do geoSpatial queries
tourSchema.index({ startLocation: "2dsphere" });

// Virtual properties are basically fields which we can define in the schema but they will not be saved in the db in order to save us some space there
tourSchema.virtual("durationWeeks").get(function () {
  return this.duration / 7;
});

tourSchema.virtual("reviews", {
  ref: "Review",
  localField: "_id",
  foreignField: "tour",
});

// Revalidate the pair even when only the regular price was patched.
tourSchema.pre("validate", function () {
  if (this.isModified("name") || this.isNew) {
    this.slug = slugify(this.name || "", { lower: true, strict: true });
    if (["top-5-cheap", "tour-stats", "admin"].includes(this.slug) ||
        mongoose.isObjectIdOrHexString(this.slug)) this.invalidate("slug", "Reserved tour slug.");
  }
  if (this.priceDiscount != null && this.priceDiscount >= this.price) {
    this.invalidate("priceDiscount", "Discount must be below the regular price.");
  }
});

// Creating or renaming safely requires an operator-installed unique index.
tourSchema.pre("save", async function () {
  if (!this.isNew && !this.isModified("slug")) return;
  let indexes;
  try {
    indexes = await this.constructor.collection.indexes();
  } catch (err) {
    if (err.code !== 26) throw err;
    indexes = [];
  }
  if (!indexes.some(i => i.unique && !i.partialFilterExpression && !i.sparse &&
      Object.keys(i.key).length === 1 && i.key.slug === 1)) {
    throw new AppError("Tour slug index migration required.", 503);
  }
});

tourSchema.pre(/^find/, function () {
  const { includeSecret, historical } = this.getOptions();
  delete this.options.includeSecret;
  delete this.options.historical;
  if (!historical) {
    this.where({ archived: { $ne: true } });
    if (!includeSecret) this.where({ secretTour: { $ne: true } });
  }
  this.populate({ path: "guides", select: "name photo role" });
});

tourSchema.pre("aggregate", function () {
  const filter = { archived: { $ne: true } };
  if (!this.options.includeSecret) filter.secretTour = { $ne: true };
  delete this.options.includeSecret;
  const first = this.pipeline()[0];
  if (first?.$geoNear) {
    first.$geoNear.query = { $and: [first.$geoNear.query || {}, filter] };
  } else {
    this.pipeline().unshift({ $match: filter });
  }
});

module.exports = mongoose.model("Tour", tourSchema);
