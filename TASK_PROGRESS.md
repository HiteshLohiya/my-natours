## NAT-B1 — Review authorization and ratings

Scope: NAT-001, NAT-002, NAT-003 and review regression tests from NAT-036. Started from clean main at baa417c. Inspected review routes, controller, shared CRUD factory, models and existing authentication. No prior checkpoint.
Implementation: owner-scoped writes with an admin exception, strict review mutation fields, tour checks, result-based Mongoose post hooks and transactional rating updates. Work is in server/controllers/reviewController.js, server/routes/reviewRoutes.js, server/models/reviewModel.js and server/package.json.
Completed: added server/tests/reviews.test.js and npm --prefix server run test:reviews. Three HTTP scenario groups passed using Express, JWT, Mongoose 8.24.4 and in-process storage/session mocks. Backend syntax passed. Frontend lint exited 0 with five existing warnings and the production build passed. Read-only requests through Vite confirmed both home/detail entry points, nine listed tours with all departures in 2027 and a matching detail with six reviews. Inspected the application diff and new files; no dependency or lockfile changes.
Limitations: mock tests exercise session propagation, not MongoDB commit/retry/rollback. Review writes require a transaction-capable MongoDB deployment. A future independent integration check can use a disposable replica set for concurrent writes and rollback. No Atlas mutations, seed runs, commits or pushes were requested or performed. Stop here pending approval for another bundle.

## NAT-B2 — Stripe booking fulfillment

Scope: NAT-004, NAT-005, NAT-006 and payment regression tests from NAT-036. Read original audit and Bundle 1 checkpoint; initial main at baa417c with uncommitted Bundle 1 files. Implemented immutable user/tour/price metadata, awaited majority-write upsert, index gate and manual sparse unique index rollout. Migration reference: docs/booking-index.md. Completed and verified. Payment files: server/controllers/bookingController.js, server/models/bookingModel.js, server/utils/stripeClient.js, server/tests/payments.test.js and the test:payments script in server/package.json. Existing Bundle 1 changes were preserved.
Validation: 10/10 isolated payment tests passed (offline Stripe SDK signatures; mocked Checkout API and MongoDB storage), Bundle 1 review suite passed (three scenarios plus parent). All 27 backend JS files passed syntax checks. Frontend lint passed with five existing warnings; production build passed. Read-only GETs through the running local frontend confirmed nine distinct tours, all nine detail responses, and 27 departures in 2027. Reviewed diff and untracked file inventory; no dependency or credential changes.
Rollout pending separate approval: rehearse docs/booking-index.md on a disposable database, verify actual MongoDB uniqueness/retry behavior with Stripe test-mode deliveries, then arrange an approved migration. No index migration applied to Atlas, no payment or email sent, no commit/push. Bundle 2 complete; stop before Bundle 3.

## NAT-B3 — Security and browser sessions (complete for approved scope)
Checkpoint commit 2717329 contains only reviewed Bundle 1/2 files. Initial npm audit: root 2 critical, backend 5 high/3 moderate, client 2 high. Requested explicit approval for server Multer 2.5.0 and Nodemailer 10.6.1. Implementing upload bounds, same-origin browser mutations, cookies, auth endpoint limits, response allowlists, admin restrictions and security regressions. Previous integration checks remain outstanding.

Implemented NAT-008 to NAT-014, auth portion of NAT-028, security cases from NAT-036. Files: server/app.js, middleware/browserSecurity.js, utils/imageUpload.js, controllers/{auth,tour,user}Controller.js, models/{tour,user}Model.js, routes/{user,booking}Routes.js; client/src/{App.jsx,components/Navbar.jsx,context/AuthContext.jsx,pages/{Login,Signup,TourDetail}.jsx,services/{api,session}.js}; README.md; server/tests/security.test.js and client/tests/session.test.js. Decisions: POST mutations with custom header + exact Origin, HttpOnly SameSite=Lax cookie, legacy bearer verification, process-local rate limits, allowlisted user output and admin fields. Reset requests acknowledge before lookup/SMTP (in-process delivery).
Passed: backend syntax; 20 backend TAP passes including parent suites (5 new security scenarios, 3 Bundle 1 scenarios, 10 payment tests), 3 client session tests, frontend lint (3 warnings), Vite production build. Live read-only checks through frontend proxy: 9 tours, 9 matching details, 27 departures all 2027 and guide field allowlist. Git diff reviewed; Bundle 3 uncommitted.
At the pre-approval checkpoint, NAT-007 installation was pending. npm registry latest checked: Multer 2.5.0 and Nodemailer 10.6.1 support local Node 20.20.2. The installed versions at that checkpoint were 1.4.5-lts.2 and 6.10.1. Sources: npm registry and upstream GitHub security advisories. No packages installed or lockfile edits. After approval: install only proposed server packages; align Node engine floor, inspect lock diff, repeat audits, tests and offline mail composition check. Existing Stripe/Atlas and replica-set integration checks remain open. Browser HTTPS sign-in/logout and SMTP delivery not verified. No remote push.

