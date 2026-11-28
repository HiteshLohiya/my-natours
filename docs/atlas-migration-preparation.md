# Atlas migration preparation · NAT-FI1

**Decision:** Prepare the two integrity indexes separately. The slug index is independent of Stripe. Hold the booking index until Checkout and webhook controls are verified. Defer the purchase-history index. This is an approval plan. No Atlas DDL, record writes, payment calls or seed operations were performed.

## Read-only baseline

Initially observed 25 November 2026 at 10:32 IST and reconfirmed at 21:53 IST, using the native driver on the configured application database. Counts include hidden and archived documents. Repeat these reads in the approved change window because they were separate queries. The server reported an 8.0.39 Atlas patch on a replica set. The Free/Flex-specific size command succeeded. The service did not expose the feature compatibility version to this session.

| Collection | Documents | Existing indexes |
|---|---:|---|
| tours | 9 | Default unique `_id_`; unique `name_1` on {name:1}; `price_1_ratingsAverage_-1` on {price:1,ratingsAverage:-1}; ordinary `slug_1` on {slug:1}; `startLocation_2dsphere` on {startLocation:"2dsphere"} |
| users | 20 | Default unique `_id_`; unique `email_1` on {email:1} |
| reviews | 60 | Default unique `_id_`; unique `tour_1_user_1` on {tour:1,user:1} |
| bookings | 0 | Default unique `_id_` only |

All four collections use simple collation. Neither proposed index name exists. The slug index is full, visible and nonunique. No partial, sparse or prepared-for-unique options were reported for it.

- All nine tours were visible. Comparing by immutable tour ID, all nine departure arrays exactly matched the canonical fixtures, including order and time. All 27 timestamps fall in 2027. Separate GET requests through Vite confirmed cards and details by both ID and slug.
- Across all tours, zero duplicate slug groups, missing, null, blank, reserved, ObjectId-shaped or noncanonical slugs. Recomputing with the model's slugify options produced nine distinct values.
- Across bookings, zero duplicate Checkout Session ID groups, missing fields, explicit nulls or malformed values. The collection is empty. Atlas therefore offers no legacy row to exercise. The existing disposable tests verified that multiple historical bookings without the field remain readable and can coexist with the index.
- The authenticated identity has target-database readWrite. Its reported effective privileges include find, listIndexes, createIndex and dropIndex for both collections. It lacks collMod on tours. These are reported privileges, not write probes. Atlas project administration, backup/restore access, and other processes' runtime settings remain unverified.
- Normal application startup sets Mongoose autoIndex and autoCreate to false. The Booking and Tour schemas also disable autoIndex. Their schema declarations describe the desired indexes; startup performs read-only baseline index checks. Explicit fixture index creation is confined to isolated tests or the loopback-only importer. Check every running version and external maintenance job before the window. Avoid syncIndexes, which could remove the deliberately retained nonunique slug index.

## Common prerequisites and acceptance checks

1. Obtain explicit approval by index name, target database, operator and window. Record the index definitions, counts and fixture comparison in the change record. Repeat the preflight on the selected primary. Stop if data, options, privileges or names differ.
2. Identify an accessible restore point with its timestamp and retention, and verify a restore to an isolated target. If the tier has no suitable snapshot, arrange an approved encrypted, consistent logical backup of the application data and index definitions during a write freeze, then verify its restore. Keep backups out of Git. No backup or restore was taken in this phase.
3. Freeze affected writers and confirm build/storage headroom. A concurrent conflicting write can fail a build or change the baseline. Monitor build outcome and application errors. After an interrupted or ambiguous result, inspect getIndexes() before retrying. Never remove an existing index as an automatic fallback.
4. After each change, compare the complete index inventory and all four document counts under the freeze. Repeat the data checks above and run `npm run smoke:catalog`. Keep duplicate-insert probes, rename probes and webhook replay on the disposable database. If verification fails, keep the affected writes paused and inspect the outcome before authorizing rollback.

### Backup evidence needed from the project owner

**Status at the 21:53 IST preflight: unconfirmed.** The configured database login could inspect collections and indexes. No Atlas project backup inventory or successful restore record was accessible. The shared-tier command does not distinguish Free from Flex. A passing fixture rehearsal is independent of backup availability. No production data was exported.

