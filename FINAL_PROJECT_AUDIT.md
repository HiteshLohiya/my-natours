# Final Natours MERN project audit

> **Follow-up, 28 November 2026 — NAT-FCP-20261128:** The owner restored Atlas access and authorized NAT-AUD-001–004. Those fixes are now implemented; current read-only catalog/Atlas verification succeeds. See [the patch policy, test results and GitHub credential scan](docs/auth-correctness.md) and [updated status](docs/audit-status.md). The original audit below is retained as a dated baseline: its startup blocker and four open code findings are superseded by this follow-up. Fresh real-database integration confirmation remains blocked by a missing local mongod; NAT-AUD-005 and external operations remain deferred. No Atlas data/index or provider configuration changes were made.

**Audit ID:** NAT-AUDIT-20261128 · **Date:** 28 November 2026 (IST)
**Scope:** Current checkout at `272ad12`, including pre-existing uncommitted documentation/config-example files. Read-only audit; no implementation.
**Verdict:** A substantial, interview-discussable MERN project, but **not yet ready for a dependable end-to-end interview demonstration or production release**. Restore database connectivity, address the four P1 code findings below, and obtain fresh full integration evidence. Payments and email must remain described as incomplete integrations until their separate acceptance checks pass.

## 1. Executive summary

The six bundles materially improved authorization, payment idempotency, cookie sessions, query validation, history preservation, testing, and deployment structure. The core architecture is appropriate for a portfolio application. There is no evidence supporting a rewrite, microservices, reservation inventory, or enterprise infrastructure as prerequisites for interviews.

Fresh verification found:

- Backend syntax: **40 files passed**. Frontend lint: **passed without diagnostics**. Production Vite build: **passed**.
- Existing automated suite with local sockets permitted: **34 passes, zero failures, three skipped integration groups**; TAP counts include parent tests. This is not the earlier reported 48-pass full integration result.
- Root, server, and client **npm audits each returned zero vulnerabilities**. Installed versions matched their lockfile entries; manifest dependency declarations matched lockfile roots. No dependency installation or upgrade occurred.
- The requested development launcher was started using the existing environment. **Vite started; the backend failed before listening**. A separate read-only native-driver attempt confirmed `MongoServerSelectionError`, with `MongoNetworkError` and TLS alert **80** on all three discovered Atlas servers. The exact underlying network/Atlas cause remains undetermined.
- Consequently, the actual frontend's catalog/session requests returned **502** through Vite; live catalog smoke failed `502 !== 200`. Fresh Atlas index inspection, live nine-tour/27-date parity, and database-backed authenticated workflows were blocked.
- Installed Chrome verified the running frontend's failure states and navigation. Separately, an actual production Express static server plus **intercepted GET fixture responses** rendered the catalog and all nine detail pages at **320, 375, and 1280 px**: 30 page/viewport checks, no horizontal overflow, no uncaught JavaScript errors, and no unexpected failed assets. These fixture checks do not verify MongoDB or API query execution.
- Five newly recorded code findings: **four Medium P1 issues** involving bcrypt password length, concurrent reset consumption, password-change revocation timing, and incorrect next-departure display; **one Low P2 issue** involving orphan avatar files. No new Critical or High code vulnerability was confirmed.
- Stripe and SMTP environment fields are present, but key/credential fields contain **obvious placeholders**. Mere presence is not working configuration. Checkout is effectively disabled. No provider call was made.

All audit-started service/browser processes were stopped. The original tracked/untracked source files and private configuration were hash-checked and unchanged. The report is the only new nonignored workspace file. The required build regenerated the already-existing ignored `client/dist` output.

### Evidence boundaries

`TASK_PROGRESS.md`, `docs/audit-status.md`, all existing runbooks, frontend/backend source, schemas, routes, middleware, utilities, fixtures, manifests/lockfiles, tests/helpers, CI, and deployment documentation were reviewed. The older standalone original audit report was **not present** in the working tree, available Git file history, or supplied attachments. The 42 original issue identities below come from `docs/audit-status.md`; Bundle 3–6 request attachments and checkpoints provide additional scope. Thus, this reassesses all 42 recorded IDs, but cannot certify fidelity to unavailable original prose.

Prior November 24–25 test/index observations are explicitly historical evidence, not fresh successful checks. No inferred current Atlas count, index state, SMTP deliverability, or hosted CI result is presented as verified.

## 2. Architecture and maintainability

| Layer | Current implementation | Assessment |
|---|---|---|
| Workspace | Root npm scripts orchestrate separately locked `server` and `client` packages | Simple and suitable; three lockfiles are consistent with their manifests |
| Browser | React 19, React Router 7, Vite 8, Tailwind 4, Axios | Components/pages are reasonably scoped; no unnecessary global state framework |
| Session state | `client/src/services/session.js`, external store through `useSyncExternalStore`, context facade | Revision guards prevent late restore/401 responses replacing a newer session |
| Requests | Shared Axios instance, 15-second timeout, `useResource` and `useAction` cancellation | Appropriate protection against stale route results; cancellation does not reverse committed server writes |
| HTTP server | Express 4 middleware, route/controller separation, small CRUD/query helpers | Appropriate size; allowlists carry more security significance than generic abstraction |
| Persistence | Mongoose 8 over MongoDB: User, Tour, Review, Booking | Relationships and historical lifecycle are explicit; actual integrity depends on installed indexes |
| Reviews | Owner/admin authorization and transaction-bound rating recomputation | Transaction complexity is justified by the aggregate invariant |
| Payments | Stripe Checkout quote metadata, raw signed webhook, awaited majority upsert and unique session key | Sensible single-purchase design; externally incomplete and migration-gated |
| Email/uploads | Nodemailer, bounded welcome work, Multer memory limits, Sharp decoding | Suitable local design; best-effort email and filesystem lifecycle have stated limits |
| Deployment | Same-origin production SPA/API/images, external HTTPS proxy, liveness/readiness, graceful shutdown | Local scaffolding exists; external deployment is not verified |
| Verification | Node tests, offline doubles, optional real replica-set/TLS browser fixtures, GitHub workflow | Meaningful coverage, but default success can include skipped critical integrations |

The index gates, session revisions, archival behavior, and transactional review updates are reasonable responses to identified defects. No confirmed evidence shows that these changes require architectural simplification. Their main maintenance cost is the operational knowledge needed to provision indexes and run integration fixtures. Remaining commented explanations are cosmetic, not a reason for another cleanup bundle.

## 3. Functionality verification matrix

