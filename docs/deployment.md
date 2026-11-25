# Same-origin deployment

## Configuration

One HTTPS reverse proxy forwards requests to one private Express listener. React Router renders client routes. Express serves client/dist and server/public/img and reserves /api, /img, /assets and /webhook-checkout for their respective handlers. Stripe receives the original raw request body at POST /webhook-checkout.

| Setting | Purpose |
|---|---|
| MONGO_URI or DATABASE | Required MongoDB URI including the intended database name. MONGO_URI takes precedence. Review writes require a replica set or transaction-capable sharded deployment. |
| DATABASE_PASSWORD | Required only if the selected URI uses the literal placeholder `<PASSWORD>`. The application URL-encodes this value. |
| JWT_SECRET, JWT_EXPIRES_IN | Required signing secret and positive lifetime, for example 1h. Use a generated secret of at least 32 characters in production. Rotating it invalidates existing tokens. |
| JWT_COOKIE_EXPIRES_IN | Positive number of days. Defaults to 90 and cannot extend the cookie beyond the token expiry. |
| NODE_ENV, PORT | Mode is development by default. Set production explicitly. The HTTP port defaults to 3000. |
| CLIENT_URL | Public origin, with scheme and optional port. Production requires HTTPS. Development defaults to http://localhost:5173. This controls CORS, mutation origin checks and email/checkout links. |
| TRUSTED_PROXIES | Optional comma-separated Express proxy IPs/subnets. Default trusts only the socket peer for its own address and ignores forwarded client information. Restrict the listener to the actual proxy network. |
| NATOURS_ENV_FILE | Optional alternate file, preferably an absolute path. Without it the default is server/config.env relative to the server module, in any working directory. Environment-only deployments may omit the default file. |
| CHECKOUT_ENABLED, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET | Optional. Only the literal true permits opening Checkout, with both secrets and the required unique index. A configured webhook signing secret permits verifying outstanding deliveries independently. Missing services return 503. Leave Checkout disabled until the separate approval steps finish. |
| EMAIL_HOST, EMAIL_PORT, EMAIL_USERNAME, EMAIL_PASSWORD, EMAIL_FROM | Optional authenticated SMTP configuration. Default port 2525. Use an authorized sender. Incomplete transport configuration fails locally. Signup can still succeed and reset requests retain a generic acknowledgement. |
| BREVO_HOST, BREVO_PORT, BREVO_LOGIN, BREVO_PASSWORD | Optional production SMTP alternative. With BREVO_HOST set, the complete Brevo transport takes precedence. Port 465 uses implicit TLS; use the provider's documented TLS settings. |

There are no required client-side environment variables. Private keys and connection strings belong only on the server. For first-time setup use server/config.env.example. Store secrets in the deployment environment or a protected file outside source control. Redact reset URLs, cookies, authorization headers, database URIs and webhook payloads from proxy/application logs.

## Run and verify

1. Build a release from the three lockfiles. From the root run `npm run install:all`, `npm run lint`, `npm run check:server` and `npm run test:full` with disposable tools configured. Install dev dependencies in the build stage even when the target is production. For a runtime-only install, ship server, its manifest/lockfile and client/dist in the same relative positions, and run `npm --prefix server ci --omit=dev`. Supply a persistent writable location for server/public/img/users and server/public/img/tours, retaining existing images when replacing a release.
2. Verify database name, network access, application permissions and backups. Startup reads index definitions and requires full unique indexes on users.email and reviews.{tour,user}. Provision them in a new database before starting. A fresh isolated seed database gets these from the fixture importer. Inventory the tour name, price and 2dsphere indexes separately. Booking-session and tour-slug migrations each have their own approval gate. Startup neither synchronizes indexes nor imports data.
3. Set NODE_ENV=production, CLIENT_URL to the public HTTPS origin and TRUSTED_PROXIES to only the TLS terminator address/subnet. Run `npm start` at the project root or `npm --prefix server start`. Give the proxy access to the listener and prevent direct external connections. Forward Host and overwrite forwarded protocol and client-address headers. Preserve POST bodies and route paths, including /webhook-checkout. Configure HTTPS redirects at the proxy.
4. Probe GET /api/v1/health for process liveness and GET /api/v1/ready for a database ping. A failed initial connection exits nonzero before listening. Loss of MongoDB makes readiness return 503. On SIGTERM or SIGINT the process drains HTTP, disconnects MongoDB and has a 10-second deadline. Unexpected failures exit nonzero. Allow more than 10 seconds for a supervisor to terminate the process.
5. Check direct navigation and refresh on /, /tour/:slug, /me, /my-bookings and /reset-password/:token using a disposable account and reset link. Inspect the security headers on HTML, bundles and images. Verify a JSON 404 for an unknown API route and a missing asset. Confirm secure HttpOnly SameSite=Lax cookie issuance, restoration and removal at the public origin. Mutations need X-Natours-Request: 1 and a matching browser origin. Bearer compatibility remains. Run the catalog smoke command with the public origin only after separate deployment approval.

The local HTTPS fixture uses a temporary self-signed certificate accepted only in its test browser context. That exercise validates reverse-proxied application behavior. Public certificate trust, infrastructure access controls, persistent volumes and availability require deployment checks. The in-memory rate limits and best-effort email delivery assume one process. Measure those constraints before introducing additional instances.
