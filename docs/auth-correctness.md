# Focused correctness patch — NAT-FCP-20261128

Scope: NAT-AUD-001–004 from [the independent audit](../FINAL_PROJECT_AUDIT.md). Avatar cleanup (NAT-AUD-005), migrations, external providers and new features remain deferred.

## Password compatibility policy

New passwords at signup, password change and password reset must meet the existing minimum and contain **at most 72 UTF-8 bytes**. This is a byte limit, not a JavaScript string-length limit: 36 `é` characters or 18 four-byte emoji use 72 bytes. The backend validates before hashing; the frontend uses TextEncoder and explains the limit. Login/current-password inputs do not have a blanket UI maximum.

Existing bcrypt hashes cannot reveal whether their original password exceeded the limit. Accounts without `credentialVersion` therefore retain legacy bcrypt comparison semantics for login and current-password verification, including the old truncation behavior. Login does not rewrite the account or hash. An existing user can keep signing in and choose a new compliant password through the normal change/reset flow. After a password is set under this policy, a credential version is stored and overlong login/current-password inputs are rejected too, preventing an appended suffix from authenticating against a new 72-byte password. No silent truncation, normalization, forced reset, mass update or Atlas migration was performed.

The residual truncation behavior on untouched legacy accounts is an explicit compatibility tradeoff, not a claim that legacy hashes have changed. Changing/resetting the password retires that behavior for the account.

## Atomic reset and JWT invalidation

Reset still loads a document, sets the password and uses `save()`, so Mongoose required/confirmation/byte validation and bcrypt cost-12 hashing remain active. The final document update also requires the matching reset-token hash and an expiry later than the write-boundary timestamp (evaluated after hashing). Token removal, password hash and new credential version are written atomically. After one save consumes the token, another concurrent or sequential save cannot match; it returns the normal invalid/expired-token 400. A newer reset request also prevents an older request from saving. Validation failures do not consume the token. No transaction or extra service is required for this single-document invariant.

Every password write rotates a random `credentialVersion`. Newly issued JWTs carry the committed version, and protected requests compare it with the account. Previously issued versioned or versionless JWTs fail after a password change/reset, even when their `iat` seconds are identical to the new token. The new token contains the newly saved version and remains usable. Older accounts/sessions without a version retain the prior timestamp check until a credential write; this needs no record backfill. Public/private profile output remains allowlisted and excludes the internal version.

Ordinary logout still clears the cookie without invalidating a copied token, as previously documented under NAT-012. This patch does not expand logout semantics.

## Upcoming departures

Cards and detail quick facts share a helper that chooses the earliest finite timestamp at or after the current time. It ignores invalid entries, handles unordered arrays and elapsed dates, and displays **No upcoming departures** when none remain. It does not sort/mutate the source arrays or change stored records. The four incorrect previews now show Park Camper: March 2027; Sports Lover: March 2027; Star Gazer: January 2027; Northern Lights: January 2027.

## Verification and limitations — 28 November 2026

- Five new focused tests pass: server password-byte/legacy login compatibility, atomic reset with forced concurrent reads, same-second revocation/new-session acceptance, client Unicode/form validation, and departure ordering/elapsed/invalid/empty inputs.
- Complete default suite: **39 passes, zero failures, four skipped database groups**, including TAP parent tests. The earlier isolated fixture failure (missing `res.locals`) was corrected before the successful final run.
- The skipped groups are the existing backend-correctness, frontend-API/account/browser, and production-lifecycle groups, plus the new auth-correctness database group. `NATOURS_TEST_MONGOD` is unset; no local mongod executable or Docker runtime was found. `npm run test:full` explicitly fails with `Set NATOURS_TEST_MONGOD to the installed test tool.` No database tool was installed/downloaded, and Atlas was never used as a writable fallback.
- The new optional `server/tests/auth-correctness-db.test.js` will exercise actual persisted legacy compatibility, Unicode boundaries, invalid-reset preservation, concurrent single-use consumption, hashing, session invalidation and fresh-session acceptance on the helper's private loopback replica set when the tool is supplied. This test was **not run** here.
- Server syntax, frontend lint and production build pass; all three fresh npm audits report zero vulnerabilities. No manifest, lockfile or dependency version changed.
- Read-only Atlas connection/count/index checks succeeded. Counts: 9 tours, 20 users, 60 reviews, 0 bookings. Tour `slug_1` is nonunique; the named unique booking-session index is absent. Required baseline user/review unique indexes exist. No DDL or record write occurred.
- Catalog smoke verified nine listing/card records, ID and slug detail lookups, and all 27 exact fixture timestamps in 2027. Live Chrome checked every tour at 320/375/1280 px (27 tour/viewport assertions), with no overflow or uncaught errors. Overlong Unicode signup was rejected before an HTTP POST. Live card previews were checked too; separately intercepted card/detail responses verified both no-upcoming fallbacks.
- A separate private HTTPS Chrome fixture exercised the actual production React, cookies, Express routes, Mongoose saves and real bcrypt hashing with **in-memory User collection storage**: signup, 72-byte Unicode password change, rejection of an appended password suffix, login/logout, reload, recovery/reset, old-session 401 and new-session acceptance. Email was captured offline; no MongoDB connection or real email/payment was used. This verifies the browser/controller flow but does not replace the skipped real-database concurrency test.
- User-owned development launchers were left running. Normal nodemon reloads followed source changes; no stop/restart command was sent to them. Only private test/browser resources were closed.