Status describes the current feature, with the method and its limit in the same row. An isolated passing unit/HTTP test does not override a blocked configured application.

| Feature | Classification | Fresh evidence / remaining blocker |
|---|---|---|
| Dependency resolution and installed packages | Working and verified | Three manifest/lock roots agree; installed version checks found no mismatches/nonoptional omissions |
| Frontend lint and production compilation | Working and verified | Clean lint; 1,969 modules transformed; JS 363.97 kB / 114.51 kB gzip |
| Development frontend startup | Working and verified | Vite served port 5173 using existing config |
| Configured backend startup | Blocked by configuration or migration | Atlas TLS handshake/server selection fails before API listen; not an index-gate diagnosis |
| Catalog list | Blocked by configuration or migration | Real local request 502; fixture-backed Chrome renders nine cards correctly |
| Name/location search, difficulty, sorting | Implemented but unverified | Typed server query, escaped regex and stable sort reviewed; real DB integration group skipped |
| Catalog pagination | Implemented but unverified | 12+1 fixed-page query and controls reviewed; actual database paging not rerun |
| Tour detail by ID and slug | Blocked by configuration or migration | Actual API unavailable; nine fixture detail routes render at all three widths |
| Next-departure information | Broken | Four fixture-backed pages display a later date; NAT-AUD-004 |
| Canonical nine tours / 27 dates | Working with limitations | All nine fixture records have three valid 2027 timestamps; current Atlas/API parity blocked |
| Tour images/gallery | Working with limitations | Actual production static assets loaded in fixture browser; guide/user upload lifecycle not fully exercised |
| Public guide/author privacy | Working with limitations | Projections/transforms reviewed; security response allowlist tests pass; live populated data unverified |
| Signup and mass-assignment restrictions | Implemented but unverified | Real HTTP with isolated users proves response handling and role filtering; persisted signup/browser test skipped |
| Login and session restoration | Working with limitations | Cookie/invalid-token HTTP tests and five client session tests pass; real account login blocked; NAT-AUD-001 applies |
| Logout | Working with limitations | Clears correct cookie; failed client logout preserves user; previously copied JWT still usable per NAT-012 |
| Protected routes / outage handling | Working and verified | Chrome shows session verification retry state for `/me` and `/my-bookings` during outage |
| Profile name/email updates | Implemented but unverified | Allowlist and validators reviewed; real saved-account workflow skipped |
| Avatar format/size/resize | Working with limitations | Actual multipart+Sharp tests pass; failed update can leak an unreferenced file (NAT-AUD-005) |
| Password change | Working with limitations | Hashing/save path reviewed; client adoption tested; revocation timing defect NAT-AUD-003 |
| Forgot-password acknowledgement | Working and verified | Generic known/unknown replies and failure cleanup tests pass using offline delivery |
| Delivered recovery email | Blocked by configuration or migration | SMTP credentials are placeholders; no mail sent |
| Reset-password completion | Working with limitations | Page renders, hashing/token path reviewed; concurrent token-use defect NAT-AUD-002; full DB flow skipped |
| Welcome email | Blocked by configuration or migration | Offline MIME/escaping passes; placeholders and unverified delivery; signup need not wait |
| Review ownership/forgery/roles | Working and verified | Real Express/JWT with isolated storage checks owner, other user, admin, guide, forged author/tour |
| Review create/edit/delete and rating atomicity | Implemented but unverified | Session propagation/hooks pass with doubles; actual commit/retry/rollback/concurrency suite skipped |
| Review UI, own review across pages | Implemented but unverified | Code reviewed; actual authenticated browser suite skipped; guest fixture display works |
| Purchase history, repeat purchases, stored prices | Implemented but unverified | Owner-scoped fixed projection and 10+1 paging reviewed; actual DB/browser assertions skipped |
| Legacy/hidden-tour history fallback | Implemented but unverified | Neutral fallback exists; fresh real DB population behavior not verified |
| Distinct purchased-tour API | Implemented but unverified | Owner Booking.distinct plus visible Tour.find reviewed; no live purchase reads |
| Checkout creation | Blocked by configuration or migration | Effective opt-in false; placeholder Stripe key/secret; current index unknown |
| Webhook signatures and failure semantics | Working with limitations | Offline SDK signatures, await-before-ack, retryable storage failures pass; no provider delivery |
| Webhook deduplication in MongoDB | Implemented but unverified | Concurrent storage-double tests pass; fresh real unique-index/replay group skipped; Atlas index unknown |
| Admin/lead-guide tour create and rename | Blocked by configuration or migration | Guard requires full unique slug index; last saved inventory lacked it; current state inaccessible |
| Tour PATCH/discount/concurrent edit | Implemented but unverified | Hydrated validation, optimistic versioning and image cleanup reviewed; real route/DB suite skipped |
| Tour archival / user deactivation | Implemented but unverified | Soft lifecycle reviewed; live/disposable persisted workflows not rerun |
| Admin user updates | Working and verified | HTTP checks reject credential fields and ordinary-user role changes; allowlisted admin update succeeds with doubles |
| Manual booking writes/history retention | Implemented but unverified | Parent/price checks and Stripe-row edit restrictions reviewed; real DB tests skipped |
| Tour stats, geospatial reads, monthly plan | Implemented but unverified | Visibility and UTC half-open boundaries reviewed; DB assertions skipped |
| Responsive guest layout | Working and verified | Actual outage UI plus 30 fixture production page checks at 320/375/1280; screenshots inspected |
| Keyboard/labels/navigation | Working with limitations | Guest menu Escape, named controls, route focus implementation reviewed; full signed-in workflow, screen reader and other browsers unverified |
| 404/direct frontend navigation | Working with limitations | Vite route views and production fixture tour deep links render; full configured production entry skipped |
| Security headers / production assets | Working with limitations | Actual production fixture serves assets with Helmet; intended public TLS/proxy not tested |
| Health/readiness | Working with limitations | Disconnected/draining readiness 503, liveness 200 in HTTP tests; connected ping not rerun |
| Graceful production lifecycle | Implemented but unverified | Source reviewed; production start/SIGTERM/disconnect integration skipped |
| Local-only transactional importer | Working with limitations | Offline validation/target guards pass; no importer run; real transaction rollback test skipped |
| Hosted CI | Implemented but unverified | Workflow reviewed; no hosted run evidence available |
| Departure selection, quantities, seat holds/capacity | Intentionally deferred | NAT-029 explicitly excluded; current purchase is one explorer without a chosen departure |

