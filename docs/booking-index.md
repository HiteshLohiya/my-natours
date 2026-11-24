# Booking fulfillment rollout

Checkout creation and fulfillment require a unique sparse index on
`bookings.stripeCheckoutSessionId`. Mongoose automatic indexing is disabled
for this model. Existing bookings with no session field keep their IDs and
remain readable. No backfill is required.

1. Use a disposable MongoDB database to rehearse the migration and test concurrent
   signed deliveries. Before any production rollout, obtain approval for the
   intended database and inspect its existing indexes and data. Investigate any
   explicit nulls, duplicate IDs or incompatible index definitions first.
2. In the approved database, an operator creates the index explicitly:

   ```js
   db.bookings.createIndex(
     { stripeCheckoutSessionId: 1 },
     { name: "uniq_booking_checkout_session", unique: true, sparse: true }
   )
   ```

3. Verify the name, key, uniqueness and sparse options with
   `db.bookings.getIndexes()`. The code checks the index before opening
   Checkout or recording a payment. Retain this index while processing events.
4. Drain old Checkout sessions before switching versions. Previously issued
   sessions lack the immutable user ID and quoted amount. Reconcile any outstanding
   paid sessions manually against Stripe records before recording a booking.
   Never infer ownership from an email address alone.

On rollout, monitor webhook failures. A storage error returns 503 so Stripe can
retry. Invalid signed payment data receives 400 and needs investigation if the
session was paid. Replays rely on retaining the booking and its session ID.
