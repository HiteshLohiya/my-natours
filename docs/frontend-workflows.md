# Frontend workflows

The SPA uses the existing HttpOnly cookie, session restoration and mutation header. Account operations live at `/me`, recovery starts at `/forgot-password`, and reset links open `/reset-password/:token`. The server still enforces identity, review ownership and the administrator exception. The client keeps reset tokens out of referrer headers. Deployment access logs should redact reset URLs.

## Catalog, reviews and purchases

- `GET /api/v1/tours/catalog/cards` returns up to 12 visible cards with `hasNext`. Literal name/location search, difficulty and sort apply before pagination. Reading one extra row avoids a separate count. The general tour list keeps its existing query interface.
- `GET /api/v1/tours/:id?page=N` supports either ID or slug. It returns projected public guides and up to 12 reviews, newest first, with their public author fields. The signed-in review author can edit their review even if it is on a different page. Page ties use the immutable ID.
- `GET /api/v1/bookings/purchases?page=N` returns up to 10 booking records belonging to the current user, newest first. It includes purchase ID, recorded price, status and date, and the visible tour's ID, name, slug and cover. Missing historical fields are shown as unavailable. The tour name is current catalog metadata; archived, secret or missing tours get a neutral label. The older `/my-tours` API remains available for consumers needing distinct tours.
- The optional compound booking index `{ user: 1, createdAt: -1, _id: -1 }` matches the purchase-history equality filter and stable sort. Before a separately approved migration, inspect existing indexes, compare execution plans on representative data, and measure examined documents, blocking sorts and write overhead. This index is independent of the unique payment-session and tour-slug migrations. The existing unique tour/user review index supports lookup of the caller's own review. Measure review pagination before introducing another index. No index is needed for correctness of these read endpoints.

## Welcome and reset mail

Signup returns the account and cookie after the account write. Welcome delivery then runs in the same process, with at most four concurrent attempts and SMTP timeouts. Busy, failed or interrupted deliveries can be lost. The log reports failure without addresses or reset tokens. A durable outbox with retries would be a separate operational commitment. Password-reset requests retain their generic acknowledgement and token-specific cleanup after delivery failure. Templates escape HTML text and attributes and accept HTTP(S) links.

## Deferred departure reservations

A booking currently represents a single Checkout purchase. Checkout has quantity one. A tour's start dates and maximum group size supply catalog information; bookings do not store the selected departure or track available seats.

A future reservation design would give each departure a stable ID and capacity, validate positive requested quantities, and store departure, quantity, currency and unit-price snapshots. A transaction would create a time-limited hold only if enough seats remain. Signed fulfillment would convert the hold once, and an expiry/reconciliation worker would release abandoned holds and resolve late payments. Existing purchases would retain unknown departure and quantity. The project owner deferred departure selection, multiple-seat purchases, capacity enforcement, temporary holds and late-payment reconciliation in Bundle 6. NAT-029 remains partial. The current system provides no departure-level overbooking prevention.

## Reproducing the checks

Run `npm --prefix client run build`, then `node --test server/tests/*.test.js client/tests/*.test.js` from the repository root. Set `NATOURS_TEST_MONGOD` to a local MongoDB executable to include disposable replica-set tests. To include the real-browser suite, also set `NATOURS_TEST_PLAYWRIGHT` to an installed Playwright module and `NATOURS_TEST_CHROME` to a Chrome executable. The browser uses the production build, a fresh browser profile and a temporary loopback database. Mail composes offline, and browser requests are confined to the fixture origin.