## 4. Reassessment of the original 42 findings

“Fully resolved and verified” is limited to the original defect and the stated independent test; it does not certify the whole surrounding feature. Integration-dependent issues remain unverified where only older completion claims exist.

| Original ID / issue | Current classification | Independent evidence and qualification |
|---|---|---|
| NAT-001 Other user's review mutation | Fully resolved and verified | `reviews.test.js`: other user PATCH/DELETE 404; owner/admin paths succeed |
| NAT-002 Forged review author/parent | Fully resolved and verified | Server binds identity; mismatched author/nested tour rejected; tests pass |
| NAT-003 Review hooks reran queries / ratings | Implemented but not independently verified | Result-based hooks and session propagation verified; real atomicity/concurrency group skipped |
| NAT-004 Premature webhook acknowledgement | Fully resolved and verified | `payments.test.js`: delayed write holds response; failed write 503; retry succeeds, using storage doubles |
| NAT-005 Duplicate payment bookings | Partially resolved | Scoped upsert and duplicate recheck pass with doubles; actual unique index and Mongo replay not freshly verified; historical Atlas migration pending |
| NAT-006 Booking ownership by email | Fully resolved and verified | Immutable authenticated ID and quoted cents metadata; changed email/catalog price test passes; hosted Checkout still unverified |
| NAT-007 Dependency advisories | Fully resolved and verified | Fresh npm audit: zero in each package tree; no claim of absence of all unknown vulnerabilities |
| NAT-008 Unbounded uploads | Fully resolved and verified | Actual multipart oversized/count/malformed image tests and real Sharp resize pass |
| NAT-009 CSRF controls | Fully resolved and verified | Custom header plus exact supplied Origin required; real HTTP rejects cross-origin/simple mutations |
| NAT-010 Public populated user data | Fully resolved and verified | Allowlisted guide/author selections and User JSON transform inspected; HTTP public/private field test passes; live populated fixture blocked |
| NAT-011 Mixed localStorage/cookie auth | Fully resolved and verified | Cookie authority, legacy storage removal and revision store reviewed; client and HTTP cookie tests pass; HTTPS real account session not rerun |
| NAT-012 Logout/old credentials | Partially resolved | Cookie removal and failure handling verified; no token revocation on logout; additional password invalidation window NAT-AUD-003 |
| NAT-013 Authentication abuse controls | Fully resolved and verified | Route/IP and normalized account limits and generic reset replies pass; single-process scope remains intentional |
| NAT-014 Admin hashing bypass | Fully resolved and verified | Credential keys rejected before query update; actual route tests pass |
| NAT-015 JSON tour PATCH crash | Implemented but not independently verified | Multipart resize guards handle no files; hydrated JSON update exists; actual write integration skipped |
| NAT-016 Frozen timestamps | Fully resolved and verified | Per-document Date.now defaults tested with separated creation times |
| NAT-017 Missing numeric/required validation | Fully resolved and verified | Offline schema tests cover required price, cent precision, duration/capacity; new password length defect is separate |
| NAT-018 PATCH upsert insertion | Fully resolved and verified | Ordinary factories/tour saves have no upsert; signed immutable fulfillment alone uses it; source verification; persisted missing-ID integration skipped |
| NAT-019 Slug/name divergence | Partially resolved | Slug regeneration/unique-index gate implemented; saved Atlas ordinary slug index blocks new/renamed slugs; current index inaccessible |
| NAT-020 Discount partial-update bypass | Implemented but not independently verified | Pre-validation compares both hydrated prices; optimistic concurrency configured; real competing-write test skipped |
| NAT-021 Hidden tours in aggregation | Implemented but not independently verified | Find/aggregate/geoNear filters inspected; full database visibility assertions skipped |
| NAT-022 Orphaned relationships | Implemented but not independently verified | Soft parents and manual parent checks present; no fresh Atlas orphan census or real lifecycle test |
| NAT-023 Malformed/unbounded list queries | Fully resolved and verified | Parser reviewed: original URL, duplicate rejection, typed field/operator allowlists, page≤10000 and limit≤100; live query execution unavailable |
| NAT-024 Missing Dec 31 in monthly plan | Implemented but not independently verified | UTC next-year exclusive boundary correct by source; real boundary fixture skipped |
| NAT-025 Lost error classification | Fully resolved and verified | Production normalization tests pass for model/JWT/body/duplicate/unknown errors and sent headers |
| NAT-026 Missing account/recovery/review destinations | Partially resolved | Actual route pages exist/render; persisted browser account/reset/review workflows skipped; reset defect remains |
| NAT-027 Stale detail/error state | Implemented but not independently verified | URL/attempt keyed resource and abort guards inspected; original delayed navigation browser regression not rerun |
| NAT-028 Timeout/auth failure recovery | Fully resolved and verified | Shared 15s Axios limit, revision-aware 401 handling; outage browser and five session tests pass |
| NAT-029 Reservation model | Deferred by design | Purchase/history code exists; departure selection, seat counts/holds and overbooking prevention explicitly deferred |
| NAT-030 Mobile navigation overflow | Fully resolved and verified | Guest browser checks and all fixture pages fit 320/375; signed-in layout remains a coverage limit |
| NAT-031 Labels and keyboard access | Partially resolved | Labels, live notices, main focus and menu semantics present; guest Escape verified; complete assistive/signed-in checks not rerun |
| NAT-032 Signup waits on mail | Fully resolved and verified | Response precedes separately caught/bounded welcome promise by source; offline HTTP signup passes; stalled real-account subtest skipped |
| NAT-033 HTML email interpolation | Fully resolved and verified | Offline MIME/template tests exercise escaped text/href and reject non-HTTP link |
| NAT-034 Excess query/render work | Implemented but not independently verified | Fixed projections, 12+1/10+1 paging and stable sorting inspected; fresh execution plans/real pagination blocked |
| NAT-035 Dead code/packages/lint | Fully resolved and verified | Removed legacy paths absent, imports reference-checked, lint/build pass; active xss-clean deprecation is optional debt |
| NAT-036 Tests and CI | Partially resolved | Meaningful suite exists and runnable tests pass; 3 integration groups skipped; hosted workflow unverified; new edge cases absent |
| NAT-037 Fragile config/provider dependency | Fully resolved and verified | Module-relative config and core validation tests pass; missing optional providers do not prevent startup; placeholders are not valid integration setup |
| NAT-038 Production routing/security | Implemented but not independently verified | Actual static production fixture/deep links/assets work; configured production entry/TLS browser integration skipped |
| NAT-039 Runtime mismatch | Fully resolved and verified | All manifests agree; installed Node 20.20.2 satisfies range; current build/tests pass; Node22/Linux not freshly run |
| NAT-040 DB lifecycle/readiness/shutdown | Implemented but not independently verified | Actual connection failure fails closed before listen; disconnected readiness HTTP test passes; successful startup/shutdown path skipped |
| NAT-041 Seed rehashing/partial import | Implemented but not independently verified | Offline prevalidation and loopback target guard pass; raw transactional inserts inspected; real rollback/hash-preservation group skipped |
| NAT-042 Fixture/live date mismatch | Partially resolved | Nine canonical tours, 27 valid 2027 timestamps and simple fixture date parity independently checked; current live parity blocked; no date correction made |

