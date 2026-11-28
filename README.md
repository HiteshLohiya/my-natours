# Natours MERN

Natours is a React tour catalog with account management, reviews and individual purchase history. Express exposes JSON APIs, serves tour images and hosts the Vite production build. Mongoose stores tours, users, reviews and bookings. Review writes use replica-set transactions. Checkout fulfillment uses signed Stripe events and a unique Checkout Session index. Opening Checkout is disabled by default.

Welcome and password-reset emails use reusable native JavaScript HTML template functions in `server/utils/emailTemplates.js`. Dynamic text and link attributes are escaped, links accept only HTTP(S) without embedded credentials, and `email.js` derives the plain-text alternative with html-to-text. No Pug or other template engine is required. Email regressions compose messages offline without SMTP delivery.

## Install and develop

From the project root, use Node 20.19+ on 20.x or 22.12+ on a compatible later line. Use a supported 64-bit platform for Sharp. The three manifests share Vite's Node requirement. CI pins Node 22.23.5.

1. Run `npm run install:all` for clean root, backend and client installs from the three lockfiles. This replaces existing node_modules in those locations.
2. For a **new** local setup, copy `server/config.env.example` to `server/config.env` if that file does not yet exist. Keep real configuration private. Set a database URI, JWT secret and expiry. The API resolves its file relative to server/config.js. Process environment values take precedence.
3. Use a replica set with the baseline indexes described in the deployment guide. The existing local fixture importer can initialize a separately named, empty loopback database when explicitly desired. No seed operation is part of startup, installation or catalog verification.
4. Run `npm run dev`. Open the local Vite URL (normally http://localhost:5173). The API defaults to port 3000. If you choose another backend port, export PORT to the launcher so Vite uses the same target. Set CLIENT_URL to the actual browser origin. Individual launchers are `npm run server` and `npm run client`.

## Verify the project

| Command from the root | Coverage |
|---|---|
| `npm run test:client` | Frontend session unit tests |
| `npm run test:server` | Backend regressions, HTTP tests and any configured integrations |
| `npm test` | All discovered frontend and backend tests. Optional MongoDB and browser suites skip when tools are absent. |
| `npm run test:full` | Requires all three fixture tools, builds the SPA, then runs the complete suite. |
| `npm run check:server` and `npm run lint` | Backend JavaScript syntax and frontend lint |
| `npm run build` and `npm run audit:all` | Production React build and audits of all three lockfiles |
| `npm run smoke:catalog -- http://localhost:5173` | Read-only comparison of the live catalog, cards and ID/slug details against all 27 checked-in 2027 timestamps |
| `npm start` | Normal server entry. Set NODE_ENV=production to serve the built SPA under the same origin. |

For full tests, install a platform-compatible MongoDB Community 8.0.38 executable and OpenSSL on the test machine. Set NATOURS_TEST_MONGOD to the absolute mongod executable. Use an installed Playwright or playwright-core module and matching Chromium executable. Set NATOURS_TEST_PLAYWRIGHT to the absolute module path and NATOURS_TEST_CHROME to the absolute executable. The workflow shows the pinned Linux downloads, checksum and browser installation. Test workers spawn private loopback replica sets and use fresh browser contexts, transient TLS keys, offline mail and locally signed webhook fixtures. All test writes go to isolated storage. A normal fast run can skip these checks, so use the full command for release verification.

## Production and audit references

Build with development dependencies available. Run `npm run build`, then `NODE_ENV=production npm start` with production configuration and the built client/dist present beside server. Terminate HTTPS at a trusted reverse proxy and forward the SPA, images, API and webhook to this one Express process. Send readiness probes to /api/v1/ready and liveness probes to /api/v1/health.

- [Deployment configuration, lifecycle and production smoke checks](docs/deployment.md)
- [Approval checklist for migrations, providers and deployment](docs/external-approvals.md)
- [Final issue-by-issue audit status](docs/audit-status.md)
- [Booking fulfillment and index runbook](docs/booking-index.md)
- [Tour writes, slug migration, local fixtures and visibility](docs/backend-correctness.md)
- [Account, catalog, reviews, purchase history and deferred reservations](docs/frontend-workflows.md)
- [CI workflow](.github/workflows/verify.yml) and [project checkpoints](TASK_PROGRESS.md)
