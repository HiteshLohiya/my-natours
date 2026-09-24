# My Natours — Adventure Tour Booking & Management Platform

A full-stack, production-grade adventure tourism and booking platform built with **Node.js**, **Express.js**, **MongoDB**, and **Pug**.

> **Project Notice**: This is an independent portfolio project established on the architectural foundation of the original Natours system. It serves as an isolated, self-contained development sandbox for implementing modern full-stack backend and frontend engineering patterns.

---

## Architecture & Technology Stack

- **Runtime & Backend**: Node.js & Express.js (RESTful API + Server-Side Rendering)
- **Database & ODM**: MongoDB with Mongoose (Geospatial indexing with `2dsphere`, aggregation pipelines, virtual populates)
- **Frontend / Templating**: Pug template engine, Modular ES6+ JavaScript bundled via Parcel, Vanilla CSS
- **Authentication & Security**:
  - Stateless JSON Web Tokens (JWT) stored in secure HTTP-only cookies
  - Password hashing with Bcrypt (12 salt rounds)
  - Role-Based Access Control (`user`, `guide`, `lead-guide`, `admin`)
  - NoSQL injection prevention (`express-mongo-sanitize`), XSS sanitization, HTTP parameter pollution protection (`hpp`), secure headers (`helmet`), and IP-based rate limiting
- **Payments**: Stripe Checkout & Webhook event verification (`checkout.session.completed`)
- **Maps & Geospatial**: Mapbox GL JS with GeoJSON tour itineraries and spherical distance aggregation
- **Media Processing**: Multer memory storage pipeline combined with Sharp for high-performance image cropping, resizing, and formatting
- **Transactional Emails**: Nodemailer with Pug template rendering and plaintext conversion (Mailtrap for development, Brevo SMTP for production)

---

## Project Structure

```
my-natours/
├── app.js                 # Express application configuration and global middleware pipeline
├── server.js              # Server initialization, MongoDB connection, process exception handling
├── package.json           # Project manifest and build scripts
├── package-lock.json      # Locked dependency tree
├── .gitignore             # Git ignore configuration
├── controllers/           # Application logic and request handlers (MVC)
│   ├── authController.js
│   ├── bookingController.js
│   ├── errorController.js
│   ├── handlerFactory.js
│   ├── reviewController.js
│   ├── tourController.js
│   ├── userController.js
│   └── viewsController.js
├── models/                # Mongoose data schemas, hooks, methods, and statics
│   ├── bookingModel.js
│   ├── reviewModel.js
│   ├── tourModel.js
│   └── userModel.js
├── routes/                # Resource route declarations
│   ├── bookingRoutes.js
│   ├── reviewRoutes.js
│   ├── tourRoutes.js
│   ├── userRoutes.js
│   └── viewRoutes.js
├── views/                 # Server-rendered Pug templates
│   ├── base.pug
│   ├── overview.pug
│   ├── tour.pug
│   ├── account.pug
│   ├── login.pug
│   ├── signup.pug
│   └── email/             # Transactional HTML email templates
├── public/                # Static web assets (CSS, JS bundles, images)
│   ├── css/
│   ├── img/
│   └── js/
├── utils/                 # Cross-cutting utilities (AppError, catchAsync, APIFeatures, Email)
└── dev-data/              # Seed data collections and batch import/wipe utility scripts
```

---

## Core Features

1. **Tour Catalog & Exploration**:
   - Browse upcoming expeditions with filter, sort, and pagination capabilities.
   - Interactive multi-stop itinerary map rendering via Mapbox.
   - Dynamic ratings calculation and display of customer reviews.

2. **User Management & Authentication**:
   - Secure signup, login, and logout.
   - Profile settings management (updating name, email, and uploading profile avatars).
   - Password update with current password validation.
   - Cryptographic forgot-password / reset-password flow with expiring email tokens.

3. **Bookings & Payments**:
   - Stripe-hosted checkout sessions with automatic currency and line-item formatting.
   - Asynchronous Stripe Webhook listener (`/webhook-checkout`) to securely record bookings in MongoDB upon successful payment.
   - User account area to view all purchased tour bookings (`/my-tours`).

4. **Reviews & Social Proof**:
   - Authenticated users can leave reviews and ratings for tours.
   - Compound index constraints preventing duplicate reviews per user per tour.
   - Real-time recalculation of average ratings and total review counts via Mongoose statics.

---

## Getting Started

### 1. Environment Configuration
Create a `config.env` file in the project root with the following variables:

```env
NODE_ENV=development
PORT=3000
DATABASE=<your-mongodb-connection-string>
DATABASE_PASSWORD=<your-database-password>
MONGO_URI=<your-mongodb-uri>

JWT_SECRET=<your-jwt-secret>
JWT_EXPIRES_IN=90d
JWT_COOKIE_EXPIRES_IN=90

EMAIL_USERNAME=<mailtrap-username>
EMAIL_PASSWORD=<mailtrap-password>
EMAIL_HOST=sandbox.smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_FROM=admin@mynatours.io

STRIPE_SECRET_KEY=<your-stripe-secret-key>
STRIPE_WEBHOOK_SECRET=<your-stripe-webhook-secret>
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Build Client Assets
```bash
npm run build:js
```

### 4. Seed Database (Optional)
```bash
node dev-data/data/import-dev-data.js --import
```

### 5. Start Development Server
```bash
npm start
```