No original issue was dropped or classified as no longer applicable merely to improve completion totals.

## 5. Newly discovered bugs and regressions

IDs below are unique to this audit. “Confirmed” identifies observed isolated/runtime behavior, not a successful exploit against Atlas. Historical introduction is not assumed: the password behaviors may predate the bundles. The date bug is an interaction between retained array order and current UI assumptions. No source was changed.

### NAT-AUD-001 — Password suffix beyond 72 bytes does not participate in authentication

- **Severity / priority:** Medium / P1. **Type:** Confirmed authentication correctness bug.
- **Affected:** Signup, login, password change/reset; Unicode passwords can reach the byte limit with fewer than 72 characters.
- **References:** `server/models/userModel.js:28` (minimum only), `server/models/userModel.js:68` (bcrypt hash), `server/models/userModel.js:90` (compare); `client/src/services/passwords.js:1` (matching only).
- **Root cause:** bcryptjs 2.4.3's 72-byte input limit is not enforced at the application's password boundary. The accepted credential and the effective credential differ.
- **Reproduction:** In an offline probe, validate a real User with password `"A".repeat(72) + "first"`; hash with the installed bcrypt at cost 12; call the actual model `correctPassword` with `"A".repeat(72) + "second"`. Validation succeeds and comparison returns **true**.
- **Actual / expected:** Different suffix authenticates / reject unsupported password byte lengths consistently, or use a separately designed compatible hashing scheme.
- **Impact:** Users can believe a changed suffix changed their credential when it did not. This is not evidence that an unrelated arbitrary password authenticates.
- **Recommended fix:** Enforce a clear UTF-8 byte ceiling on new/set passwords in backend validation and explain it in the forms. Add ASCII/Unicode boundary and password-change checks; decide existing overlong-password compatibility explicitly. Avoid an ad hoc hash migration.
- **Effort:** 2–3 hours including focused verification. **Interview-ready requirement:** Yes.

### NAT-AUD-002 — Concurrent password resets can both consume one token

- **Severity / priority:** Medium / P1. **Type:** Confirmed controller/write-predicate defect; real MongoDB concurrency confirmation remains pending.
- **Affected:** Password recovery and the account's final password/session state.
- **References:** `server/controllers/authController.js:168` (read token/expiry), `server/controllers/authController.js:177` (mutate then save), `server/models/userModel.js:6` (no optimistic concurrency for scalar password updates).
- **Root cause:** Token validity is checked during a separate read. Saving the password/unsetting token uses only `_id` as the write predicate. Unsetting after the write prevents sequential reuse, but not two reads before either save.
- **Reproduction:** The temporary probe supplied two separately hydrated User documents behind a read barrier, then ran the actual reset controller and real Mongoose save hooks. Only the final collection update was intercepted. Both responses were **200**; both generated predicates contained **only `_id`**, with no token, expiry or version precondition.
- **Actual / expected:** Both requests can report success and the last write wins / at most one request atomically consumes a token. The loser should receive an invalid/used token response.
- **Impact:** Concurrent submissions or a race involving a leaked reset link can produce conflicting password changes and multiple successful reset sessions. A valid reset token is still required; this is not unauthenticated arbitrary account takeover.
- **Recommended fix:** Make reset-token/expiry consumption conditional at the persistence boundary while preserving password validation/hashing and atomicity. Add a real replica-set concurrent reset regression, including sequential reuse. Do not route plaintext passwords through ordinary query updates.
- **Effort:** 3–5 hours. **Interview-ready requirement:** Yes.

### NAT-AUD-003 — Password changes leave a short window of earlier JWTs valid

- **Severity / priority:** Medium / P1. **Type:** Confirmed revocation logic defect; overlaps the boundary of NAT-012 without duplicating logout's intentional limitation.
- **Affected:** Session invalidation after password change/reset.
- **References:** `server/models/userModel.js:79` (`Date.now() - 1000`), `server/models/userModel.js:97` (floor-to-second comparison), `server/controllers/authController.js:105` (authorization check).
- **Root cause:** Backdating the change timestamp by one second, then comparing integer JWT issue seconds with strict `<`, allows tokens issued shortly before the completed change. The vulnerable issuance interval can approach two seconds due to rounding; a surviving token remains accepted until another invalidation or expiry.
- **Reproduction:** With simulated completion at 2,000,500 ms, the stored change timestamp is 1,999,500 ms. The actual model's `changedPasswordAfter(1999)` returns **false**, although issue time 1,999 seconds precedes completion. Probe used no JWT secrets or stored accounts.
- **Actual / expected:** Some pre-change JWTs remain valid / previously issued sessions should be invalid after a successful password change, while the newly issued session works.
- **Impact:** Narrow race affecting stolen/parallel sessions. This is separate from retaining a copied JWT after ordinary logout.
- **Recommended fix:** Use a robust credential/session version or equivalent precise issuance/revocation design and test same-second changes. Simply changing `<` to `<=` risks invalidating the new token; removing backdating alone does not solve same-second ambiguity.
- **Effort:** 3–5 hours, shared with reset verification. **Interview-ready requirement:** Yes.

### NAT-AUD-004 — “Next date” is the first stored departure rather than the next departure

