# Final audit status

## Focused follow-up — 28 November 2026

See [focused correctness policy and verification](auth-correctness.md) for NAT-FCP-20261128. The Bundle 6 table/evidence below is historical; this section records the later independent audit and approved patch.

| Finding | Current status |
|---|---|
| NAT-AUD-001 | Implemented and verified for new passwords (72 UTF-8 bytes), versioned login rejection and explicit legacy login compatibility. Real DB suite pending tool availability. |
| NAT-AUD-002 | Token/expiry-conditioned document save; forced concurrent-read regression produces one success/one 400 while retaining hashing. Real MongoDB regression added but skipped. |
| NAT-AUD-003 | Credential version rotates on password writes; old/same-second JWTs rejected and new session accepted in regressions and isolated HTTPS browser. Versionless legacy accounts remain compatible until credential change. |
| NAT-AUD-004 | Shared earliest-upcoming helper, invalid/past/empty handling; all nine live tours checked at three widths and source dates unchanged. |
| NAT-AUD-005 | Deferred as instructed; avatar cleanup not changed. |
| OPS-01 Atlas connectivity | Resolved by owner's IP access-list change, independently reverified read-only: 9 tours and 27 exact dates; current index inventory matches the saved limitations. |

Latest default suite: 39 passes, zero failures, 4 database-group skips. Full replica-set/TLS regression command is blocked by unavailable/unset NATOURS_TEST_MONGOD. Syntax/lint/build and all 3 npm audits pass. Live tours and a private in-memory HTTPS auth browser pass. No Atlas writes, provider operations, dependency/config changes, commits or pushes. Current local Git history/working-tree credential inspection found no confirmed real secret; actual private env/node_modules exclusions work, with a documented future `.env.production` exclusion gap. User development services left running.

## Bundle 6 status (historical)

Verified means the stated behavior passed a local regression, read-only smoke check or dependency audit. Implemented means the code or workflow exists with a named verification gap. Migration-dependent means the implementation passed a disposable rehearsal and the target database still requires approval. Partial and deferred identify the remaining behavior explicitly. Evidence reflects Bundle 6 and the saved checks in TASK_PROGRESS.md.

