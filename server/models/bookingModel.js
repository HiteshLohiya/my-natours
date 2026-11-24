const mongoose = require("mongoose");
const { money } = require("../utils/schemaNumbers");

const bookingSchema = new mongoose.Schema({
  stripeCheckoutSessionId: { type: String, immutable: true },
  tour: {
    type: mongoose.Schema.ObjectId,
    ref: "Tour",
    required: [true, "Booking must belong to a Tour!"],
  },
  user: {
    type: mongoose.Schema.ObjectId,
    ref: "User",
    required: [true, "Booking must belong to a User!"],
  },
  price: {
    ...money,
    required: [true, "Booking must have a price."],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  paid: {
    type: Boolean,
    default: true,
  },
}, { autoIndex: false });

// Installed only by the explicit migration in docs/booking-index.md.
const sessionIndex = { name: "uniq_booking_checkout_session", unique: true, sparse: true };
bookingSchema.index({ stripeCheckoutSessionId: 1 }, sessionIndex);

bookingSchema.statics.hasCheckoutIndex = async function () {
  const indexes = await this.collection.indexes();
  return indexes.some(index =>
    index.name === sessionIndex.name && index.unique === true && index.sparse === true &&
    Object.keys(index.key).length === 1 && index.key.stripeCheckoutSessionId === 1
  );
};

bookingSchema.pre(/^find/, function (next) {
  this.populate("user").populate({
    path: "tour",
    select: "name",
  });
  next();
});

const Booking = mongoose.model("Booking", bookingSchema);

module.exports = Booking;