1. In Atlas, select the organization and project that own the Natours deployment. Under **Database → Clusters**, identify the source cluster and its tier. Open **Database → Backup → the source cluster → Snapshots**. For a Free cluster, also check the cluster's **Backup** page. If access is restricted, ask a project backup administrator to perform this inspection. [Atlas backup overview](https://www.mongodb.com/docs/atlas/backup-restore-cluster/) · [Flex snapshot navigation](https://www.mongodb.com/docs/atlas/backup/cloud-backup/flex-cluster-backup/)
2. Locate a completed, unexpired restore point for this source taken before the proposed change. Record its timestamp with time zone, expiry and whether restore or download is available. Confirm it will remain available through the rollback window. An enabled policy or a scheduled future snapshot is insufficient evidence.
3. Provide an existing isolated restore verification for that restore point, or arrange a separately authorized restore to an **empty, compatible disposable target**. Verify the restored application database, all four counts, the original index definitions, nine slugs and 27 departures against the inventory as of the backup time. Record any changes since that time and confirm that the recovery point is acceptable. Use no production restore destination. [Atlas snapshot restore procedure](https://www.mongodb.com/docs/atlas/backup/cloud-backup/restore-from-snapshot/)
4. If there is no available snapshot or existing verified logical backup, keep the migration on hold. The fallback is a separately authorized consistent logical backup of the application database and index definitions during a write freeze, encrypted storage, and a test restore into a fresh loopback MongoDB. MongoDB Database Tools were unavailable on this Mac during preflight. No tool installation, backup subscription, backup export or restore was performed.
5. Report only tier, restore-point timestamp and expiry, isolated restore result and verification counts. Keep credentials, backup files, temporary download links and records private. Once verified, request or grant approval specifically for the one slug index and identify the write-freeze window.

## A. Full unique tour slug · recommended first

**Proposed operation on the approved application database**

```javascript
db.tours.createIndex({ slug: 1 }, { name: "uniq_tour_slug", unique: true })
```

Keep `slug_1` in place. MongoDB 8.0 supports an ordinary and a unique index with the same key pattern and different names. The app accepts any full ascending unique single-field slug index. Its schema-generated default name is already occupied by the ordinary index, so the distinct name matters. This approach works with the reported createIndex privilege, preserves the current lookup index during build/rollback, and incurs an extra index entry per tour on writes. Removing the redundant index later would be a separate decision. [MongoDB 8.0 unique index behavior](https://www.mongodb.com/docs/v8.0/core/index-unique/#basic-and-unique-indexes-with-duplicate-key-patterns)

**Disposable rehearsal completed, 25 November 2026.** A temporary MongoDB 8.0.38 replica set on loopback held nine tours from the checked-in fixture, 27 departure dates and the same five baseline tour index definitions listed above. A separate process used the real Express routes and an authenticated disposable administrator. It loaded no application environment file. The test completed with one passing end-to-end scenario, zero failures and zero skips.

| Check | Observed result |
|---|---|
| Build | The exact createIndex command above succeeded. The original five index definitions were identical after the build. The additional index was ascending, full, visible and unique, with simple collation. |
| Data and URLs | The original nine complete BSON documents compared byte-for-byte equal after build and at completion. At baseline, after build, after rollback and after recreation, all 18 API detail lookups by ID and slug returned HTTP 200 with the original IDs, slugs and dates (72 successful reads). |
| Authorized create and rename | POST returned 201. PATCH of the new tour returned 200 and generated its new slug. The new slug resolved to the same immutable ID; the old slug returned 404. |
| Collision and concurrent creates | A different name mapping to the same slug returned 409. Two simultaneous POSTs using distinct names mapping to another identical slug returned 201 and 409. Exactly one matching document was stored. The unique name index could not account for the collision because the submitted names differed. |
| Rollback | Dropping only uniq_tour_slug restored the exact five original index definitions. All stored documents matched their pre-drop contents. Authorized POST and slug-changing PATCH each returned 503 with the migration-guard message. |
| Recreation | Repeating the same createIndex succeeded; all records survived the rebuild. POST returned 201, slug-changing PATCH returned 200 and another colliding POST returned 409. |

The earlier in-place conversion rehearsal is separate. For Atlas, confirm the backup below, obtain explicit approval for this named index, pause affected writers and repeat the read-only checks in the change window.

**Acceptance and effect.** Inspect `db.tours.getIndexes()`. Require the existing `slug_1` plus visible `uniq_tour_slug` with key {slug:1}, unique:true, no sparse/partial filter and simple collation. Compare the nine ID/slug pairs and all dates. The build does not rename any tour. It lifts the application gate for subsequent authorized creates and slug-changing edits. Newly conflicting slugs should produce 409. Keep the write freeze through read-only verification.

**Rollback, separately authorized.** Freeze tour writes, confirm the original `slug_1` is intact, then use `db.tours.dropIndex("uniq_tour_slug")`. Inspect both definitions and repeat the catalog smoke check. The application's create/slug-change gate returns to 503. Dropping an index cannot undo any names or URLs changed after the window.

**Alternative from the existing runbook.** An operator with collMod and confirmed Atlas-tier support can convert the existing index in place. The three successive operations are below. This alternative avoids a second index but has a more involved rollback. Choose one approach only.

```javascript
db.runCommand({ collMod: "tours", index: { name: "slug_1", prepareUnique: true } })
db.runCommand({ collMod: "tours", index: { name: "slug_1", unique: true }, dryRun: true })
db.runCommand({ collMod: "tours", index: { name: "slug_1", unique: true } })
```

Preparation starts rejecting new duplicates. Before finalization, an authorized operator can cancel preparation with `prepareUnique: false`. After finalization, unique:false is unsupported. Reverting then requires a separately approved, frozen-window index replacement using the saved original definition. Do not attempt conversion with the current identity. [MongoDB conversion procedure](https://www.mongodb.com/docs/manual/core/index-unique/convert-to-unique/) · [collMod options](https://www.mongodb.com/docs/manual/reference/command/collMod/)

## B. Sparse unique Checkout Session ID · hold for payment controls

**Proposed operation on the approved application database**

```javascript
db.bookings.createIndex(
  { stripeCheckoutSessionId: 1 },
  { name: "uniq_booking_checkout_session", unique: true, sparse: true }
)
```

The application checks the exact name and options, and hints that name on its majority-acknowledged upsert. The index supplies the database guarantee that concurrent deliveries can record a paid session only once. Legacy rows omitting the field need no backfill. A sparse index indexes explicit null, so treat explicit nulls, duplicate IDs and malformed values as preflight exceptions requiring investigation. [MongoDB sparse indexes](https://www.mongodb.com/docs/manual/core/index-sparse/)

**Checkout and outstanding sessions.** The local configuration resolves CHECKOUT_ENABLED to false. A webhook signing secret is configured locally. These observations do not establish production settings or Stripe's outstanding ledger. Opening a new Checkout requires an authenticated request, the explicit true flag, configured Stripe client, signing secret, valid tour/amount and the named index. Creating the index removes one gate and may immediately allow new sessions on a differently configured or older instance. It cannot cancel or expire sessions issued earlier.

The signed webhook is independent of CHECKOUT_ENABLED. Once the index is present, a valid outstanding completion can create a booking even if new Checkout stays disabled. Legacy sessions missing immutable user/tour/amount metadata fail validation and require reconciliation. An empty bookings collection gives no evidence that Stripe has no open or paid sessions.

**Release control.** Inventory every API version, worker, webhook route and provider mode. Keep new Checkout disabled on all instances. Obtain a separately authorized provider-side inventory of still-open, expired, paid and unfulfilled legacy sessions and a cutoff. Drain or explicitly reconcile them using immutable evidence. If provider review is pending, keep this index on hold. For the window, arrange a reversible ingress hold for webhook deliveries with retryable responses and a recovery/replay ledger. Do not acknowledge held events as successful. Confirm who will recover outstanding events, including any beyond the provider's retry window. Enabling Checkout or resuming provider delivery requires separate authorization.

**Rehearsal and verification.** On disposable MongoDB 8.0.38, eight concurrent locally signed deliveries plus a later replay produced one booking. A separate duplicate key was rejected, multiple rows without the field survived, and removing the index restored the 503 gate. These were local SDK signatures. After Atlas creation, inspect `db.bookings.getIndexes()` for the exact key, name, sparse:true and unique:true with no partial filter. Confirm the collection still has its baseline count, repeat the Session ID integrity check, and reconfirm the Checkout/ingress holds. Index creation alone neither creates a purchase nor proves provider integration.

**Rollback, separately authorized.** Prefer retaining a correct unique index if only the application release is being rolled back. If removal is necessary, stop new Checkout, hold deliveries, drain in-flight writes and record any accepted sessions first. Then use `db.bookings.dropIndex("uniq_booking_checkout_session")`. Verify the prior index inventory, preserve every booking/session mapping and confirm the fulfillment gate is closed. Reinstall and verify the index before any later replay. Deleting records is outside this plan.

## C. Purchase history · defer

The candidate is {user:1, createdAt:-1, _id:-1} for the owner filter and stable newest-first sort with an 11-row fetch. Atlas currently has zero bookings and zero rows for the largest owner. The actual query shape reported collection scan, sort and projection with 0 documents examined, 0 keys examined, 0 rows returned and 0 ms reported execution time. Atlas rejected query-shape telemetry for this connection, so request frequency and historical latency are unknown.

The synthetic rehearsal improved 1,218 documents examined to 11 for the same 11 results. There is no demonstrated present Atlas benefit to offset ongoing storage and write costs. Revisit after bookings accumulate, using observed request frequency, p95 latency and executionStats on representative owners and pages. Approve an index only if those measurements justify it. There is no performance-index operation in the approval request.