- **Severity / priority:** Medium / P1. **Type:** Confirmed UI/data interpretation bug.
- **Affected:** Catalog date preview and detail quick facts.
- **References:** `client/src/pages/TourDetail.jsx:62`, `client/src/pages/TourDetail.jsx:117`, `client/src/components/TourCard.jsx:11`; inputs in `server/dev-data/data/tours.json`.
- **Root cause:** Both components select `startDates[0]`. Canonical arrays intentionally preserve published ordering and are not all chronological. No future-date selection exists.
- **Reproduction:** Actual production React in Chrome received the unchanged fixtures through intercepted GETs. At the audit date all 2027 departures are future. Park Camper shows **August 2027**, although March 20 is earlier; Sports Lover shows **July** instead of March 18; Star Gazer shows **March** instead of January 30; Northern Lights shows **December** instead of January 16. All three viewport runs agree.
- **Actual / expected:** Later departures presented as next / earliest valid future departure, with an explicit no-upcoming-departures fallback. As time passes, the current code can also keep showing an already-past first date.
- **Impact:** Misleading core catalog information even with perfectly correct 27 timestamps. This is independent of the deferred reservation inventory model.
- **Recommended fix:** Share a small future-date selection/formatting helper without modifying stored date order. Verify unordered arrays, elapsed dates and no future departures.
- **Effort:** 1–2 hours. **Interview-ready requirement:** Yes.

### NAT-AUD-005 — Rejected profile updates retain newly written avatar files

- **Severity / priority:** Low / P2. **Type:** Confirmed filesystem lifecycle defect.
- **Affected:** Profile photo uploads and local storage usage.
- **References:** `server/controllers/userController.js:12` (write before update), `server/controllers/userController.js:38` (later validation/write), `server/routes/userRoutes.js:40` (middleware chain without image cleanup).
- **Root cause:** Avatar output is written before database validation. A rejected email/name/password-field update leaves no document referring to that file. Unlike tour images, this route has no cleanup handler. Successful replacements also retain old avatars.
- **Reproduction:** The actual resize middleware with a valid generated PNG called `writeFile`; a subsequent isolated update raised a synthetic ValidationError. The route has no cleanup path. The probe intercepted the filesystem; no project image was created.
- **Actual / expected:** Unreferenced file remains / clean up a newly created image after a known rejected update. Preserve files on ambiguous committed-write/network failure, as the tour path already considers.
- **Impact:** Gradual avoidable disk usage. Not demonstrated data corruption or a reason to add object storage.
- **Recommended fix:** Apply bounded rejected-write cleanup and decide conservative old-file retention separately.
- **Effort:** 1–2 hours. **Interview-ready requirement:** No; disclose/defer if necessary.

## 6. Security assessment

The security baseline is materially better than the original issue list. Server-side ownership/admin rules, authenticated immutable payment identity, mutation-origin/header checks, HttpOnly SameSite cookies, exact CORS origin, response projections, generic recovery acknowledgement, upload limits/actual decoding, authentication rate limits, and safe production error messages are present. The passing tests exercise important rejection paths instead of merely checking success responses.

No known dependency advisory was returned by fresh npm audits. This is an advisory database result, not proof against unknown or application-level vulnerabilities. `xss-clean` remains deprecated and in use; replacing it is optional maintenance. The fixed root launcher and scoped nodemon minimatch override do not require another dependency-remediation bundle at this time.

NAT-AUD-001–003 are the remaining confirmed authentication correctness weaknesses. Ordinary logout intentionally clears the browser cookie without revoking a copied JWT; backend authorization still checks active account and changed credentials. This limitation should be stated honestly during interviews; a Redis session store is not automatically required. If credential versions are introduced for NAT-AUD-003, evaluate logout semantics without broadening scope unnecessarily.

Rate limits are per-process, and welcome work is best effort. A single-process portfolio deployment can accept this. Distributed limits, durable mail queues, MFA, email verification, refresh-token infrastructure and enterprise threat monitoring are not necessary to finish the existing project.

Private environment values were read only for validation/presence/placeholder classification and connection use. No URI, password, JWT, reset URL, API key, customer record or provider secret is reproduced in this report. Recovery URLs are excluded from development API access logs; deployment logs still need the documented redaction.

## 7. Database correctness and index assessment

### Schema and consistency design

- **Users:** unique email declaration, lowercase email, password hashing on save, hidden credential/reset paths, safe public representation, soft deactivation. Account password/reset concurrency is the significant remaining schema/controller gap.
- **Tours:** numeric money/integer validation, discount pairing, derived slug, optimistic concurrency, archive/secret visibility, guide checks, price/rating and geospatial index declarations. Slug-changing writes fail closed until a full unique slug index exists.
- **Reviews:** one `(tour,user)` review via a required unique index; transaction-scoped write and aggregate summary; incrementing Tour `__v` forces same-summary concurrent writers to conflict. Actual production/replica-set retry and rollback behavior is not established by storage mocks.
- **Bookings:** immutable provider session key, purchase price snapshot, retained historical parents/rows, parent checks on manual writes, protected Stripe rows. Sparse unique session index is required for payment idempotency. Historical missing fields are deliberately tolerated for reads.

No current Atlas record census, orphan analysis, rating recomputation comparison, duplicate census, or index inventory succeeded in this audit because TLS failed before authentication/database operations. Do not interpret an inaccessible database as an empty one or as evidence of corruption.

### Saved Atlas inventory, not reverified now

`docs/atlas-migration-preparation.md` records the last successful inspection on **25 November 2026 at 21:53 IST**:

| Collection | Historical count | Historical indexes |
|---|---:|---|
| tours | 9 | `_id_`; unique `name_1`; `{price:1,ratingsAverage:-1}`; **nonunique** `slug_1`; startLocation 2dsphere |
| users | 20 | `_id_`; unique `email_1` |
| reviews | 60 | `_id_`; unique `{tour:1,user:1}` |
| bookings | 0 | `_id_` only; named unique Checkout Session index absent |

The saved two-index slug rehearsal is detailed and useful evidence: it preserved original BSON/index definitions, tested route writes/collisions/rollback, and retained `slug_1`. It is not a durable executable test in the current suite and was not rerun here. The old collMod conversion path and later named `uniq_tour_slug` path are alternatives; the newer runbook explains the reported lack of collMod permission. Avoid executing both plans or treating the older conversion description as current authorization.

Startup explicitly disables automatic index/collection creation and only inspects required baseline user/review constraints. No syncIndexes, migration, importer, or record write was run against Atlas.

### Performance

Projected fixed-size read models, stable tie-breakers on catalog/review/history, and one-extra-row pagination are appropriate. A nine-tour catalog does not justify search infrastructure or caching. General list queries have field/operator/limit bounds; deep offset pages and review population remain workload-dependent rather than demonstrated bottlenecks. The broad authenticated review list constructs a hidden-tour exclusion set, which is acceptable at this scale.

