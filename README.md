# CaterPro Server

RESTful backend API for **CaterPro**, a full-stack catering booking and event management platform. Built with Express.js, TypeScript (ESM), MongoDB, Better Auth JWT/JWKS verification, and Stripe.


## Tech Stack

- **Runtime & Language:** Node.js, TypeScript (ESM / `"type": "module"`)
- **Framework:** Express.js
- **Database:** MongoDB (Native Node.js Driver)
- **Authentication & Authorization:** Better Auth asymmetric JWT verification via `jose` (`/api/auth/jwks` supporting `EdDSA`, `ES256`, `RS256`) + live MongoDB user lookup
- **Payments:** Stripe
- **Analytics:** MongoDB Aggregation Pipelines

## Key Features

- **Live Auth & RBAC Middleware (`verifyToken`, `optionalAuth`, `verifyAdmin`, `verifyManagerOrAdmin`):** Verifies Bearer JWTs against the Better Auth JWKS endpoint, then queries MongoDB on every request so role updates and account deactivations take effect immediately (`403 Forbidden` for deactivated accounts).
- **User & Profile Management:** Self-service profile endpoints (`GET/PATCH /users/me`) with contact details for all users and business profile fields (`businessName`, `description`, `businessImage`) restricted to `manager` accounts. Role, email, and `isActive` tampering are blocked on `/users/me`.
- **Admin User Controls:** Search, filter by role or active status, inspect paginated user summaries, update roles, and activate/deactivate accounts with self-lockout protection.
- **Categories & Catering Packages:** Category CRUD (`name`, `description`, `image`) and catering packages with pricing per person, minimum guest rules, menu items, availability, and featured flags.
- **Booking Lifecycle Management:** Enforces catering booking workflow transitions (`Pending` → `Confirmed` / `Rejected`, `Confirmed` → `Preparation`, `Preparation` → `In Progress`, `In Progress` → `Completed`, plus `Cancelled`).
- **Payments:** Tracks Stripe-backed payment transactions with summary aggregates (`totalTransactions`, `paidTransactions`, `totalPaidAmount`).
- **Analytics Aggregations:** Role-scoped analytics endpoints powering dashboard KPIs, monthly revenue charts (`3M / 6M / 12M`), status breakdowns, upcoming events, and top-performing packages.

## Project Structure

```text
caterpro-server/
├── src/
│   ├── config/
│   │   ├── db.ts                   # MongoDB connection & collection helpers
│   │   └── env.ts                  # Environment variable validation/loader
│   ├── middlewares/
│   │   └── auth.ts                 # JWKS JWT verification, active check & RBAC
│   └── modules/
│       ├── user/
│       │   ├── user.interface.ts
│       │   ├── user.service.ts
│       │   ├── user.controller.ts
│       │   └── user.route.ts
│       ├── category/
│       │   ├── category.interface.ts
│       │   ├── category.service.ts
│       │   ├── category.controller.ts
│       │   └── category.route.ts
│       ├── package/                # Catering packages (verify folder name if different)
│       ├── booking/                # Booking lifecycle endpoints
│       ├── payment/                # Stripe payment records & summaries
│       └── analytics/              # MongoDB aggregation endpoints
├── package.json
└── tsconfig.json
```

## API Overview

Base path: `/api/v1`

### Users (`/api/v1/users`)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/users/me` | Authenticated | Fetch the logged-in user's live profile from MongoDB |
| `PATCH` | `/users/me` | Authenticated | Update `name`, `image`, `contactNumber`, `address` (`businessName`, `description`, `businessImage` for `manager` only) |
| `GET` | `/users` | Admin | Paginated user list with `search`, `role`, `isActive`, `page`, `limit` (max 50) + role/status summary |
| `GET` | `/users/:id` | Admin | Fetch a single user profile by ID |
| `PATCH` | `/users/:id/role` | Admin | Update user role (`customer`, `manager`, `admin`); cannot remove own admin role |
| `PATCH` | `/users/:id/status` | Admin | Activate/deactivate account (`{ "isActive": boolean }`); cannot deactivate own account |

### Core Modules

| Module | Endpoint | Access | Description |
| --- | --- | --- | --- |
| Categories | `GET /categories`, `GET /categories/:id` | Public | List or inspect catering categories |
| Categories | `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` | Admin | Manage catering categories |
| Bookings | `GET /bookings?limit=50` | Authenticated | Retrieve bookings scoped to the user's role |
| Bookings | `PATCH /bookings/:id/status` | Manager / Authorized | Advance booking status along the lifecycle |
| Payments | `GET /payments?limit=50` | Authenticated | Retrieve payment records and summary totals |
| Analytics | `GET /analytics/manager?months=6` | Manager / Admin | Manager KPIs, monthly revenue (`3`, `6`, `12` months), breakdown, top packages & upcoming events (Admins can pass `managerEmail`) |
| Analytics | `GET /analytics/customer?customerEmail=...` | Admin / Customer | Customer booking, payment & review activity summary |

> Note: Check each module's `*.route.ts` file to document any additional package, review, or Stripe checkout/webhook routes you expose.

## Environment Variables

Create a `.env` file in the project root matching the keys defined in `src/config/env.ts`:

```env
BETTER_AUTH_URL=http://localhost:3000

# Verify exact variable names against src/config/env.ts or .env.example
# PORT=5000
# CLIENT_URL=http://localhost:3000
```

## Getting Started

```bash
# 1. Clone the repository
git clone <YOUR_CATERPRO_SERVER_REPO_URL>
cd caterpro-server

# 2. Install dependencies
npm install

# 3. Configure .env (see Environment Variables above)

# 4. Run type-check
npx tsc --noEmit

# 5. Build for production
npm run build

# 6. Start the server (verify exact dev/start scripts in package.json)
npm start
```

## Production Deployment Checklist

- Set `BETTER_AUTH_URL` to the deployed frontend URL (must serve `/api/auth/jwks`).
- Update allowed CORS origins to match your production client domain.
- Allow your server host IP (or required access rule) in MongoDB Atlas Network Access.
- Configure Stripe production/test keys and production redirect/webhook URLs.
- Run `npx tsc --noEmit && npm run build` cleanly before deploying.

## License

MIT *(update if using a different license)*