### Approved dependency upgrades and final verification

On 2026-11-24, verified both exact releases in npm before installing. Multer 2.5.0 requires Node >=10.16.0 and Nodemailer 10.6.1 requires Node >=20.0.0. Node 20.20.2 satisfies both. Compared the affected ranges in the [Multer advisory](https://github.com/expressjs/multer/security/advisories/GHSA-4pg4-qvpc-4q3h) and [Nodemailer advisory](https://github.com/nodemailer/nodemailer/security/advisories/GHSA-rcmh-qjqh-p98v). Pinned the approved versions in server/package.json and server/package-lock.json, raised the declared backend Node floor to 20, and documented the full-stack Vite floor in README.md. No other existing package version changed. The final server audit lists neither upgraded package.

Verified on the developer machine:

- All Bundle 1–3 tests passed with `node --test server/tests/*.test.js client/tests/*.test.js`. TAP counted 25 passes, including two parent groups. Zero failures or skips.
- New checks in server/tests/dependency-compat.test.js exercised actual HTTP multipart parsing, Sharp resizing to 500×500 for an avatar and 2000×1333 for a cover and two gallery images, and Nodemailer MIME composition for welcome and reset messages. File writes were captured in memory, and mail used the in-memory stream transport. Existing regression tests used isolated model/payment doubles and offline Stripe signature checks.
- Read-only GETs through the running Vite proxy returned nine distinct tours, nine matching detail records, matching departure arrays, exactly 27 dates in 2027, and only approved public guide fields.
- All 31 backend JavaScript files passed node --check. Client lint exited 0 with three warnings in AuthContext.jsx, Footer.jsx and Home.jsx. The Vite production build passed.
- Inspected changes against the local Bundle 1/2 checkpoint 2717329, the new file inventory and the server lockfile. Bundle 3 stays uncommitted.

### Remaining npm audit findings

Counts are affected package entries. Root has 2 critical. Server has 4 high and 3 moderate. Client has 2 high. Critical/high dependency paths, practical exposure, candidate fixes and all advisory IDs follow. These assessments are based on the code and advisories.

| Path | Exposure in Natours | Candidate fix | Advisories |
| --- | --- | --- | --- |
| Root concurrently 9.2.4 → shell-quote 1.9.0 (both critical) | Command injection when quoting untrusted tokens. The dev script supplies two fixed commands. No application request supplies command arguments. | Select a compatible concurrently release that permits shell-quote 1.11.0+ or validate a scoped npm override. The installed parent pins 1.9.0 exactly. | GHSA-pqg4-j6r4-53mv |
| Server Express 4.22.3 → body-parser 1.20.8 (high) | Compressed input can cause denial of service. Public JSON, form and raw webhook parsing are in use. A parsed-body size cap alone is insufficient. | Resolve 1.20.9+ in the supported 1.20.x line and retest normal JSON and signed raw webhooks. Prioritize this path. | GHSA-27r3-jxmh-p828 |
| Server Mongoose 8.24.4 (high) | Inherited properties in hydration/merge can affect availability and shared schema state. Connection-level sanitizeFilter, discriminators and dynamic virtual names have separate findings. The project uses static virtual names and no discriminators or connection-level sanitizeFilter. | Patch to 8.24.7+ in 8.x, rerun review/payment regressions and validate real database behavior on a disposable replica set. | GHSA-gg4r-jv3p-qx3c, GHSA-wr5m-5jph-8m96, GHSA-8332-j7wj-wjw4, GHSA-6972-9mcm-vhwj |
| Server Sharp 0.33.5 (high) | Native libvips, libheif and librsvg advisories affect image decoding. The authenticated JPEG/PNG/WebP allowlist excludes the reported GIF/TIFF/VIPS, HEIF and SVG formats. | Validate 0.35.5+ and its native libraries on the deployment platform. The 0.35.5 Node floor is 20.9.0. | GHSA-f88m-g3jw-g9cj, GHSA-rgj7-g3m4-5g8c, GHSA-wq5f-xc86-pv6w |
| Server and client Axios 1.20.0 → follow-redirects 1.16.0 (high in both) | Header handling across Node redirects can leak credentials. The SPA uses the browser adapter. No server application source imports Axios. | Refresh both lockfiles to follow-redirects 1.16.2+ in the compatible 1.x line. | GHSA-q3jh-wrc6-jgq8, GHSA-8r9p-f939-6h3c, GHSA-mrwp-f3q8-3g9p |
| Client Vite 8.3.2 (high) | Dev-server file exposure can apply on macOS. Other findings cover editor launches, Windows-specific behavior, custom middleware and partial file reads. The config uses a local proxy with standard plugins. Serving only static build output avoids deploying the dev server. | Patch to 8.3.3+ in 8.x, then retest dev proxy and build. 8.3.3 supports the current Node runtime. | GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw, GHSA-587h-7wmj-h5pm, GHSA-9jrq-w75r-8gcw, GHSA-rq7h-c2jc-7f22, GHSA-vfpm-58rq-9qcg |

Moderate backend entries are minimatch, nodemon (inherited), and qs. Additional dependency changes require approval.

Outstanding integration checks remain production HTTPS session behavior behind the intended proxy, real SMTP delivery, MongoDB transaction rollback/concurrency on a disposable replica set, and Stripe test-mode replay after a separately approved booking index rehearsal. No Atlas writes, index changes, seed import, payment, SMTP delivery or remote push were performed. Stop after Bundle 3 pending new authorization.

## NAT-B3.1 — Final dependency remediation (complete)

Local Bundle 3 checkpoint d8bfcd8 contains the 25 reviewed source, test, documentation and package files. Baseline npm audits reproduced 2 critical root entries, 4 high and 3 moderate server entries and 2 high client entries. Verified exact versions, advisory ranges and engines using npm registry metadata and the upstream Sharp changelog. Node 20.20.2, npm 10.8.2. Resolved the public Express parser first. Compared nodemon's actual CommonJS minimatch call and seven regular watch patterns on 10.2.6 and 11.0.9 before applying a nodemon-only override. Concurrently 9.2.5 pins the patched shell-quote directly. Read-only preflight confirmed all existing auto-managed Atlas collections and indexes were already present, and Booking has automatic indexing disabled. The final diff covers only the three manifests and lockfiles, the runtime note in README.md, and this checkpoint.

### Installed versions and decisions

| Scope | Before | After |
| --- | --- | --- |
| Express body parsing | body-parser 1.20.8, qs 6.16.0 | 1.20.9, 6.16.2 within Express 4.22.3 ranges |
| Backend models | mongoose 8.24.4 | 8.24.7, with required mquery 5.0.1 |
| Image decoding | sharp 0.33.5 | 0.35.5 with native libvips 8.18.7 on this Mac |
| Root launcher | concurrently 9.2.4, shell-quote 1.9.0 | 9.2.5, 1.12.0 |
| Browser development server | vite 8.3.2 | 8.3.3 |
| Axios redirects in server and client | follow-redirects 1.16.0 | 1.16.3 in both |
| Server watcher | nodemon 3.1.14, minimatch 10.2.6 | nodemon 3.1.14 with a scoped minimatch 11.0.9 override |

Sharp raises the server Node floor to 20.9 on 20.x. The watcher dependency supports 20.x and 22+. The documented full-stack floor is 20.19 on 20.x or 22.12+. The existing CommonJS image pipeline uses supported constructor, metadata, resize and JPEG APIs. [Sharp breaking changes](https://sharp.pixelplumbing.com/changelog/v0.35.0/). Remove the scoped override once an upstream nodemon release declares a patched minimatch range and the watch test passes without it.

### Final verification on 2026-11-24

- Root, server and client npm audits all exited 0 with zero findings at every severity. All three lockfiles also passed clean npm ci installs in fresh temporary directories with lifecycle scripts disabled.
- All Bundle 1–3 tests passed on the final installed tree (25 TAP passes including two parent groups, zero failures or skips). Review authorization, rating hooks, and booking replay/write-failure tests used isolated database doubles. Stripe signatures and email composition ran offline.
- Actual Express routes accepted plain and gzip JSON. The Stripe webhook returned 200 for a signed, whitespace-preserving raw body and 400 for the same JSON reserialized under that signature. This used a synthetic event and the real SDK signature implementation.
- Valid uploads used real Multer and Sharp for a 500×500 avatar and 2000×1333 cover/gallery JPEGs. Invalid content, truncated image data, excess size and excess file count were rejected. The tests intercepted filesystem writes.
- Real root npm run dev scripts launched concurrently, nodemon and Vite in a disposable copy with a stubbed database connection and separate loopback ports. Vite served the SPA entry and proxied Express health. Creating a watched JavaScript fixture restarted the API, and proxied health recovered.
- Separate live read-only requests through the actual frontend proxy returned nine distinct tours, nine matching details and 27 matching departures in 2027. No Atlas record or index changes, seed import, payment or real email.
- All 31 server JavaScript files passed syntax checks. Client lint exited 0 with three prior warnings (AuthContext, Footer, Home). Production build passed on Vite 8.3.3. Final git diff --check passed. Bundle 3.1 edits are uncommitted and no remote push occurred.
- Clean server installation still emits pre-existing deprecation warnings for crypto, xss-clean, formidable, querystring, superagent and sib-api-v3-sdk. None appeared in the final npm advisory counts.

Outstanding integration work remains production HTTPS sessions/proxying, authorized SMTP delivery, disposable replica-set transaction rollback/concurrency, and Stripe test-mode replay after the booking-index rehearsal. Stop after Bundle 3.1 pending further approval.