| ID | Original issue | Status and evidence |
|---|---|---|
| NAT-001 | Another user's review could be changed | Verified. HTTP ownership tests cover owner, other user and admin. |
| NAT-002 | Review author and nested tour could be forged | Verified. The server binds the author and parent, rejects conflicts and restricts editable fields. |
| NAT-003 | Mongoose review hooks re-executed queries | Verified. Updates, deletes, concurrent writes and rollback preserve the rating summary on a real replica set. |
| NAT-004 | Webhook acknowledged before persistence | Verified locally. Delayed writes hold the response, failures are retryable and a signed HTTP replay persisted to MongoDB. Provider delivery is pending. |
| NAT-005 | Replays created duplicate bookings | Migration-dependent. Eight concurrent locally signed deliveries and a later replay produced one booking on the rehearsed unique index. Atlas rollout is pending. |
| NAT-006 | Booking owner depended on email | Verified locally. Checkout generation uses the authenticated immutable ID and a server quote. Changed email/price and invalid metadata tests passed. Stripe-hosted Checkout is pending. |
| NAT-007 | Published dependency advisories | Verified for the audited lockfiles. All three npm audits returned zero. The active xss-clean package remains deprecated. |
| NAT-008 | Uploads lacked memory and size limits | Verified. Multipart and real Sharp decoding tests cover limits, malformed inputs and valid images. |
| NAT-009 | Cookie mutations lacked CSRF controls | Verified. Matching origin and custom mutation header enforced. Cross-origin and simple mutations rejected. |
| NAT-010 | Public tour responses exposed user fields | Verified. Guide and review author projections are restricted in API and catalog checks. |
| NAT-011 | Mixed localStorage and cookie sessions | Verified. HttpOnly session restoration, failure handling and a real HTTPS browser reload passed. |
| NAT-012 | Logout and previously issued credentials | Partial. A successful HTTPS logout clears the cookie; a failed logout preserves UI state. Copied bearer tokens can still be valid until expiry or an account/password check rejects them. |
| NAT-013 | Broad authentication abuse controls | Verified per instance. Route/account-aware limits and generic recovery replies were tested. Multi-instance enforcement would require shared state. |
| NAT-014 | Admin updates bypassed hashing | Verified. Ordinary administrator updates reject credential fields; password changes use document saves. |
| NAT-015 | JSON tour PATCH crashed | Verified. JSON and partial multipart writes passed through actual routes. |
| NAT-016 | Frozen creation timestamps | Verified. Defaults evaluated for separately created documents. |
| NAT-017 | Incomplete numeric and required fields | Verified for the audited fields. Tests cover booking price, currency precision and positive integer duration/capacity. |
| NAT-018 | PATCH could insert a record | Verified. Ordinary missing-document updates return an error. Signed fulfillment alone retains its scoped upsert. |
| NAT-019 | Slug and tour name divergence | Migration-dependent. Disposable MongoDB tested the missing-index gate, dry-run conversion, successful rename and conflict. Atlas unique conversion remains pending. |
| NAT-020 | Partial updates bypassed discount validation | Verified. Document validation compares both prices and concurrent modifications conflict. |
| NAT-021 | Aggregations included secret tours | Verified. Public listings, aggregates and geo queries honor visibility and the protected admin plan retains its exception. |
| NAT-022 | Orphaned relationships | Verified for application writes. Parent validation, archival/deactivation and retained historical references were exercised. Existing Atlas data has no full orphan census. |
| NAT-023 | Unbounded or malformed query parameters | Verified. Model-specific filters, projections, pagination bounds and malformed requests have regression coverage. |
| NAT-024 | December 31 omitted from monthly plans | Verified with UTC year-boundary fixtures on MongoDB. |
| NAT-025 | Production errors lost their classification | Verified. HTTP status and safe response-body cases cover model, JWT, parsing and unknown errors. |
| NAT-026 | Missing account and recovery destinations | Verified. Browser exercised account and photo updates, password change/reset and review CRUD with isolated accounts. |
| NAT-027 | Stale tour results and persistent errors | Verified. Browser abandoned a delayed request, navigated to a different tour and successfully retried a temporary failure. |
| NAT-028 | Missing request timeout and auth recovery | Verified locally. Shared Axios timeout, session revisions, 401 recovery and failure/retry paths are in place. |
| NAT-029 | Incomplete reservation model | Partial; inventory deferred by decision. Individual purchases and historical prices verified. Departure selection, quantities, seat limits, holds and late-payment reconciliation are future work. Overbooking prevention is absent. |
| NAT-030 | Small-screen navigation overflow | Verified at 320 and 375 pixels for signed-in and guest navigation, plus the desktop Chrome workflow. |
| NAT-031 | Unlabeled controls and keyboard gaps | Verified in the audited Chrome workflows. Labels, accessible names, editor and route focus, and menu Escape behavior passed. Cross-browser and assistive-technology assessment remain open. |
| NAT-032 | Signup waited on welcome email | Verified. A stalled then rejected delivery left one account and a usable session. In-process delivery remains best effort. |
| NAT-033 | Unsafe HTML email interpolation | Verified offline. Nodemailer composition tests cover escaping, preserved links and plain-text alternatives. |
| NAT-034 | Excess query and rendering work | Verified locally. Projected/paginated endpoints and search across pages passed. A disposable execution plan measured the optional user/date index. Its Atlas rollout depends on actual workload. |
| NAT-035 | Legacy files, packages and lint debt | Verified. Removed unused rendered routes/templates and starter assets after reference checks. Removed unused packages, separated the auth hook and passed clean installation, lint and build. |
| NAT-036 | Missing regressions and CI | Implemented; suites verified locally. Unit, HTTP, real database, TLS browser and lifecycle tests run under one full command. The new hosted CI workflow awaits a repository run. |
| NAT-037 | Fragile config and startup dependency on Stripe | Verified. Relative-to-module loading, validation, missing provider behavior and process-only configuration are supported. Isolated startup tests use no real service credentials. |
| NAT-038 | Unspecified production routing/security headers | Verified locally. Real Express served the production build, direct frontend routes, API errors and images. Chrome exercised Secure cookies through a temporary HTTPS proxy. Deployment infrastructure awaits approval. |
| NAT-039 | Inconsistent runtime requirements | Verified on the developer Mac. All manifests share the Node range and clean lockfile installs/build/start passed. Linux CI uses a pinned Node 22 runtime. |
| NAT-040 | Health and shutdown ignored database lifecycle | Verified locally. Missing baseline indexes and connection failure exit nonzero before listen. Readiness reflects connectivity/drain, and SIGTERM closes HTTP and MongoDB. |
| NAT-041 | Seed rehashing and partial imports | Verified only on isolated loopback databases. Existing hashes survive, rollback leaves no partial insertions and a repeat import is refused. |
| NAT-042 | Seed dates differed from the live schedule | Verified by read-only live GETs. Nine listing IDs and both detail lookups matched all 27 fixture timestamps in 2027. |

## Final verification evidence

- Clean npm ci installs, production builds and the complete suite passed on this Mac on Node 20.20.2 and 22.23.5. Each run reported 48 TAP passes including parent groups, zero failures and zero skips. The GitHub-hosted Ubuntu runner has yet to execute this workflow.
- Real MongoDB 8.0.38 rehearsals covered concurrent review transactions, injected rollback, slug index conversion, booking index creation/removal, concurrent signed webhook replay and sparse uniqueness with legacy rows. On the purchase-history fixture, the same first 11 rows required examining 1,218 documents before the compound index and 11 documents and 11 index keys afterward.
- Chrome on the production build used a temporary HTTPS reverse proxy and real disposable accounts at 320, 375 and 1280 pixels. The suite verified secure cookie attributes, restore and logout, account/photo/password changes, reset links, review controls, purchase history and navigation. The proxy certificate was self-signed and trusted only for this fixture.
- The development and production launch commands passed smoke checks from a clean copy. Forty backend JavaScript files passed syntax checks; frontend lint produced no warnings. The lockfiles had zero npm audit findings. Live GETs through the existing frontend proxy confirmed nine tours, nine matching detail records by ID and slug, and all 27 exact 2027 departure timestamps.
- External SMTP, provider-originated Stripe Checkout and webhook delivery, and deployment infrastructure remain separate acceptance checks. See [external approvals](external-approvals.md).

## Interview discussion

A review and its aggregate rating must commit together, so the write uses a transaction. A payment retry represents the same purchase, so the database enforces uniqueness on the provider's immutable session ID. Purchase history records the price at purchase time even if the catalog changes later. A query plan can justify a read index while exposing its storage and write costs. Finally, process liveness and database readiness answer different questions for a load balancer.