## GitHub preparation: read-only credential inspection

The scan covered the pushable working tree (tracked plus nonignored untracked files), all nine local commits across every local ref/reflog, and unreachable Git tree/blob objects reported by `git fsck`. There were 433 Git objects in that inventory, including 317 blob/commit/tag objects examined for text or exact private-value matches; the six unreachable blobs were included. Rules covered credential-bearing database URIs, JWT/Stripe/SMTP assignments, provider token/key formats and private-key material. Exact current nonplaceholder private values were additionally searched in all eligible objects. Git remote URLs were checked for embedded HTTP credentials.

**Result: no confirmed real credentials/private configuration in pushable files or local history; zero exact current-private-value matches; no credential-bearing remote URL.** Pattern hits were reviewed as test fixtures, generated-secret code references or sanitized placeholders. No value is reproduced here. No rotation/history rewrite was warranted by this result, and no commit/push/history rewrite was performed. This is a local heuristic/source inspection, not a guarantee against every unknown secret format or unseen remote-only history.

`server/config.env` exists, is ignored and is not tracked. Root/server/client/deeper `node_modules` paths and existing `.env`/`.env.local` forms are ignored. No node_modules path occurs in reachable history and no private environment file is tracked. The sanitized `server/config.env.example` remains intentionally addable.

**Future exclusion gap:** root/server `.env.production` and arbitrary `.env.*` names are not globally ignored by the current rules. No such sensitive file is currently present. The requested inspection was read-only, so `.gitignore` was not changed. Continue keeping actual private configuration at the already-ignored path; review/add exclusions before introducing differently named environment files. Normal staging of the current reviewed tree appears safe; do not force-add private ignored files.

## Remaining status

NAT-AUD-001–003 are implemented and verified with actual save/hash hooks, isolated storage, HTTP/browser workflows; fresh real MongoDB confirmation remains blocked by the missing test tool. NAT-AUD-004 is implemented and verified against the read-only live catalog and browser, including a fixture fallback case. NAT-AUD-005 remains deferred. Missing slug/payment indexes, placeholder SMTP/Stripe credentials, external provider acceptance and hosted CI remain as documented operational limitations.

The local core demonstration is viable with restored connectivity and these passing checks, provided those limitations are stated. Do not claim complete real-database regression certification, working Checkout, delivered recovery mail or production readiness. A full replica-set regression run remains the final confidence gap for authentication persistence/concurrency.

Files changed by this patch: `server/models/userModel.js`, `server/controllers/authController.js`, `server/tests/auth-correctness.test.js`, `server/tests/auth-correctness-db.test.js`, JWT factories in `server/tests/correctness-db.test.js` and `server/tests/frontend-api.test.js`; `client/src/services/passwords.js`, `client/src/services/departures.js`, `client/src/components/TourCard.jsx`, `client/src/pages/{TourDetail,Signup,Account,PasswordRecovery}.jsx`, `client/tests/correctness.test.js`; this policy, `docs/audit-status.md`, `FINAL_PROJECT_AUDIT.md` and `TASK_PROGRESS.md`. Pre-existing migration-preparation and sanitized config-example files were preserved.
