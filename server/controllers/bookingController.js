const pageParams = require("../utils/pageParams");
const mongoose = require("mongoose");
const stripe = require("../utils/stripeClient");
const AppError = require("../utils/appError");
const Tour = require("../models/tourModel");
const User = require("../models/userModel");
const Booking = require("../models/bookingModel");
const catchAsync = require("../utils/catchAsync");
const factory = require("./handlerFactory");

async function requireCheckoutIndex() {
  if (!(await Booking.hasCheckoutIndex())) {
    throw new AppError("Booking fulfillment is temporarily unavailable.", 503);
  }
}

exports.getCheckoutSession = catchAsync(async (req, res, next) => {
  if (process.env.CHECKOUT_ENABLED !== "true" || !stripe.checkout || !process.env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError("Checkout is unavailable.", 503);
  }
  if (!mongoose.isObjectIdOrHexString(req.params.tourId)) {
    return next(new AppError("Invalid tour ID.", 400));
  }
  const tour = await Tour.findById(req.params.tourId);
  if (!tour) return next(new AppError("Tour not found.", 404));
  const amount = Math.round(tour.price * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return next(new AppError("Invalid tour price.", 400));
  }
  await requireCheckoutIndex();
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    success_url: `${clientUrl}/my-bookings?alert=booking`,
    cancel_url: `${clientUrl}/tour/${tour.slug}`,
    customer_email: req.user.email,
    client_reference_id: tour.id,
    metadata: { userId: req.user.id, tourId: tour.id, amountCents: String(amount) },
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: amount,
        product_data: {
          name: `${tour.name} Tour`,
          description: tour.summary,
          images: [`${clientUrl}/img/tours/${tour.imageCover}`],
        },
      },
    }],
  });
  res.status(200).json({ status: "success", session });
});

async function fulfillBooking(session) {
  const { userId, tourId, amountCents } = session?.metadata || {};
  if (!mongoose.isObjectIdOrHexString(userId) || !mongoose.isObjectIdOrHexString(tourId) ||
      session.client_reference_id !== tourId || typeof session.id !== "string" ||
      !/^cs_[a-zA-Z0-9_]+$/.test(session.id)) {
    throw new AppError("Invalid checkout identity.", 400);
  }
  if (session.mode !== "payment" || session.payment_status !== "paid" ||
      session.currency !== "usd" || !Number.isSafeInteger(session.amount_total) ||
      session.amount_total <= 0 || amountCents !== String(session.amount_total)) {
    throw new AppError("Invalid checkout payment details.", 400);
  }

  await requireCheckoutIndex();
  const booking = {
    stripeCheckoutSessionId: session.id,
    user: userId, tour: tourId, price: session.amount_total / 100, paid: true,
  };
  // A completed replay remains successful even if the user or tour later disappears.
  const alreadyFulfilled = () => Booking.exists(booking).read("primary").readConcern("majority");
  if (await alreadyFulfilled()) return;

  const [user, tour] = await Promise.all([User.exists({ _id: userId }, { historical: true }), Tour.exists({ _id: tourId }, { historical: true })]);
  if (!user || !tour) throw new AppError("Checkout user or tour unavailable.", 400);

  try {
    await Booking.updateOne(booking, { $setOnInsert: { createdAt: new Date() } }, {
      upsert: true, runValidators: true, hint: "uniq_booking_checkout_session",
      writeConcern: { w: "majority" },
    });
  } catch (err) {
    // Another delivery can insert between lookup and upsert. Only accept the
    // duplicate if the committed booking matches this signed session in full.
    if (err.code !== 11000 || !(await alreadyFulfilled())) throw err;
  }
}

exports.webhookCheckout = async (req, res) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).json({ message: "Webhook is unavailable." });
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return res.status(400).json({ message: "Invalid webhook signature." });
  }
  try {
    if (event.type === "checkout.session.completed") await fulfillBooking(event.data.object);
    return res.status(200).json({ received: true });
  } catch (err) {
    if (err instanceof AppError) return res.status(err.statusCode).json({ message: err.message });
    return res.status(503).json({ message: "Booking fulfillment temporarily unavailable." });
  }
};

exports.createBooking = catchAsync(async (req, res) => {
  const body = req.body || {};
  if (Object.keys(body).some(k => !["tour", "user", "price", "paid"].includes(k))) {
    throw new AppError("Invalid booking fields.", 400);
  }
  const booking = new Booking(body);
  await booking.validate();
  const [tour, user] = await Promise.all([
    Tour.exists({ _id: booking.tour }, { includeSecret: req.user.role === "admin" }),
    User.exists({ _id: booking.user }),
  ]);
  if (!tour || !user) throw new AppError("Booking user or tour not found.", 404);
  await booking.save();
  res.status(201).json({ status: "success", data: { data: booking } });
});
const bookingDetails = [{ path: "user", select: "name photo role" }, { path: "tour", select: "name" }];
exports.getBooking = factory.getOne(Booking, bookingDetails);
exports.getAllBookings = factory.getAll(Booking, null, bookingDetails);
exports.updateBooking = factory.updateOne(Booking, ["price", "paid"], { stripeCheckoutSessionId: { $exists: false } });
exports.deleteBooking = catchAsync(async (req) => {
  if (!(await Booking.exists({ _id: req.params.id }))) throw new AppError("Booking not found.", 404);
  throw new AppError("Historical bookings must be retained.", 409);
});


exports.getMyTours = catchAsync(async (req, res, next) => {
  const tourIDs = await Booking.distinct("tour", { user: req.user.id });
  const tours = await Tour.find({ _id: { $in: tourIDs } });

  res.status(200).json({
    status: "success",
    results: tours.length,
    data: {
      data: tours,
    },
  });
});

exports.getPurchases = catchAsync(async (req, res) => {
  const { page } = pageParams(req);
  const size = 10;
  const rows = await Booking.find({ user: req.user.id }).select("price paid createdAt tour")
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * size).limit(size + 1)
    .populate({ path: "tour", select: "name slug imageCover" }).lean();
  res.set("Cache-Control", "no-store").json({
    status: "success", data: { purchases: rows.slice(0, size), hasNext: rows.length > size },
  });
});