The saved purchase-history fixture improved documents examined from 1,218 to 11 with `{user:1,createdAt:-1,_id:-1}`. That is historical synthetic evidence, not current Atlas telemetry. Defer this index until real volume/latency justifies it. Review aggregation recalculates the affected tour's average rather than maintaining fragile incremental sums; the transaction cost is reasonable for this project.

## 8. Frontend and backend assessment

### Frontend

Pages, routes, auth state and request hooks form an understandable React application. Account/recovery/review/history destinations are present. Abort guards and revision tracking address common stale-state errors; the client does not retain JWTs in localStorage. Error states and retry controls render during a real API outage without a JavaScript crash. Guest navigation fits mobile widths and Escape closes the menu.

The successful fixture browser run used the actual compiled production assets and Express static/images. It intentionally supplied no populated guides or stored reviews, so it does not establish real review/guide layouts or authenticated interactions. Expected guest `/users/me` 401 responses generated browser console resource-error entries; no other fixture HTTP error or uncaught script error occurred. The actual Vite run instead recorded 502s for session/catalog/detail calls, consistently explained by the absent API listener.

The next-date bug should be fixed. Cross-browser, screen-reader, signed-in overflow, long/error-content accessibility and full keyboard workflows remain verification gaps. No accessibility conformance certification is claimed. Image lazy loading, route splitting, filter persistence and visual polish are optional; current build size is reasonable for a portfolio app.

### Backend/API

Protected mutations enforce role and identity; input list parsing avoids arbitrary operator/projection access. Common success/error statuses are coherent: create 201, mutation/read 200, deletion 204, invalid data 400, unauthenticated 401, forbidden 403, absent/scoped row 404, conflict 409, oversized payload 413 and unavailable providers/indexes 503. Webhooks preserve the signed raw body and await persistence before acknowledgement.

Archive/deactivation keeps history referentially meaningful. Ordinary updates do not upsert, while the narrowly scoped fulfillment path does. The monetary path uses safe integer cents at Stripe boundaries and stored purchase prices in history. New Checkout is opt-in; signing verification remains independent so outstanding payments can later be fulfilled. One completed event represents one purchase, not a departure reservation.

The server intentionally fails closed before advertising API liveness when its initial database connection fails. This audit observed that failure behavior, not successful healthy startup. Generic startup logging protects secrets but does not identify TLS failures; the separate sanitized driver probe supplied the concrete error. There is no evidence that application migrations or source changes would repair this connection.

## 9. Test results and coverage limitations

### Fresh command outcomes

| Check | Result |
|---|---|
| `npm run check:server` | Passed, 40 JS files |
| `npm run lint` | Passed, no diagnostics |
| `npm run build` | Passed on Node 20.20.2 / npm 10.8.2, Vite 8.3.3 |
| `npm test` with permitted local sockets | 34 passes / 0 failures / 3 skips; 37 TAP tests including parents |
| `npm run test:full` | Blocked immediately: `Error: Set NATOURS_TEST_MONGOD to the installed test tool.` |
| Three `npm audit --json` calls | Each succeeded, 0 total vulnerabilities |
| Installed version / manifest-lock consistency | No mismatches or missing nonoptional lockfile packages found |
| `npm ls --all --prefix client` | Succeeded; platform/optional dependencies need not all be installed |
| `npm run dev` | Frontend started; API startup failed at configured Atlas connection |
| `npm run smoke:catalog -- http://localhost:5173` | Failed: `502 !== 200` |
| Read-only native Atlas driver probe | Failed: TLS alert 80 / MongoServerSelectionError; no data/index result |
| Actual frontend Chrome | Mobile/desktop outage states, routes, menu Escape; no uncaught page errors |
| Production static + intercepted fixture Chrome | 30 page/viewport checks, nine cards, all nine details; no overflow or unexpected HTTP/asset errors |
| Offline additional probes | Password truncation, reset race/write predicate, revocation boundary and avatar cleanup defect reproduced |
| Final file/hash/whitespace checks | Baseline source/config unchanged; `git diff --check` passed |

Initial attempts inside the restricted sandbox produced loopback `listen EPERM` failures and npm DNS `ENOTFOUND`. Repeating with authorized network/local-listening access resolved those tool restrictions. They are not application regressions. The Atlas TLS error persisted after that retry and is the material startup blocker.

### What the tests actually prove

- `server/tests/reviews.test.js` runs real Express, JWT, Mongoose query/document middleware, but replaces storage and the transaction boundary. It verifies authorization, fields, query/session propagation and awaited summaries. It cannot prove commit, rollback or retry isolation.
- `server/tests/payments.test.js` uses actual Stripe SDK local signatures with a Map-based storage double and a mocked Checkout API. It exercises identity/amount validation, delay/failure acknowledgement and replay logic. Its “simultaneous deliveries” case is not a MongoDB unique-index test.
- `server/tests/security.test.js` uses actual HTTP middleware but substitutes users, queries and mail. It verifies cookie attributes, CSRF rejection, allowlists and rate limits, not database-backed login persistence.
- `dependency-compat.test.js` exercises real Multer and Sharp and captures file writes. Mail uses Nodemailer stream composition. This genuinely validates decoding/MIME behavior, not disk permissions or SMTP delivery.
- `correctness.test.js` independently tests real schema validation/defaults, seed prevalidation, safe errors and mocked reset-delivery cleanup.
- Five client tests substitute the Axios adapter. They validate session-store transitions and stale-response handling; they do not mount React or execute browser cookies.
- Three skipped top-level groups are in `correctness-db.test.js`, `frontend-api.test.js`, and `production.test.js`. They contain the important real transaction/seed/slug/history/replay/connected lifecycle checks; the authenticated HTTPS browser workflow is nested in the skipped frontend API group.

No usable `mongod` executable was found on PATH or the inspected workspace/download/cache/tool/temp locations; `NATOURS_TEST_MONGOD` was unset. Existing Playwright Core and Chrome were available and reused, but cannot replace a transaction-capable database. No tool/dependency was downloaded or installed. Therefore persisted disposable accounts and the full authenticated browser suite could not be rerun under the no-install constraint. Prior full runs are historical reports only.

Coverage additions needed for the P1 findings are specific: bcrypt UTF-8 boundaries, concurrent reset token consumption, same-second credential revocation, and unordered/elapsed departure selection. The current suite's passing result does not cover these. Hosted Linux CI and Node22 behavior also remain unverified in this audit; no arbitrary coverage percentage is assigned.

## 10. Outstanding operational work

Operational IDs denote limitations/blockers, not newly proven code defects.

