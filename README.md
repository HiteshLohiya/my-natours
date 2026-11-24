# Natours — Modern MERN Full-Stack Application

An enterprise-ready, decoupled **MERN (MongoDB, Express, React, Node.js)** adventure booking platform engineered with high-performance client-side navigation, Tailwind CSS, Stripe checkout integration, JWT authentication, and geospatial queries.

---

## 🌟 Key Highlights & Upgrades from Legacy Natours

- **Decoupled Architecture**: Completely replaced server-rendered Pug templates and legacy Parcel bundling with an independent **Vite + React** Single Page Application (SPA).
- **Modern UI / UX**: Rebuilt with **Tailwind CSS**, Lucide Icons, responsive navigation, and card overlays.
- **RESTful Backend API**: Pure JSON REST API with CORS credentials support, Helmet CSP configuration for cross-origin assets, and custom error handling.
- **Client-Side Auth State**: Global `AuthContext` with automatic cookie-based session restoration, and Protected Routes (`/my-bookings`).
- **Interactive Tour Explorer**: Real-time client-side search by tour name or location, difficulty filters, and sorting controls without page reloads.
- **Direct Stripe Payments**: Integrated checkout session redirects and booking webhooks.

---

## 🏗️ Architecture & Folder Structure

```
natours-mern/
├── client/                     # Vite + React Frontend SPA
│   ├── src/
│   │   ├── components/         # Reusable UI (Navbar, Footer, TourCard)
│   │   ├── context/            # AuthContext (user, login, signup, logout)
│   │   ├── pages/              # Views (Home, TourDetail, Login, Signup, MyBookings)
│   │   ├── services/           # Axios client with interceptors
│   │   ├── App.jsx             # React Router v6 setup & protected routes
│   │   └── index.css           # Tailwind CSS directives
│   ├── package.json
│   └── vite.config.js          # Vite configuration with API reverse proxy
│
├── server/                     # Express & MongoDB REST API
│   ├── controllers/            # Route controllers (Tours, Users, Bookings, Reviews)
│   ├── models/                 # Mongoose schemas (Tour, User, Booking, Review)
│   ├── routes/                 # REST API route declarations
│   ├── utils/                  # AppError, catchAsync, APIFeatures, Email
│   ├── public/img/             # Static assets (tour photos and user avatars)
│   ├── app.js                  # Express middleware pipeline & security config
│   ├── server.js               # Database connection and server listener
│   ├── config.env              # Environment variables (Mongo URI, Stripe, JWT)
│   └── package.json
│
├── package.json                # Root monorepo script runner (Concurrently)
└── .gitignore
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** 20.19+ on the 20.x line, or 22.12+ (the backend supports Node 20.9+ on 20.x or Node 22+, and Vite sets the higher full-stack minimum)
- **MongoDB** (Atlas connection URI or local MongoDB)

### 2. Configure Environment Variables
Verify your database credentials and secrets in `server/config.env`:
```env
NODE_ENV=development
PORT=3000
DATABASE=<your_mongodb_connection_string>
DATABASE_PASSWORD=<your_password>
JWT_SECRET=<your_jwt_secret>
JWT_EXPIRES_IN=90d
JWT_COOKIE_EXPIRES_IN=90
STRIPE_SECRET_KEY=<your_stripe_secret_key>
CLIENT_URL=http://localhost:5173
```

### 3. Run Both Servers Concurrently
From the root directory (`natours-mern`):
```bash
npm run dev
```

This starts:
- 🚀 **Express REST API**: `http://localhost:3000`
- ⚡ **Vite + React Client**: `http://localhost:5173`

You can also run them independently:
```bash
# Run only the backend
npm run server

# Run only the React frontend
npm run client
```

---

## 📡 REST API Summary

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tours` | Get all tours (supports filter, sort, limit, page) | Public |
| `GET` | `/api/v1/tours/:id` | Get single tour by ID or Slug (with pop reviews) | Public |
| `POST` | `/api/v1/users/signup` | Register a new user | Public |
| `POST` | `/api/v1/users/login` | Log in and set the HttpOnly session cookie | Public |
| `GET` | `/api/v1/users/me` | Fetch logged-in user profile | Protected |
| `POST` | `/api/v1/bookings/checkout-session/:tourId` | Create Stripe checkout session | Protected |
| `GET` | `/api/v1/bookings/my-tours` | Get all tours booked by current user | Protected |

### Browser session and API security

Serve the SPA and API at one HTTPS origin in production. Set `CLIENT_URL` to that
origin. Vite proxies local development calls to the API. Browser login and signup
set the `jwt` HttpOnly, SameSite=Lax cookie (Secure in production). The SPA calls
`GET /api/v1/users/me` to restore its session. Logout uses
`POST /api/v1/users/logout`. Both cookie-authenticated and API clients must send
`X-Natours-Request: 1` on API mutations. Browser Origins must match the configured
client. Stripe uses its separate raw-body signature-verified webhook.

Bearer JWTs remain accepted for existing API clients. Cookie credentials take
precedence. Logout clears the browser cookie. A copied JWT remains usable until
its configured expiry unless account/password checks reject it. Only configure
`TRUSTED_PROXIES` with the IP addresses or subnets of your reverse proxies.
Authentication limits are in-memory per process and reset on restart.

From the repository root, run all isolated review, payment, upload, email and session regression tests with `node --test server/tests/*.test.js client/tests/*.test.js`.

The [backend correctness guide](docs/backend-correctness.md) covers the manual slug index migration, booking history, local seed importer and disposable MongoDB tests.

See [frontend workflows](docs/frontend-workflows.md) for account and review routes, purchase history, optional browser tests and the proposed reservation design.
