# Tour writes, history and local fixtures

## Tour updates and URLs

Use JSON PATCH for ordinary fields. A multipart PATCH can replace the cover, the gallery, or both. Supplying gallery files replaces the entire gallery. Omitting either image field preserves it. Price and discount are validated together on a hydrated document. An overlapping write can return 409; reload the tour before retrying. A null discount removes the discount.

Tour names produce lowercase, URL-safe slugs. Renaming changes the public slug URL immediately; the old URL returns 404 unless the slug is subsequently reused. ObjectId URLs continue to work. Archived tours retain their slugs. Duplicate names or slugs return 409 once the required unique index exists.

### Manual slug index migration

The existing database has a nonunique ascending slug index. The Tour model disables automatic index creation. Create and slug-changing saves return 503 until a full unique single-field ascending slug index exists. Catalog reads and edits that preserve the slug continue to work.

1. Inventory indexes and tour names/slugs, including archived and secret documents. Compute the expected slug using the model's normalization. Check blank, reserved, ObjectId-shaped, stale, and duplicate slugs. Obtain approval for any data correction and URL changes.
2. Rehearse the change with a backup in a disposable database running the deployment's MongoDB version. Inventory the name, geospatial, and price indexes as well, particularly on a new database.
3. During an approved write window, use MongoDB's supported conversion of the existing slug index to unique (prepareUnique, dryRun, then unique where supported). Arrange a separately approved replacement if conversion is unavailable. Verify uniqueness, lookup by ID and slug, rename collisions, and rollback readiness before resuming writes. Avoid automatic index synchronization.
4. Keep the Stripe booking index under its separate migration in booking-index.md.

## Reference lifecycle

Deleting a tour archives it. Both user deletion routes deactivate the user. Physical parent documents and foreign keys survive. Public queries, statistics, geospatial queries, checkout creation and review access exclude archived/secret tours. Admins may manage secret tours and see them in the protected monthly plan. Deactivated users cannot authenticate. Default population can hide inactive parents; historical IDs remain stored. Review deletion still runs the transactional rating hooks. Manual booking creation requires existing parents. Historical bookings cannot be deleted, and a generic edit cannot change a Stripe booking or reassign its parents. A signed outstanding payment can still settle after its parents are archived.

## Lists and monthly plans

Tour lists accept exact name, slug or difficulty and numeric filters on duration, maxGroupSize, ratingsAverage, ratingsQuantity, price and priceDiscount. Numeric ranges support gt, gte, lt and lte in bracket notation. Lists accept comma-separated sort and fields, a positive page up to 10000 and limit up to 100. Field selection and filters are allowlisted per resource. Monthly plans use UTC and the half-open interval from January 1 to January 1 of the following year.

## Seed fixtures

The canonical schedule is server/dev-data/data/tours.json. The 2027 dates preserve the published month, day, UTC time and array order. Update the simple demo fixture and its sample alongside the canonical fixture when publishing a new schedule. Validate all dates and compare all nine tour IDs and their three departures before updating the expected year in the tests.

The importer reads no application environment file or database URI. It accepts only an explicitly named, empty, loopback replica-set database with the prefix natours_seed_. From server, the command form is `node dev-data/data/import-dev-data.js --import natours_seed_NAME [port]`. Validation runs before connection. Existing bcrypt hashes are preserved, references are checked, and review summaries are derived from the fixture. Inserts commit in one transaction. A failed transaction can leave empty collections and indexes for retry. The CLI returns a nonzero exit code on failure. There is no bulk deletion mode.

Run `node --test server/tests/*.test.js client/tests/*.test.js` from the project root. To include the disposable MongoDB suite, set NATOURS_TEST_MONGOD to the path of a local mongod executable. The suite creates a private data directory and uses its own loopback port.
