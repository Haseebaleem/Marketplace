# Marketplace

> Multi-vendor e-commerce platform with a 3-role system (Admin / Supplier / Buyer), concurrency-safe checkout, per-store sub-orders with platform commission and seller payouts, ZATCA e-invoicing, an admin moderation panel, and a monorepo with type-safe API contracts. Built with Next.js 16, React 19, TypeScript, Node.js, Express 5, PostgreSQL, and Prisma 7.

[![Status](https://img.shields.io/badge/Status-Feature_complete-brightgreen?style=flat-square)]()
[![Tests](https://img.shields.io/badge/Tests-166_passing-brightgreen?style=flat-square)]()
[![Node.js](https://img.shields.io/badge/Node.js-22.12+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14+-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![License](https://img.shields.io/badge/License-All_rights_reserved-lightgrey.svg)](LICENSE)

---

## 🎯 About

Marketplace is a multi-vendor e-commerce platform: suppliers open stores and list products, buyers browse, fill one cart from many stores and pay once, each supplier ships their own items, and admins moderate the whole thing.

It is built for Saudi Arabia: the whole site (storefront, seller centre and admin console) is in Arabic with right-to-left layout and in English, prices are in Saudi riyals (with an optional US-dollar display), sellers verify their identity with **Nafath**, buyers pay with mada, Visa, Mastercard or Apple Pay through **Moyasar**, and the legal pages follow the Saudi E-Commerce Law and Personal Data Protection Law.

### 🔗 Live demo

**https://marketplace-web-mauve.vercel.app**

The login page has one-click demo accounts: **Buyer** and **Seller** each cycle through three accounts on every click, and **Admin** fills the demo admin. Payments use a demo card (`4242 4242 4242 4242`), Nafath runs in sandbox mode, and ZATCA invoices are issued for every paid order. Every seller and admin page opens with a short guided tour; the **?** button in the top bar replays it. The demo runs on free hosting, so the first request after a quiet period can take a few seconds.

Every roadmap phase is covered by an integration test suite that runs against a real PostgreSQL database. See [Known limitations](#-known-limitations) for what still needs a real-world contract or review.

---

## ✨ Features

### Buyers
- 🛒 **Cart drawer**: the cart slides in from the side as soon as something is added (no separate cart page); checkout takes the address and the card on one page. If a card is declined, the order stays reserved and can be paid again right there.
- 🛍️ Storefront with search, category filter (includes subcategories), price range, sort and pagination — server-rendered for SEO
- 📄 Product pages with image gallery, breadcrumb, related products, Open Graph tags and JSON-LD
- 🏪 Public store page for every supplier
- 🛒 Cart that re-validates every line (delisted, flagged, out of stock, supplier suspended) and blocks checkout until problems are fixed
- 💳 Checkout with stock reserved atomically, then a mock card payment (with a test decline card)
- 📦 Order history and order detail with a status timeline, per-item shipping and tracking numbers
- 🏬 **One checkout, several stores:** an order from three stores shows as three parcels, each with its own number, status and tracking. The buyer confirms each parcel on arrival, and can drop one paid store's part before it starts (refunded for that part only)
- 🧾 **ZATCA tax invoices:** a simplified tax invoice with a scannable QR code for every paid order, and a credit note for every cancelled or refunded part, printable or saved as PDF
- ❌ Cancel before shipping (stock goes back on the shelf), confirm delivery when it arrives
- 👤 Account page with a saved default address that pre-fills checkout
- 🏠 Home page with best sellers, top rated, new arrivals, featured stores and real customer reviews
- 🧭 Header with a category mega menu, search, wishlist and cart counters; mobile drawer menu; full footer
- 🔎 Catalogue with a category tree, price presets, star-rating and in-stock filters, removable filter chips, and a filter drawer on phones
- ⭐ Verified reviews: only buyers whose order was delivered can rate a product; rating breakdown, sorting and star filter on the product page
- 💡 Suggestions on every product: frequently bought together, more from this store, you may also like, recently viewed
- ❤️ Wishlist with move-to-cart
- 📍 Order tracking page (order number + email, no sign-in needed) and a progress stepper on every order
- 📄 About, Contact (form goes to the admin inbox), FAQ, Shipping & returns, Terms and Privacy pages, plus a store directory

### Suppliers
- 📊 Dashboard: products, orders, pending shipments, revenue (all-time and 30 days)
- 📦 Product CRUD with up to 5 images (Multer + Sharp → WebP + thumbnail)
- 🚚 Their own part of each order (a sub-order): start preparing, ship with an optional tracking number, or cancel their part with a reason (the buyer is refunded for it, stock comes back, other stores carry on)
- 💰 **Earnings after the 10% platform commission**, shown per order and on the dashboard
- 🏦 **Payouts:** balance ready to pay, money still in the return window, upcoming parts, refunds taken back, and payout history with bank references
- 🏬 Store profile with logo upload, a link to the public store, and a validated Saudi IBAN (mod-97 checksum) for payouts

### Admins
- 📈 Platform dashboard with Recharts: 30-day revenue, orders by status, top sellers
- 👥 User management: search, filter, suspend / reinstate (with an emailed reason)
- 🚩 Product moderation: flag (hides it and removes it from every cart), clear flag, remove
- 🧾 Order management per store: move or refund one store's part, or the whole order when every open store can make the move; partial card refunds
- 🏦 **Seller payouts:** balances per seller after commission, minus refunds of parts already paid out; record a bank transfer with its reference and the parts are marked paid out, under a lock so nothing is paid twice
- 🧾 **E-invoice register:** every ZATCA invoice and credit note, searchable, printable, with UBL 2.1 XML download
- 🗂️ Category management: create, rename, re-parent (cycle-safe), delete empty categories
- 📜 Audit log viewer filtered by action, entity and date range, with IP and metadata
- 💬 Review moderation: hide or restore reviews (hidden ones stop counting toward the rating)
- 📥 Contact inbox: messages from the contact form, reply by email, mark resolved

### Saudi Arabia (KSA)
- 🌐 **Arabic and English** across every page, with full RTL layout, an Arabic font, Arabic plural rules and Gregorian dates in Riyadh time. Arabic is the default; the choice is a cookie, so pages render in the right language on the server. Signed-in users' choice is also saved to their account so emails arrive in their language
- 💱 **Saudi riyal pricing.** Every price is stored and charged in SAR including 15% VAT (shown on the product page, cart, checkout and order). Shoppers can display prices in USD (1 USD = 3.75 SAR, the SAMA peg), clearly marked as approximate
- 🪪 **Nafath identity verification** (National Single Sign-On): mandatory for sellers before they can list products, optional for buyers, who can then sign in with Nafath instead of a password. National IDs are never stored: only a keyed one-way fingerprint (to stop one ID being linked to two accounts) and the last four digits
- 💳 **Moyasar payments** (SAMA-licensed): hosted payment page with mada, Visa, Mastercard and Apple Pay. Every confirmation is re-fetched from Moyasar and checked for amount and currency; the gateway callback, a return-page check and a reconcile job settle each order exactly once. Cancelling or refunding a paid order refunds the card through Moyasar *before* the order changes state, and a payment that arrives for an order that's no longer payable is refunded automatically
- ⚖️ **Saudi legal pages** in both languages: terms under the E-Commerce Law, a PDPL privacy policy, and a 7-day withdrawal policy with the law's exceptions. The footer shows the Commercial Registration and VAT numbers
- ✉️ Every email (order updates, shipping, password reset, suspension) is bilingual and uses the recipient's language
- 🧾 **ZATCA e-invoicing (Phase 1, generation):** simplified tax invoices (388) and credit notes (381) as UBL 2.1 XML with the TLV QR code (seller, VAT number, time, total, VAT), UUID, invoice counter (ICV) and hash chain (PIH), issued automatically and serialized with a Postgres advisory lock

### Platform
- 🔐 JWT auth for three roles with role middleware; suspended accounts are blocked immediately
- 🔄 Order state machine shared by backend and frontend; the parent order's status is derived from its stores' sub-orders
- 🧭 **Guided tours** on every seller and admin page (24 pages), in Arabic and English: the page dims, each part is highlighted with what it does, and the tour starts on a first visit and replays from the top bar
- ✉️ Email queue with a background processor (SMTP or log-only), retries and multi-instance safety
- ⏰ Unpaid orders auto-cancel after 24 h and release their stock
- 📜 Audit log entry, with IP, for every sensitive action
- 🚦 Rate limits on register, login (failed attempts only) and checkout/payment
- 🧪 105 Vitest + supertest integration tests (including concurrency tests and a stubbed Moyasar gateway), frontend unit tests including an Arabic dictionary coverage check, and Playwright smoke tests

---

## 💡 Design Decisions

### Why `SELECT … FOR UPDATE` at checkout
Two buyers checking out the last unit at the same moment would both read `stock = 1` and both succeed — overselling. Checkout runs in one transaction that locks every product row in the cart with `SELECT … FOR UPDATE`, re-checks availability and stock against the locked rows, decrements stock, snapshots prices into the order, and clears the cart. The second buyer waits for the lock, then sees `stock = 0` and gets a clean `409 INSUFFICIENT_STOCK`.

Rows are locked **in id order**, so two carts that share products always take locks in the same order and cannot deadlock. The test suite fires six concurrent checkouts at a product with three units and asserts exactly three succeed; removing the `FOR UPDATE` clause makes that test fail with six orders.

### Why the order state machine lives in the shared package
```
PENDING ──pay──▶ PAID ──▶ PROCESSING ──▶ SHIPPED ──▶ DELIVERED
   │              │            │             │            │
   └─▶ CANCELLED ◀┴────────────┘             └──▶ REFUNDED ◀┘
```
`ORDER_TRANSITIONS` in `shared/` is the single source of truth. The backend enforces it — every transition locks the order row, validates each step, writes `OrderStatusHistory` and an audit entry, and restores stock on cancel/refund. The frontend reads the same table to decide which buttons to show, so the UI can't offer a move the API would reject. Admins can't set `PAID`: money only moves through the payment endpoint.

### Why suppliers ship their own lines
A multi-vendor order is fulfilled by several sellers. Each supplier marks only their own `OrderItem`s as shipped (with a tracking number). The first shipment moves a `PAID` order to `PROCESSING`; the last one moves it to `SHIPPED`. The decision is made under the order's row lock, so two suppliers shipping at the same moment can't both conclude "I'm not last".

### Why the email processor uses `FOR UPDATE SKIP LOCKED`
Emails are written to `EmailQueue` inside the request and sent by a background job. Each worker claims one row at a time with `SKIP LOCKED`, so several API instances can drain the queue without sending anything twice (covered by a test that runs two processors concurrently). Failures increment `attempts` and store the error; after `EMAIL_MAX_ATTEMPTS` the email is marked `FAILED`. Without `MAIL_HOST` the transport logs emails instead of sending, so the app works with zero mail setup.

### Why order expiry re-checks under the lock
The expiry job cancels `PENDING` orders older than `ORDER_EXPIRY_HOURS` and restores their stock. A payment can land between the job's query and its update, so the job re-checks status and age after locking the row — a payment that wins the race is never cancelled.

### Why a monorepo with shared schemas
The backend and frontend exchange typed data. The Zod schemas and response types live in `shared/`, so changing a contract once updates both sides at compile time — a mismatch becomes a TypeScript error, not a runtime 400.

### Why atomic slug collision handling with retry
Two suppliers creating products with the same name can both pass the "is this slug free?" check. Product creation retries on a Prisma `P2002` unique violation on `slug` (and nothing else), bumping the suffix. Verified with three concurrent creates.

### Why denormalize product name and price in OrderItem
Orders are historical records. `OrderItem.productName` and `productPrice` are snapshots, so an old order still shows what the buyer paid after the supplier renames or reprices the product (tested).

### Why money is summed in integer cents
Prices are `NUMERIC(10,2)` in Postgres and decimal strings over the API. Totals are computed in integer cents and formatted at the edge, so no floating-point drift creeps into order totals.

### Why per-route rate limiting
Register and login have independent counters, so a registration flood can't lock out logins. The login limiter counts **failed** attempts only — it exists to stop password guessing, and a user signing in and out shouldn't be locked out.

### Why a versioned response cache
The public catalogue (products, stores, categories, reviews) is the same for every visitor, so its GET responses are cached for 1–10 minutes, in Redis when `REDIS_URL` is set and reachable, otherwise in a small in-process LRU. Every key carries a catalogue version. Any successful write that can change the catalogue (product edits, stock moves from checkout/cancel/refund/expiry, reviews, moderation) bumps the version before its response is sent, so a seller never sees a stale page after saving. Cart, wishlist, auth and contact writes leave it alone. Responses carry `X-Cache: HIT|MISS`. If Redis goes down the API keeps working on the local cache and retries Redis every 30 s.

### Why server-side rendering skips the global rate limit
Every page rendered by Next.js calls the API from the web server's single IP, so a per-IP limit of 300/min would throttle all visitors together. The web server sends a shared `X-Internal-Key` (`INTERNAL_API_KEY`, compared in constant time) and is exempt; browsers calling the API directly are still limited. In development, without a key, localhost is trusted.

### Why content-based image validation
`Content-Type: image/png` is set by the client. Multer's filter is a coarse first pass; Sharp parsing the bytes is the real check. All uploads are re-encoded to WebP with UUID filenames, processed in parallel with `Promise.all`.

---

## 🛠️ Tech Stack

### Backend
| Category | Technology |
|----------|------------|
| Runtime | Node.js 22.12+ (ESM) |
| Language | TypeScript 6 (strict, NodeNext) |
| Framework | Express 5 (native async error handling) |
| Database | PostgreSQL 14+ |
| ORM | Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg` driver adapter) |
| Auth | JWT (jsonwebtoken) + bcrypt |
| Validation | Zod 4 (shared schemas) |
| File Upload | Multer 2.x |
| Image Processing | Sharp |
| Email | Nodemailer + DB-backed queue |
| Caching | Redis (ioredis) with an in-process fallback, gzip compression |
| Rate Limiting | express-rate-limit 8 |
| Logging | Winston |
| Testing | Vitest + supertest (real Postgres) |

### Frontend
| Category | Technology |
|----------|------------|
| Framework | Next.js 16 (App Router, Turbopack, SSR for the catalogue) + React 19 |
| Language | TypeScript 6 (strict) |
| Styling | Tailwind CSS 4 (CSS-first `@theme`), oklch design tokens, light/dark themes |
| UI Components | Base UI primitives with in-house components (`components/ui`) |
| Fonts | Geist + Geist Mono (self-hosted via Fontsource) |
| Data Fetching | TanStack Query v5 |
| Client State | Zustand (session, persisted UI preferences) |
| Forms | React Hook Form + Zod 4 |
| Charts | Recharts 3 |
| Notifications | Sonner |
| Testing | Vitest + Testing Library, Playwright |
| Linting | ESLint 9 flat config (`eslint-config-next`) |

---

## 🏗️ Architecture

```
┌────────────────────────────────────────────────────────────┐
│                    Monorepo workspaces                     │
│                                                            │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │  frontend/   │    │   shared/    │    │   backend/   │  │
│  │  Next.js 16  │◀───│ Zod schemas  │───▶│  Express     │  │
│  │  SSR catalog │    │ state machine│    │  Prisma      │  │
│  │  TanStack Q  │    │ API types    │    │  jobs/       │  │
│  └──────┬───────┘    └──────────────┘    └──────┬───────┘  │
│         │        REST /api/v1 (JWT)             │          │
│         └──────────────────────────────────────▶│          │
│                                                 ▼          │
│                                       ┌──────────────────┐ │
│                                       │ PostgreSQL       │ │
│                                       │ 12 models        │ │
│                                       └──────────────────┘ │
│   Background jobs (in the API process):                    │
│     email-queue  — every 30 s, SKIP LOCKED                 │
│     order-expiry — every 5 min, cancels unpaid > 24 h      │
└────────────────────────────────────────────────────────────┘
```

**Database schema (12 models):** User, SupplierProfile, BuyerProfile, Category (self-referencing tree), Product (with `flagged`/`flagReason` for moderation), ProductImage, CartItem, Order (with `paidAt`/`paymentRef`), OrderItem (price/name snapshot, `shippedAt`, `trackingNumber`), OrderStatusHistory (actor nullable for system transitions), AuditLog, EmailQueue. Full schema in `backend/prisma/schema.prisma`.

---

## 📋 Prerequisites

- **Node.js** 22.12 or higher
- **PostgreSQL** 14 or higher
- **npm** 10+

---

## 🚀 Getting Started

```bash
git clone https://github.com/Haseebaleem/Marketplace.git
cd Marketplace
npm install
```

### 1. Backend environment and database

```bash
cp backend/.env.example backend/.env
# Edit backend/.env: DATABASE_URL and a JWT_SECRET of 32+ characters

createdb marketplace_dev                 # or: psql -U postgres -c "CREATE DATABASE marketplace_dev;"
npm run prisma:migrate                    # apply migrations
npm run seed                              # categories, admin, demo stores/products/orders
```

Prisma 7 reads its settings from `backend/prisma.config.ts` (schema path, migrations, seed command, and `DATABASE_URL` from `backend/.env`). The client is generated into `backend/src/generated/prisma` on `npm install` (gitignored); run `npm run prisma:generate` after changing the schema.

`npm run seed` is idempotent and only adds records that don't exist yet. Use `npm run seed:base --workspace=backend` for categories + admin without demo data.

### 2. Frontend environment

```bash
cp frontend/.env.local.example frontend/.env.local
```

### 3. Run

```bash
npm run dev        # API on :4000 and web on :3000 together
```

Or separately: `npm run dev:backend` and `npm run dev:frontend`. Open `http://localhost:3000`.

**Optional, Redis:** `brew install redis && brew services start redis` (or `docker run -d -p 6379:6379 redis:7-alpine`), then set `REDIS_URL=redis://localhost:6379/2` in `backend/.env` (with a password: `redis://default:PASSWORD@localhost:6379/2`). Keys are prefixed `marketplace:`, so one Redis can serve several projects; give each its own DB number. `npm run seed` also clears the cache. Without it the API caches in memory; `GET /health` shows which one is in use.

`npm run dev` compiles each page the first time you open it and renders without optimisations, so pages take a few seconds at first and several hundred milliseconds after that, more on older machines. To see the real speed, run `npm run preview`: it builds everything and starts the production servers on the same ports (about 20–100 ms per page).

### Demo accounts (after `npm run seed`)

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@marketplace.local` (or `SEED_ADMIN_EMAIL`) | `ChangeMe123!` (or `SEED_ADMIN_PASSWORD`) |
| Supplier | `northwind@demo.local`, `urbanthreads@demo.local`, `homehearth@demo.local` | `Password123` |
| Buyer | `buyer@demo.local` (has orders in every state), `buyer2@demo.local`, `usman@demo.local` | `Password123` |

**Payments in development.** With `PAYMENT_PROVIDER=mock` (the default outside production) the order page shows a demo card form: any 16-digit number works, e.g. `4242 4242 4242 4242`, and `4000 0000 0000 0002` is always declined. To try the real flow, create a Moyasar account, set `PAYMENT_PROVIDER=moyasar` and a test secret key (`sk_test_…`) in `backend/.env`, and pay with the test cards from [Moyasar's testing guide](https://docs.moyasar.com/). For the payment callback to reach your laptop, expose the API (for example with a tunnel) and set `API_PUBLIC_URL`; without it, the order page still confirms the payment when the buyer returns from Moyasar.

**Nafath in development.** `NAFATH_MODE=sandbox` (the default outside production) simulates the Nafath app on screen: enter a valid Saudi ID such as `1000000008` or `2000000006`, then tap the number shown in the simulated phone. The demo sellers are already verified.

---

## 📡 API Endpoints

All routes are under `/api/v1`. Errors use one envelope: `{ error, code, details? }`.

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register as buyer or supplier |
| POST | `/auth/login` | Returns a JWT |
| GET | `/auth/me` | Current user + profile |
| POST | `/auth/change-password` | Change password (signed in); signs out every other session |
| POST | `/auth/forgot-password` | Emails a reset link; always answers 200 so emails can't be probed |
| POST | `/auth/reset-password` | Sets a new password with a single-use, time-limited token |
| PATCH | `/auth/me/preferences` | Save `{ locale }` (`ar` or `en`), used for emails |
| POST | `/auth/nafath/requests` | Start Nafath `{ nationalId, purpose: LOGIN \| VERIFY }` (VERIFY needs a session) |
| GET | `/auth/nafath/requests/:id` | Poll; returns a session for LOGIN or the updated user for VERIFY once approved |
| POST | `/auth/nafath/requests/:id/sandbox` | Sandbox mode only: approve or reject as the simulated app would |

### Public catalogue
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/products` | Browse: `search`, `category`, `store`, `minPrice`, `maxPrice`, `minRating`, `inStock`, `sort` (`newest`, `popular`, `rating`, `price_asc`, `price_desc`, `name_asc`), `page`, `limit` |
| GET | `/products/:slug` | Product detail with category breadcrumb and rating |
| GET | `/products/:slug/related` | Same category first, then related categories |
| GET | `/products/:slug/bought-together` | Products ordered together with this one |
| GET | `/products/:slug/reviews` | Visible reviews + rating summary: `sort`, `rating`, `page` |
| GET | `/reviews/featured` | Recent 4-5 star reviews for the home page |
| GET | `/stores` | Store directory with product counts and ratings: `search`, `page` |
| GET | `/stores/:slug` | Store profile + its products (same filters) |
| POST | `/contact` | Contact form (rate limited; links the account when signed in) |
| POST | `/track-order` | Order status by `orderNumber` + `email` (rate limited, no private details) |
| GET | `/categories` | Category tree |
| GET | `/config` | Which payment provider and Nafath mode this deployment uses |
| POST | `/payments/moyasar/callback` | Moyasar webhook (the payment is re-fetched from Moyasar before anything changes) |
| GET | `/health` (also `/api/v1/health`) | Service + DB health |

### Buyer (role BUYER)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET / DELETE | `/cart` | View / clear cart |
| POST | `/cart/items` | Add `{ productId, quantity }` |
| PATCH / DELETE | `/cart/items/:productId` | Set quantity / remove |
| POST | `/orders/checkout` | Create a PENDING order from the cart |
| GET | `/orders` | Order history (`status`, `page`) |
| GET | `/orders/:id` | Order detail |
| POST | `/orders/:id/payment-session` | Start (or reuse) a Moyasar payment page; returns its URL |
| POST | `/orders/:id/payment-verify` | Check the latest payment with Moyasar and settle the order if it's paid |
| POST | `/orders/:id/pay` | Mock payment `{ cardNumber, expiry, cvc }` (only when `PAYMENT_PROVIDER=mock`) |
| POST | `/orders/:id/cancel` | Cancel (PENDING or PAID) |
| POST | `/orders/:id/confirm-delivery` | SHIPPED → DELIVERED |
| POST | `/orders/:id/stores/:subOrderId/confirm-delivery` | One store's parcel arrived |
| POST | `/orders/:id/stores/:subOrderId/cancel` | Drop one paid store's part before it starts (refunded) |
| GET | `/orders/:id/invoices` | The order's ZATCA invoice and credit notes |
| GET | `/orders/:id/invoices/:invoiceId` | One document with its QR code |
| GET / PATCH | `/buyer/profile` | Name, phone, default address |
| GET | `/wishlist`, `/wishlist/ids` | Saved products / just their ids |
| PUT / DELETE | `/wishlist/:productId` | Save / unsave (idempotent) |
| GET | `/buyer/reviews` | Delivered purchases with the buyer's review, if any |
| GET | `/buyer/reviews/eligibility/:productId` | Whether the buyer may review, and their review |
| POST | `/buyer/reviews` | Create or edit a review (delivered purchases only) |
| DELETE | `/buyer/reviews/:productId` | Delete own review |

### Supplier (role SUPPLIER)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET / PATCH | `/supplier/profile` | Store profile (multipart, optional `logo`) |
| GET | `/supplier/dashboard` | Stats and recent orders |
| GET / POST | `/supplier/products` | List / create (multipart `images`); creating needs a Nafath-verified seller |
| GET / PATCH / DELETE | `/supplier/products/:id` | Detail / update / delete (soft if ordered) |
| POST | `/supplier/products/:id/images` | Add images |
| DELETE | `/supplier/products/:id/images/:imageId` | Remove an image |
| GET | `/supplier/orders` | My sub-orders, with sale and payout after commission |
| GET | `/supplier/orders/:id` | My part of one order |
| POST | `/supplier/orders/:id/process` | Start preparing |
| POST | `/supplier/orders/:id/ship` | Ship my part `{ trackingNumber? }` |
| POST | `/supplier/orders/:id/cancel` | Cancel my part `{ reason }`; the buyer is refunded for it |
| GET | `/supplier/payouts` | Balance, upcoming parts and payout history |
| GET | `/supplier/payouts/:id` | One payout and the parts it covered |

### Admin (role ADMIN)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/admin/dashboard` | Totals, revenue by day, orders by status, top sellers |
| GET | `/admin/users` | `role`, `suspended`, `search`, `page` |
| PATCH | `/admin/users/:id/suspension` | `{ suspended, reason? }` |
| GET | `/admin/products` | `flagged`, `active`, `search`, `page` |
| POST | `/admin/products/:id/flag` · `/unflag` | Moderate |
| DELETE | `/admin/products/:id` | Remove (soft + flag if ordered) |
| GET | `/admin/orders` · `/admin/orders/:id` | List (`status`, `search`) / detail |
| POST | `/admin/orders/:id/status` | `{ status, notes? }` — any legal transition except PAID |
| POST | `/admin/orders/:id/refund` | Refund + restore stock |
| POST | `/admin/orders/:id/stores/:subOrderId/status` · `/refund` | Move or refund one store's part |
| GET / POST | `/admin/payouts` | Balances per seller / record a payout `{ supplierId, reference, note? }` |
| GET | `/admin/payouts/history` · `/admin/payouts/:id` | Payout history / one payout |
| GET | `/admin/invoices` · `/admin/invoices/:id` | Invoice register (`type`, `search`) / one document |
| GET | `/admin/invoices/:id/xml` | UBL 2.1 XML download |
| GET / POST | `/admin/categories` | List / create |
| PATCH / DELETE | `/admin/categories/:id` | Rename or re-parent / delete if empty |
| GET | `/admin/audit-logs` | `action`, `entityType`, `entityId`, `userId`, `from`, `to`, `page` |
| GET / PATCH | `/admin/reviews`, `/admin/reviews/:id` | List (`search`, `hidden`) / hide or restore |
| GET / PATCH | `/admin/messages`, `/admin/messages/:id` | Contact inbox (`resolved`) / resolve or reopen |

---

## 📁 Project Structure

```
Marketplace/
├── backend/                       # ESM, Express 5, Prisma 7
│   ├── prisma/
│   │   ├── schema.prisma          # 12 models
│   │   ├── migrations/
│   │   └── seed.ts                # idempotent: categories, admin, demo data
│   ├── prisma.config.ts           # Prisma 7 config: schema, migrations, seed, datasource
│   ├── src/
│   │   ├── config/                # env (Zod-validated), logger, Prisma client (pg adapter)
│   │   ├── routes/                # route tables only: public, auth, buyer, supplier, admin
│   │   ├── controllers/           # HTTP layer: read the request, call a service, send JSON
│   │   ├── services/              # business logic: catalog, cart, order (checkout + state machine), admin, …
│   │   ├── middleware/            # auth/roles, rate limits, uploads, validation, errors
│   │   ├── jobs/                  # scheduler (email queue + order expiry), email processor
│   │   ├── utils/                 # errors, images, jwt, slug, http params, Prisma error helpers
│   │   ├── types/                 # Express request augmentation
│   │   ├── generated/prisma/      # generated client (gitignored)
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/                     # Vitest + supertest suites (run against marketplace_test)
│   ├── vitest.config.ts
│   └── uploads/                   # gitignored
├── frontend/                      # Next.js 16, feature-based
│   ├── src/
│   │   ├── app/
│   │   │   ├── (auth)/            # login, register
│   │   │   ├── (shop)/            # storefront: home, products, stores (SSR)
│   │   │   │   └── (buyer)/       # cart, checkout, orders, account (buyer-only)
│   │   │   ├── supplier/          # seller centre: dashboard, products, orders, store
│   │   │   ├── admin/             # dashboard, users, products, orders, categories, audit log
│   │   │   └── providers/         # QueryClient, toasts, tooltips, loading bar
│   │   ├── features/              # one folder per domain, each with services/ hooks/ components/
│   │   │   ├── auth/  cart/  catalog/  orders/  supplier/  admin/
│   │   ├── components/
│   │   │   ├── ui/                # design-system primitives (Base UI + Tailwind)
│   │   │   ├── common/            # page header, stat card, dialogs, empty/error states
│   │   │   ├── forms/             # React Hook Form field wrappers
│   │   │   └── layout/            # sidebar, topbar, mobile nav, shop header/footer
│   │   ├── layouts/               # Dashboard, Auth and Shop shells
│   │   ├── services/              # fetch client, token store
│   │   ├── store/                 # Zustand UI store (theme, sidebar)
│   │   ├── constants/             # query keys, navigation, storage keys
│   │   ├── hooks/ · utils/ · config/
│   │   └── styles/                # tokens.css (oklch), globals.css (Tailwind 4 theme), utilities.css
│   ├── tests/                     # Vitest unit tests
│   ├── e2e/                       # Playwright smoke tests
│   └── eslint.config.mjs · vitest.config.ts · playwright.config.ts
├── shared/                        # ESM package used by both sides
│   └── src/
│       ├── schemas/               # Zod request schemas, state machine, response types
│       └── helpers/               # money, image URLs
├── package.json                   # workspaces root
└── README.md
```

---

## 🔐 Security Practices

- JWT authentication with role-based authorization on every non-public route. Tokens are pinned to HS256 with issuer/audience checks, and carry a version that is bumped on password change or reset, which revokes every older session
- Password reset: 32-byte random tokens, only a SHA-256 hash is stored, single use, expire after `PASSWORD_RESET_TTL_MINUTES`; a new request invalidates older links
- Login with an unknown email still runs a bcrypt compare, so response timing doesn't reveal which emails exist
- The API refuses to start in production with a placeholder or weak `JWT_SECRET` or `BCRYPT_ROUNDS` below 10
- Global API rate limit (`RATE_LIMIT_API_MAX`/min per IP) plus per-route limits; `TRUST_PROXY` makes them see real client IPs behind a proxy
- Frontend sends a Content-Security-Policy, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, and HSTS when served over https
- Uploaded files are served with a sandboxing CSP and long immutable caching
- bcrypt password hashing; passwords never returned
- Suspended accounts rejected on every request, not just at login; a suspended seller's products disappear from the shop and can't be bought
- Rate limits: register, login (failed attempts), password reset, change password and checkout/payment, each with its own counter
- Content-based image validation via Sharp; uploads re-encoded to WebP with UUID filenames; path-traversal guard on delete
- Ownership checks return 404 for other users' orders, so ids can't be probed
- Zod validation at every route boundary; Prisma parameterized queries
- Helmet headers; CORS limited to `FRONTEND_URL`
- Login redirects only follow same-site relative `next` paths
- Audit log with IP for every sensitive action

---

## 🧪 Testing

```bash
createdb marketplace_test   # once
npm test                    # backend (Vitest + supertest) then frontend unit tests
npm run lint                # ESLint, zero warnings allowed
npm run typecheck           # shared build + backend and frontend tsc
```

**End-to-end:** with the API and web app running (`npm run dev`) and demo data seeded, run `npm run e2e --workspace=frontend`. The Playwright smoke suite covers the storefront, a buyer adding to the cart drawer and checking out on one page (a declined card, then a retry with the test card), the seller centre, and the admin dashboard. It uses the installed Google Chrome; set `E2E_BASE_URL` to test another address. The checkout test places a real order in the database it runs against.

The suite runs against a separate database (`marketplace_test` by default, or `TEST_DATABASE_URL`). It refuses to run against any database whose name doesn't end in `_test`, because every suite truncates all tables.

**Backend: 146 tests across 15 suites:** sub-orders (splitting by store, commission, per-store fulfilment, cancel and refund), payouts and ZATCA invoices (IBAN checksum, return-window hold, clawback of refunds, QR decoding, hash chain), serverless support (the jobs endpoint and its secret, image storage on Vercel Blob), the response cache (hits, invalidation on writes, no invalidation from cart writes or failed requests), auth and rate limiting, password change/reset and token revocation, reviews / wishlist / contact / order tracking, supplier products and images, public catalogue filters and visibility, cart validation, checkout (including concurrent oversell and deadlock tests), payments / cancellation / multi-vendor shipping / expiry, admin moderation / refunds / categories / audit log, the email queue (retries and concurrent processors), and the KSA suite: language preference and Arabic emails, Nafath sign-in and verification (one ID per account, single-use sessions, rejection), seller gating, and Moyasar payments against a stubbed gateway (amount/currency checks, idempotent settlement, refund-before-cancel, automatic refund of stray payments).

> `backend/scripts/acceptance-phase2.sh` is the original Phase 2 shell suite, kept for history. It **truncates `marketplace_dev`** — prefer `npm test`.

**Frontend: 20 unit tests**, including a check that scans the source for every `t("…")` string and fails if it has no Arabic translation (or if a translation drops a `{placeholder}`), plus the Playwright smoke suite.

---

## 🚢 Production deployment

The repository ships Dockerfiles for the API (`backend/Dockerfile`, with a separate `migrate` target) and the web app (`frontend/Dockerfile`, a Next.js standalone server), and a `docker-compose.yml` that runs Postgres, the API and the web app.

```bash
cp .env.production.example .env        # fill in every value; never commit it
docker compose up -d db
docker compose run --rm migrate        # migrations + categories + first admin
docker compose up -d api web
```

Put a TLS-terminating reverse proxy (Caddy, Nginx or a cloud load balancer) in front of ports 3000 and 4000; compose binds them to `127.0.0.1` only. `NEXT_PUBLIC_*` values are baked in at build time, so rebuild the web image when the public URLs change.

**Checklist before going live**

- [ ] `JWT_SECRET` from `openssl rand -base64 48`, and a long random `POSTGRES_PASSWORD`
- [ ] `FRONTEND_URL` and `PUBLIC_API_URL` are the real https addresses
- [ ] SMTP configured (`MAIL_*`), or password-reset and order emails are never delivered
- [ ] `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (12+ characters) set for the first admin; demo data is never seeded in production
- [ ] Moyasar live key (`MOYASAR_SECRET_KEY=sk_live_…`), `PAYMENT_PROVIDER=moyasar`, and `API_PUBLIC_URL` set to the API's public https origin so callbacks arrive; the callback URL allowed in the Moyasar dashboard. The API refuses to start in production with the mock provider
- [ ] Nafath credentials from Elm (`NAFATH_MODE=elm`, `NAFATH_BASE_URL`, `NAFATH_APP_ID`, `NAFATH_APP_KEY`, `NAFATH_SERVICE`) and a random `IDENTITY_HASH_KEY` that never changes after launch. The API refuses to start in production in sandbox mode
- [ ] Business details set: `SUPPORT_EMAIL`, `COMPANY_NAME`, `COMPANY_ADDRESS`, `CR_NUMBER`, `VAT_NUMBER` (and `ECOMMERCE_AUTH_URL` if you have a Saudi Business Center certificate); the Terms, Privacy and Returns pages reviewed by a Saudi lawyer
- [ ] Daily Postgres backups (`pg_dump` or managed snapshots), and the `uploads` volume backed up (on Vercel, images are in Vercel Blob)
- [ ] Uptime monitoring on `/health` and log collection for the API's JSON logs

CI (`.github/workflows/ci.yml`) runs `npm audit`, typecheck, lint, the full test suite against Postgres, and both production builds on every push and pull request. `.github/workflows/docker.yml` builds both images and publishes them to GitHub Container Registry on every push to `main` (`ghcr.io/<owner>/marketplace-api` and `marketplace-web`; pull requests only build).

### Free deployment on Vercel

Both apps run on Vercel's free Hobby plan with free storage, so the whole stack costs nothing. Hobby plan limits stop the service instead of billing you. Note that Vercel's Hobby plan is for **non-commercial use**: a store taking real orders needs the Pro plan.

| Piece | Where | Free tier |
|---|---|---|
| Web (Next.js) | Vercel project, root `frontend` | Hobby |
| API (Express) | Vercel project, root `backend`, one function (`backend/api/index.js`) | Hobby |
| Postgres | Neon, added from the API project's **Storage** tab | 0.5 GB |
| Redis cache | Upstash, from the **Storage** tab (optional) | 500K commands/month |
| Images | Vercel Blob, from the **Storage** tab | 1 GB |
| Background jobs | Vercel Cron (daily) + `.github/workflows/jobs.yml` (every 10 min) | free on public repos |

How the API adapts to serverless: images go to Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set (same `/uploads/...` paths, so nothing else changes); emails are sent right after the response that queued them; the timed jobs run through `GET /api/v1/internal/jobs`, protected by `CRON_SECRET`; each build runs `prisma migrate deploy` and the idempotent seed. The browser shrinks photos before upload (Vercel accepts at most 4.5 MB per request).

**1. API project.** On vercel.com: *Add New → Project*, import this repository, set **Root Directory** to `backend` (the build settings come from `backend/vercel.json`). Before the first deploy, open *Storage* and connect a **Neon** database, an **Upstash Redis** database and a **Blob** store to the project; they add `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `KV_URL` and `BLOB_READ_WRITE_TOKEN`. Then add these environment variables:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET`, `IDENTITY_HASH_KEY` | each from `openssl rand -base64 48` |
| `INTERNAL_API_KEY`, `CRON_SECRET` | each from `openssl rand -hex 32` |
| `FRONTEND_URL` | the web project's address, e.g. `https://marketplace-web.vercel.app` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | the first admin (password 12+ characters) |
| `LOG_LEVEL` | `info` |
| `DEMO_MODE`, `PAYMENT_PROVIDER`, `NAFATH_MODE` | `true`, `mock`, `sandbox` for a public demo with demo stores; for real sales `false`, `moyasar` (+ `MOYASAR_SECRET_KEY`, `API_PUBLIC_URL`), `elm` (+ Elm credentials) |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` | any SMTP service (Brevo's free plan sends 300 emails a day); without them emails are only logged |

**2. Web project.** Import the same repository again with **Root Directory** `frontend` and set:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://<api project>.vercel.app/api/v1` |
| `NEXT_PUBLIC_SITE_URL` | this project's address |
| `NEXT_PUBLIC_BACKEND_URL` | the Blob store's public URL (Storage → your store, e.g. `https://abc123.public.blob.vercel-storage.com`) |
| `INTERNAL_API_KEY` | the same value as on the API |
| `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_CR_NUMBER`, … | as in `frontend/.env.local.example` |

`NEXT_PUBLIC_*` values are built into the pages, so redeploy the web project after changing them. If you deployed the API before you knew the web address, update `FRONTEND_URL` and redeploy the API.

**3. Jobs every 10 minutes.** In the GitHub repository, *Settings → Secrets and variables → Actions*, add `API_URL` (`https://<api project>.vercel.app`) and `CRON_SECRET` (same as on the API). Vercel Cron also runs the jobs once a day as a backstop.

**4. Check.** `https://<api project>.vercel.app/health` shows `dbConnected: true` and `redis.ok: true`; sign in with `SEED_ADMIN_EMAIL`.

---

## 🗺️ Roadmap

### ✅ Phase 1 — Foundation
Monorepo, strict TypeScript, Prisma schema, auth for 3 roles, rate limiting, audit log, health check, Next.js scaffold.

### ✅ Phase 2 — Supplier features
Store profile, product CRUD with image processing, soft/hard delete, slug collision retry, category tree, supplier dashboard.

### ✅ Phase 3 — Buyer storefront
Browse with search/filter/sort/pagination, SSR product and store pages with SEO metadata, homepage, cart with availability validation.

### ✅ Phase 4 — Order pipeline
Atomic checkout with `SELECT FOR UPDATE`, state machine, mock payments, per-supplier shipping, email queue processor, 24 h expiry job, buyer and supplier order pages.

### ✅ Phase 5 — Admin panel
Recharts dashboard, user suspension, product moderation, refunds with stock restoration, category management, audit log viewer.

### ✅ Phase 6 — Polish
Background job scheduler, integration suite, demo seed, README.

### ✅ Phase 7: Platform upgrade
Node 22 + ESM, Express 5, Prisma 7 with the pg driver adapter, Zod 4, Vitest. Frontend rebuilt on Next.js 16, React 19, Tailwind 4 and Base UI with a feature-based structure, a new design system (light/dark), Recharts 3 dashboards, and Vitest + Playwright tests.

### ✅ Phase 9: Complete storefront
New home, catalogue and product pages; mega-menu header and footer; verified reviews with moderation; wishlist; order tracking; product suggestions; about, contact, FAQ, shipping & returns, terms, privacy and store directory pages; admin review moderation and contact inbox.

### ✅ Phase 8: Production hardening
Password change and reset by email, session revocation, JWT hardening, production env guards, global rate limit, CSP and security headers, robots.txt and sitemap, Docker images, compose stack and CI.

### ✅ Phase 10: Saudi Arabia
Arabic/RTL across the whole site with an English switch, SAR pricing with VAT and a USD display, Nafath identity verification (sellers required, buyers optional, Nafath sign-in), Moyasar payments with refunds and reconciliation, bilingual emails, and KSA legal pages.

### ✅ Phase 12: Sub-orders, payouts and e-invoicing
One sub-order per store with a 10% commission snapshot, per-store fulfilment, cancellation and partial refunds; seller payouts with IBAN validation, return-window hold and clawbacks; ZATCA Phase 1 invoices and credit notes; guided tours on every seller and admin page.

### ✅ Phase 11: Performance
Redis response cache for the catalogue with version-based invalidation, gzip, server-side rendering exempt from the per-IP rate limit, instant loading skeletons on every section (`loading.tsx`), and parallel data fetching on the browse page.

---

## ⚠️ Known limitations

- **Nafath production adapter is unverified.** The sandbox flow is complete and tested, but Elm publishes the real API only to onboarded clients. `nafath.service.ts` has an `elm` adapter written to the commonly documented shape (marked in the code); check field names and endpoints against your Elm documentation before launch.
- **Moyasar needs your account.** The integration is tested against a stubbed gateway; run a few payments and a refund with your own test key before going live. Apple Pay also needs domain verification in the Moyasar dashboard.
- **ZATCA Phase 2 isn't done.** Invoices are generated (Phase 1) with the QR code, UUID, counter and hash chain, but not signed or reported to Fatoora: that needs the marketplace's own CSID from ZATCA onboarding. The seller VAT and CR numbers default to ZATCA's sandbox examples; set `ZATCA_*` in `backend/.env`.
- **Payouts are recorded, not sent.** The admin makes the bank transfer and records it; there's no bank API integration.
- **Category and product names aren't translated.** The interface is fully Arabic, but data typed by admins and sellers (category names, product names and descriptions) appears as entered.
- **Legal text is a starting point.** The Arabic and English terms, privacy and returns pages follow the E-Commerce Law and PDPL, but a Saudi lawyer should review them for your business.
- **No refresh tokens, and the JWT lives in `localStorage`.** The CSP limits the damage of an XSS bug, but httpOnly cookies would remove it. Sessions are revoked on password change. Refresh-token rotation (see the companion [Auth-Boilerplate](https://github.com/Haseebaleem/Auth-Boilerplate)) is the next step.
- **Uploads are on local disk.** Fine for one server; use object storage (S3/R2) behind a CDN for more.
- **No email verification.** Anyone can register with an address they don't own.
- **The CSP allows inline scripts.** Next.js needs a per-request nonce to drop `'unsafe-inline'`, which would make every page dynamic.
- **Shipping is free.** Totals are item prices, which already include 15% VAT.
- **Jobs run inside the API process.** They're multi-instance safe, but a dedicated worker would be cleaner at scale.

---

## 📄 License

© 2026 Haseeb Aleem. **All rights reserved.** The code is public so it can be read and evaluated; it may not be copied, reused or deployed without written permission. See [LICENSE](LICENSE).

---

## 👤 Author

**Haseeb Aleem**
Senior Full Stack Developer & Team Lead

- 💼 **LinkedIn:** [linkedin.com/in/haseeb-aleem-dev](https://www.linkedin.com/in/haseeb-aleem-dev/)
- 💻 **GitHub:** [github.com/Haseebaleem](https://github.com/Haseebaleem)
- 📧 **Email:** haseebaleem2802@gmail.com
- 📍 **Location:** Riyadh, Saudi Arabia

---

⭐ Star the repo if you found it useful.