| ID / task | Current evidence | Necessity and disposition |
|---|---|---|
| OPS-01 Atlas connectivity | Config validation passes; all three Atlas servers fail TLS alert 80 before selection | **P0 operational blocker now:** necessary for every live persisted workflow. Check authorized network/IP access, cluster availability and TLS path; do not assume an IP-list cause or disable certificate checks |
| OPS-02 Disposable full-test tools | mongod unavailable/unset; full command fails closed | **P1 verification:** provide an approved existing compatible replica-set tool/test machine and rerun full suite. No production database substitution |
| OPS-03 Backup/restore evidence | Last preparation explicitly lacked accessible backup inventory and verified restore | Necessary before an approved data/index operation, **not** a prerequisite for read-only local catalog viewing. A practical recoverable backup suffices; enterprise backup infrastructure is unnecessary |
| OPS-04 Full unique tour slug | Last saved Atlas inventory had ordinary slug only; current inventory blocked | Necessary to enable existing tour creation/slug-changing writes. Catalog reads and slug-preserving edits do not need this rollout. Separate approval and fresh preflight required |
| OPS-05 Named sparse unique booking session index | Last saved inventory lacked it; model gates opening Checkout and fulfillment | Mandatory before accepting new/old Stripe fulfillment. Can remain deferred while Checkout remains disabled; never bypass the guard |
| OPS-06 Outstanding Stripe reconciliation | No provider ledger reviewed; historical zero local bookings proves nothing about provider sessions | Required before payment release if any sessions may have been issued; a read-only inventory can establish that none require correction. Do not build a general reconciliation system without evidence |
| OPS-07 Stripe test Checkout/webhook | Key/signing fields contain placeholders; no remote test and no current index verification | Necessary to claim existing payment workflow works end to end. Use later authorized test-mode account/database, approved URLs, single payment and replay; not executed in this audit |
| OPS-08 SMTP/reset delivery | EMAIL and BREVO login/password values are obvious placeholders; offline composition passes | Necessary for actual password recovery and delivered welcome email; signup itself works without welcome delivery. Supply valid private provider config and authorize a controlled recipient check later |
| OPS-09 Hosted CI | Workflow exists, no current hosted result | Important verification gap. Owner should obtain a green run after an authorized push; this audit neither commits nor pushes. A fresh local full run still has value |
| OPS-10 External deployment | No host/TLS/proxy/volume/secret/readiness evidence | Required only before hosting/public demo. Local interview demonstration does not require buying hosting or deploying externally |
| OPS-11 Optional history performance index | Historical synthetic benefit; historical Atlas ledger empty; no fresh telemetry | **P2 defer:** correctness does not require it |

**Exact service blocker:** `server/server.js:38` awaits Mongoose connection and does not reach `app.listen` at line 48. The launcher emits `Application startup failed. Check database connectivity and deployment configuration.` A native-driver retry with the same existing configuration reports `MongoServerSelectionError` caused by `MongoNetworkError`: `ssl3_read_bytes:tlsv1 alert internal error`, `SSL alert number 80`, on three server descriptions of type `Unknown`. No insecure TLS options were used. This establishes the failed stage and error, not the remote root cause. Vite's 502s are downstream consequences.

**Configuration specificity:** `server/config.env:17` and `:18` contain placeholder Stripe fields; `:21`, `:22`, `:30`, `:31` contain placeholder SMTP/Brevo credentials. Values are intentionally omitted. Both mail transport host/port forms are structurally populated. Checkout's effective opt-in is false; these fields must not be described as working integrations merely because they are nonempty. Production origin/proxy changes are future deployment configuration, not changes authorized by this audit.

## 11. Prioritized remaining work

### P0 — Must fix

**OPS-01 is a P0 operational availability blocker:** the configured API cannot start, so core catalog/account/review/history functionality cannot run. Restore authorized connectivity before a live demonstration. This is a High-impact availability limitation with a confirmed TLS failure and an unconfirmed remote root cause; it is not a proven source-code defect or permission to weaken TLS/change Atlas. Investigation estimate: 1–3 hours, excluding external wait. **No P0 code vulnerability or data-corruption defect was confirmed.** If real unpaid/duplicate/lost payment evidence is later found, reprioritize based on that evidence.

### P1 — Should fix / complete existing workflows

| Item | Essential outcome | Estimate |
|---|---|---:|
| NAT-AUD-001 | Password byte limit enforced consistently; compatibility decision recorded | 2–3 h |
| NAT-AUD-002 + NAT-AUD-003 | Atomic reset consumption and correct prior-session invalidation, with real concurrent/boundary checks | 5–8 h combined |
| NAT-AUD-004 | Correct next future date on cards/details without changing records | 1–2 h |
| OPS-02 | Full isolated test run including persisted account/review/history/payment replay and TLS browser checks | 2–4 h after tools are available |
| OPS-03 + OPS-04 | Recoverable backup evidence, approved slug-index rollout and read-only acceptance, if admin writes are demonstrated | 2–4 h operator time plus approval/backup wait |
| OPS-05 + OPS-06 + OPS-07 | Approved provider inventory, unique session index, Stripe test-mode Checkout + delivery + replay | 3–6 h if no legacy exceptions; larger reconciliation requires new evidence |
| OPS-08 | Valid SMTP configuration and later authorized delivery/reset acceptance | 1–2 h plus sender/provider wait |
| OPS-09 | Review a green hosted full verification run | 0.5–1 h operator time plus runner/approval wait |

The operational rows are acceptance work, not permission to execute migrations or provider operations. Payment/email rows are required to call those existing integrations functional; they can remain explicitly disabled/unverified for an interview discussion that does not claim otherwise.

### P2 — Optional improvements

NAT-AUD-005 avatar cleanup; measured purchase-history index; removal of active deprecated sanitizer after a focused compatibility review; wider browser/assistive-technology testing; image lazy loading/route splitting if measurements justify them; filter URL persistence; more granular credential-input 400 responses. Keep cleanup focused and do not repeat already-passing dependency remediation.

### P3 — Out of scope

Departure inventory, quantities, seat holds, expiry workers and late-payment reservation design (explicit NAT-029 deferral); enterprise backup subscriptions/infrastructure as a blanket prerequisite; distributed queues/limits, microservices, Kubernetes, Redis/session infrastructure without a demonstrated need; MFA/social auth; new admin dashboards, maps, reporting or booking features. External hosting is a separately chosen delivery task, not required merely to discuss the project in interviews.

