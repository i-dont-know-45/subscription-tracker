# Subscription Tracker API

A backend API for tracking recurring subscriptions and getting reminded before they renew. Built with Express and MongoDB, with email reminders handled through Upstash Workflow so they fire reliably even if the server restarts in between.

## Why this exists

I kept losing track of which subscriptions were about to renew and getting hit with charges I forgot about. This is the backend for a tool that tracks subscriptions per user and sends reminder emails at 7, 5, 2, and 1 day(s) before renewal — without needing a cron job running somewhere.

## Stack

- **Express** – HTTP server and routing
- **MongoDB / Mongoose** – data storage
- **JWT** – authentication
- **Arcjet** – bot detection and rate limiting on incoming requests
- **Upstash Workflow** – durable, scheduled reminder emails (survives server restarts/redeploys)
- **Nodemailer** – sending the actual emails
- **bcryptjs** – password hashing

## How the reminder flow works

The interesting part of this project isn't the CRUD routes, it's how reminders get scheduled. When a subscription is created, it triggers a workflow run on Upstash instead of relying on a cron job checking dates every day:

```mermaid
flowchart TD
    A[POST /subscriptions] --> B[Subscription saved to MongoDB]
    B --> C[Workflow triggered via Upstash]
    C --> D{Renewal date already passed?}
    D -->|Yes| E[Workflow stops]
    D -->|No| F[Sleep until 7 days before renewal]
    F --> G[Send reminder email]
    G --> H[Sleep until 5 days before]
    H --> I[Send reminder email]
    I --> J[Sleep until 2 days before]
    J --> K[Send reminder email]
    K --> L[Sleep until 1 day before]
    L --> M[Send final reminder email]
```

Each `context.sleepUntil` call hands control back to Upstash, which wakes the workflow up at the right time. Nothing needs to keep running in the background on my end.

## API Routes

All routes are prefixed with `/api/v1`.

### Auth — `/auth`

| Method | Endpoint     | Description       |
| ------ | ------------ | ------------------ |
| POST   | `/sign-up`   | Create a new account |
| POST   | `/sign-in`   | Log in and get a JWT |
| POST   | `/sign-out`  | Log out             |

### Users — `/users`

| Method | Endpoint  | Auth required | Description       |
| ------ | --------- | -------------- | ------------------ |
| GET    | `/`        | No             | List all users      |
| GET    | `/:id`     | Yes            | Get a single user   |
| POST   | `/`        | No             | Create a user (placeholder) |
| PUT    | `/:id`     | No             | Update a user (placeholder) |
| DELETE | `/:id`     | No             | Delete a user (placeholder) |

### Subscriptions — `/subscriptions`

| Method | Endpoint               | Auth required | Description                          |
| ------ | ----------------------- | -------------- | -------------------------------------- |
| GET    | `/`                      | No             | List all subscriptions                  |
| GET    | `/:id`                   | No             | Get a single subscription               |
| POST   | `/`                      | Yes            | Create a subscription (triggers reminder workflow) |
| PUT    | `/:id`                   | No             | Update a subscription (placeholder)     |
| DELETE | `/:id`                   | Yes            | Delete a subscription                   |
| GET    | `/user/:id`              | Yes            | Get all subscriptions for a user        |
| PUT    | `/:id/cancel`            | No             | Cancel a subscription (placeholder)     |
| GET    | `/upcoming-renewals`     | No             | Get upcoming renewals (placeholder)     |

### Workflows — `/workflows`

| Method | Endpoint                    | Description                       |
| ------ | ---------------------------- | ----------------------------------- |
| POST   | `/subscriptions/reminder`     | Upstash Workflow entry point — not meant to be called directly |

> A few routes (marked "placeholder") return a static response and don't have real logic wired up yet.

## Data model

**User**
- `name`, `email` (unique), `password` (hashed with bcrypt)

**Subscription**
- `name`, `price`, `currency` (USD/EUR/GBP/INR/JPY), `frequency` (daily/weekly/monthly/yearly)
- `category` (entertainment/education/productivity/health/other)
- `paymentMethod`, `status` (active/expired/cancelled)
- `startDate`, `renewalDate` (auto-calculated from frequency if not provided)
- `user` (reference to the owning user)

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/en)
- A MongoDB database (local or [Atlas](https://www.mongodb.com/atlas))
- An [Upstash](https://upstash.com/) account (for QStash / Workflow)
- An [Arcjet](https://arcjet.com/) account
- An email account for sending reminders (e.g. Gmail with an app password)

### 1. Clone and install

```bash
git clone https://github.com/i-dont-know-45/subscription-tracker.git
cd subscription-tracker
npm install
```

### 2. Set up environment variables

Create a `.env.development.local` file in the project root:

```env
PORT=5500
NODE_ENV=development
SERVER_URL=http://localhost:5500

DB_URI=mongodb://localhost:27017/subscription-tracker

JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=1d

ARCJET_KEY=your_arcjet_key
ARCJET_ENV=development

QSTASH_URL=your_qstash_url
QSTASH_TOKEN=your_qstash_token

EMAIL_USER=your_email@gmail.com
EMAIL_PASSWORD=your_email_app_password
```

If `NODE_ENV` is set to something else (e.g. `production`), the app looks for `.env.production.local` instead — see `config/env.js`.

### 3. Run it

```bash
npm run dev    # nodemon, restarts on changes
# or
npm start      # plain node
```

The API will be running at `http://localhost:5500` (or whatever `PORT` you set).

> For the reminder workflow to actually fire, Upstash needs to be able to reach `SERVER_URL` — so for local testing you'll need something like [ngrok](https://ngrok.com/) to expose your localhost, or just test against a deployed instance.

## Project structure

```
.
├── app.js                      # Express app entry point
├── config/
│   ├── env.js                   # loads and exports env vars
│   ├── arcjet.js                 # Arcjet client setup
│   ├── nodemailer.js             # email transport config
│   └── upstash.js                # Upstash Workflow client
├── controllers/
│   ├── auth.controller.js
│   ├── user.controller.js
│   ├── subscription.controller.js
│   └── workflow.controller.js    # reminder scheduling logic
├── database/
│   └── mongodb.js
├── middleware/
│   ├── auth.middleware.js        # JWT verification
│   ├── arcjet.middleware.js      # bot/rate-limit protection
│   └── error.middleware.js
├── models/
│   ├── user.model.js
│   └── subscription.model.js
├── routes/
│   ├── auth.routes.js
│   ├── user.routes.js
│   ├── subscription.routes.js
│   └── workflow.routes.js
└── utils/
    ├── email-template.js         # HTML templates for reminder emails
    └── send-email.js
```

## Notes / known gaps

- Several routes (user update/delete, subscription update/cancel, upcoming-renewals) are stubbed out and just return a placeholder response — they're on the list, not forgotten.
- `signOut` in the auth controller is currently a no-op.
- There's no input validation library wired in yet (e.g. Zod/Joi) — validation is mostly handled by Mongoose schema rules.
