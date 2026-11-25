const Stripe = require("stripe");

// Signature verification is local and needs no Checkout API credentials.
module.exports = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY)
  : { webhooks: Stripe.webhooks };