## 12. Minimal P0/P1 plan and time to finish

1. **Restore a runnable baseline:** diagnose OPS-01 without changing records or weakening TLS; inspect actual current indexes/counts and run nine-tour/27-date API smoke after recovery. Arrange the existing isolated full-test tools on an authorized environment. Preserve the present source baseline.
2. **One focused correctness patch:** address NAT-AUD-001–004 together with narrow, meaningful boundary/concurrency/date regressions. Validate actual Mongoose writes on a disposable replica set and actual account flows in Chrome. No reservation architecture work.
3. **Demonstration acceptance:** rerun lint/syntax/build/audits/full suite, confirm zero skipped required integration groups, and obtain hosted CI evidence when authorized. Repeat nine-tour/27-date parity and desktop/mobile signed-in flows.
4. **Only for integrations being presented as complete:** arrange practical backup/restore evidence and separately approved index operations, provider session inventory, a controlled Stripe test Checkout/replay and SMTP reset receipt. Keep Checkout off until its prerequisites are met. No operation in this step was executed by this audit.

**Core code + runnable local interview verification:** approximately **11–20 focused engineering hours** (about 2–3 working days), excluding provider/network access and approvals. **Finishing all existing payment/email/admin operational acceptance as well:** approximately **18–33 hours total** (about 3–5 working days) if there are no legacy payment exceptions, plus external wait. These are planning ranges, not guarantees; TLS diagnosis, available tools and reconciliation evidence can change them. Production deployment time is separate and environment-dependent.

## 13. Readiness assessment

| Dimension | Assessment | Evidence and practical limit |
|---|---|---|
| Local development | **Currently blocked for full stack** | Frontend/build work; configured backend cannot connect to Atlas |
| Functional completeness in scope | **Broad implementation, incomplete acceptance** | Existing pages/workflows present; payments/mail not configured; admin index rollout pending; date/auth edge bugs |
| Security | **Improved baseline; focused fixes remain** | Passing ownership/CSRF/upload/privacy tests and zero advisories; password edge cases need correction |
| Database correctness | **Reasonable design, current state unverified** | Transactions/unique gates/historical retention reviewed; live inventory and fresh real transaction checks blocked |
| Maintainability | **Appropriate for an interview project** | Clear MERN layers and small shared helpers; operational runbooks detailed; no rewrite warranted |
| Test reliability | **Useful but conditional** | Offline tests pass; default suite skips important groups; previous full claims cannot replace fresh evidence |
| Production readiness | **Not ready** | Connectivity, valid providers, index/backup acceptance, public TLS/proxy/uploads and hosted CI not established |
| SDE interview discussion | **Suitable with honest limitations** | Strong examples of ownership, atomicity, idempotency, snapshots, query plans and liveness/readiness |
| SDE live demonstration | **Not ready today** | Catalog and protected workflows fail through the configured running stack; close P1 findings and rerun full acceptance |

A credible interview explanation should distinguish transaction atomicity from mocks, index declarations from deployed indexes, locally signed Stripe fixtures from provider delivery, offline MIME composition from received email, and one purchase from a capacity-managed reservation. Those distinctions improve the project narrative more than adding infrastructure.

## 14. Things that do not need further implementation work

- No new implementation bundle for dependency advisories: all three fresh audits are clean.
- No replacement of the MERN stack, state-management rewrite, microservices or database redesign.
- No repeated implementation of review ownership, immutable payment metadata, awaited webhook responses, CSRF controls, HttpOnly cookie restoration, admin field restrictions, HTML email escaping, timestamp defaults or generic error normalization; the audited original defects have direct source/test evidence.
- No reintroduction of removed rendered templates, Stripe.js wrapper, orphan starter assets or other already-removed packages.
- No rewrite of all 27 fixture dates: they are valid 2027 dates. Correct the UI's selection of the next date; verify live parity after connectivity returns.
- No automatic index synchronization, Atlas seeding, bulk reimport or record repair on the basis of this audit.
- No mandatory history performance index at the demonstrated current scale.
- No durable mail queue or distributed rate-limit store for the existing single-process portfolio scope.
- No departure-capacity/reservation system unless the owner separately changes the approved scope.
- No external deployment or paid infrastructure as a prerequisite for local interview readiness.

Some items above still require **verification** when blocked; “no further implementation” does not mean “all external acceptance complete.”

## 15. Audit integrity, evidence and handoff checkpoint

**Objective completed:** independent current-code audit and report, including blocked checks rather than silent omissions. Audit-specific persistence is in this report because the user permits no other new workspace file and no modification of `TASK_PROGRESS.md`.

Baseline Git state was:

```text
 M TASK_PROGRESS.md
?? docs/atlas-migration-preparation.md
?? server/config.env.example
```

A SHA-256 baseline covered **167 existing files, including tracked/untracked project files and the private configuration**. Final comparison found no changed/missing baseline file. The same pre-existing Git status remains, with only `?? FINAL_PROJECT_AUDIT.md` added. Git index was not changed; no commit/push/deployment occurred. `git diff --check` passed. The existing ignored production build was regenerated by the explicitly requested build; npm/Vite caches are generated tooling outputs rather than source/config edits. No new public image or test source was written.

Temporary logs/probes/screenshots are under `/private/tmp/natours-audit-20261128/`: `tests-network-enabled.log`, `tests-full.log`, three `audit-*.json` files, sanitized browser outputs, auth-probe evidence and screenshots. These temporary artifacts are not guaranteed to survive cleanup/reboot. The durable facts, exact blockers and next actions are preserved here; no secrets are needed to resume.

**Cleanup verified:** stopped the audit npm/concurrently/Vite/nodemon process group; temporary production fixture listener and both headless Chrome launches closed; driver clients closed. Final listener/process checks showed no audit service on 3000/5173 and no remaining audit launcher/browser-fixture process. No MongoDB server was started because none was available.

**Unresolved evidence to collect next, after approval as applicable:** fix the Atlas connection; current read-only index/count/catalog and relationship census; provide a disposable mongod environment and rerun the full suite; review/implement only NAT-AUD-001–004; obtain separate backup/index/provider/hosted CI acceptance evidence where those features are to be claimed complete. The original standalone audit prose also remains unavailable.

**Final verdict:** Stop implementation here. The project is close enough for a focused finishing pass, but the present configured application cannot support a reliable live SDE interview demonstration. Complete the bounded P0/P1 plan, clearly disclose intentionally deferred reservations and remaining provider acceptance, and avoid an enterprise expansion.
