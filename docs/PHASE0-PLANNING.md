# MajiKaribu — Phase 0: Requirements Analysis and System Planning

*Version 2 · 8 December 2026 · Business rules decided by Martin (see section 8a)*

This document is the blueprint for MajiKaribu. Nothing here is implemented in Django yet. The data model and API are **plans**, which we will refine after the frontend is reviewed. Items marked **ASSUMPTION** are defaults used only by the mock frontend; items marked **OPEN** need Martin's decision (see section 8).

---

## 1. Understanding of the system

**Problem.** Refill shops are on every street in Kenyan estates, but ordering means a phone call or WhatsApp, payment is cash or ad-hoc M-Pesa, nobody can see which shops are licensed, and customers carry 20 kg bottles or wait for a refill.

**Solution.** MajiKaribu is a web platform that connects households and offices to *verified* nearby refill shops. A customer orders (now or on a recurring schedule), the shop accepts and assigns its rider, the rider swaps the bottle at the door, taps **Delivered**, and the backend sends an **M-Pesa STK Push**. The customer pays *after* receiving the water. Safaricom's callback is the only proof of payment.

**What makes it different** (from the earlier plan's competitor review: AquaSas, Shopika, MajiPoint): pay at the door, instant bottle swap with the customer's own bottles, recurring schedules, and a visible "Verified" badge backed by admin checks of licences.

**Four roles**

| Role | Uses | Main goal |
|---|---|---|
| Customer | React app (mobile + desktop) | Get clean water delivered, pay on arrival |
| Shop owner | React shop dashboard | Receive orders, manage products, dispatch riders, see sales |
| Rider | React rider app (mobile-first) | Deliver, confirm, trigger payment |
| Admin | **Django Admin** (no React admin) | Verify shops, oversee users, orders, payments |

---

## 2. Requirements

### 2.1 Functional requirements

**Customer (C)**
- C1 Register (name, phone in 2547XXXXXXXX format, email, password) and log in.
- C2 View and edit profile, including the M-Pesa phone number.
- C3 Discover verified shops near a chosen address; search by name/estate; filter by size available, open now, rating; sort by distance/price.
- C4 View shop details: verification badge, hours, delivery fee, radius, rating, products.
- C5 View products: size (5, 10, 18.9, 20 L), type (Refill / New bottle + water), price, availability.
- C6 Add products to a cart (one shop per cart), adjust quantities.
- C7 Manage delivery addresses (label, estate, building/house no., landmark, optional map coordinates, default flag).
- C8 Checkout: choose address, delivery time (ASAP or time slot), notes, confirm M-Pesa phone. Pay on delivery is the default.
- C9 Create, pause, resume, edit and delete recurring schedules.
- C10 Track an order through its statuses with a timeline.
- C11 View order history with filters; reorder in one tap.
- C12 Cancel eligible orders (see business rules).
- C13 View payment history and payment status for each order; retry payment if a prompt failed.
- C14 Receive in-app notifications for order and payment events.

**Shop owner (S)**
- S1 Register as shop owner, then submit shop details and licence documents for verification.
- S2 See verification status (Pending, Verified, Rejected with reason). Unverified shops are hidden from customers and cannot receive orders.
- S3 Edit shop profile: name, estate, address, hours, delivery fee, delivery radius, M-Pesa till/paybill.
- S4 Create, edit, delete products; set prices; toggle availability.
- S5 Incoming order queue; accept or reject (with reason).
- S6 View order details; mark order as Preparing / Ready.
- S7 Assign (or reassign) one of the shop's riders.
- S8 Manage the shop's rider list (add/deactivate riders).
- S9 Monitor active deliveries and their payment status.
- S10 View completed orders and sales summaries (today, week, month; by product).

**Rider (R)**
- R1 Log in (rider accounts are created by a shop owner).
- R2 See today's assigned deliveries in order.
- R3 Acknowledge an assignment.
- R4 View order details, customer name, phone (tap to call), address and landmark (open in Google Maps).
- R5 Update progress: Picked up → Out for delivery → Arrived.
- R6 Confirm delivery (with empties collected), which triggers the M-Pesa STK Push.
- R7 See live payment status; resend the prompt if it failed or timed out.
- R8 Report a failed delivery (customer absent, wrong address, refused).
- R9 Delivery history and simple earnings/count summary.
- **R10 The rider can never mark an order as Paid.** Only a verified Safaricom callback (or status query) can.

**Admin (A, Django Admin)**
- A1 Manage users and roles.
- A2 Review shop documents and approve/reject verification.
- A3 Manage shops, riders, products.
- A4 Monitor orders, payments and schedules with filters and search.
- A5 Investigate failed payments: see raw callback, re-run status query.

### 2.2 Non-functional requirements

| Area | Requirement |
|---|---|
| Security | JWT (access + refresh); role permissions enforced **on the API**, not just in React; Daraja keys only in backend env vars; callback endpoint validates payload and is idempotent; HTTPS in production; Django security settings on. |
| Reliability | Duplicate-callback protection (unique `checkout_request_id`); STK timeout handling + Transaction Status Query; recurring job is idempotent (no duplicate orders). |
| Performance | Paginated lists; indexed foreign keys and status fields; pages usable on 3G. |
| Usability | Mobile-first, especially rider screens (large tap targets, one main action per screen); Kenyan formats (KES, +254, estates/landmarks). |
| Accessibility | Semantic HTML, labels on all inputs, colour contrast AA, keyboard navigable. |
| Maintainability | Clear folder structure; API service layer so mock data can be swapped for Django with no page rewrites; consistent naming. |
| Observability | Logged payment events and scheduler runs; admin views for failures. |
| Portability | Runs locally with SQLite, production on PostgreSQL (Render), frontend on Vercel. |

---

## 3. User journeys

### Customer — "Wanjiku orders two 20 L refills"
1. Lands on the home page → **Sign up** → enters name, phone, password → redirected to dashboard.
2. Adds an address ("Home — Kahawa West, Block C, House 12, near Naivas").
3. **Find water** → sees verified shops near Kahawa West sorted by distance → opens "Kahawa Pure Water".
4. Picks **20 L Refill × 2** → cart shows subtotal + delivery fee → **Checkout**.
5. Chooses address, "ASAP", confirms M-Pesa number → **Place order (pay on delivery)**.
6. Confirmation page → **Track order**: Pending → Accepted → Out for delivery.
7. Rider arrives, swaps bottles, taps Delivered → M-Pesa prompt on her phone → enters PIN.
8. Order shows **Paid**, receipt code visible in Payments. Optional: **Make this weekly** → creates a schedule.

### Shop owner — "Otieno runs Kahawa Pure Water"
1. Registers as shop owner → fills shop profile + uploads licences → status **Pending verification**.
2. Admin approves → status **Verified**; shop now appears to customers.
3. Adds products (5/10/20 L refill and new-bottle prices).
4. New order appears in **Orders → Incoming** → **Accept** → **Preparing** → **Assign rider (Brian)**.
5. Watches **Deliveries**: Brian out for delivery → Delivered → Paid.
6. Checks **Sales** at end of day.

### Rider — "Brian on a motorbike"
1. Logs in on his phone → **Today** shows 4 drops.
2. Taps first drop → **Acknowledge** → **Picked up** → **Start delivery** (Out for delivery).
3. Taps **Call** or **Directions** if needed → arrives → swaps bottles.
4. Taps **Confirm delivery**, records empties collected → app shows "Payment request sent to 07XX… — waiting".
5. Screen turns green **Paid** (QXX12AB34C), or red **Failed / timed out** → **Resend prompt**.
6. Moves to next drop. **History** shows completed drops.

### Admin — "Platform operator"
1. Logs in to `/admin` → **Shops** filtered by "Pending verification".
2. Opens shop → checks documents → **Approve** (or Reject with reason).
3. **Payments** filtered by "Failed" → opens one → sees raw callback → runs **Query status** action.
4. **Schedules** → checks which ran today and any errors.

---

## 4. Role-based access overview

| Capability | Guest | Customer | Shop owner | Rider | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| Landing, login, register | ✔ | | | | |
| Browse verified shops & products | ✔ (read-only) | ✔ | | | ✔ |
| Cart, checkout, place order | | ✔ | | | |
| Own addresses, schedules, orders, payments | | ✔ own | | | ✔ all |
| Cancel order | | ✔ own, if eligible | | | ✔ |
| Shop profile, products | | | ✔ own shop | | ✔ |
| Accept/reject orders, assign rider | | | ✔ own shop | | ✔ |
| Sales summary | | | ✔ own shop | | ✔ |
| View assigned deliveries | | | | ✔ assigned only | ✔ |
| Update delivery progress, confirm delivery | | | | ✔ assigned only | ✔ |
| Initiate STK Push (via confirm delivery / resend) | | ✔ retry own | | ✔ assigned only | ✔ |
| **Mark order Paid** | ✘ | ✘ | ✘ | ✘ | system only (callback / status query) |
| Verify shops, manage users | | | | | ✔ Django Admin |

---

## 5. Sitemap and navigation

```
Public
├── /                       Landing
├── /login                  Login (with demo-role buttons in mock mode)
├── /register               Register (customer or shop owner)
├── /shops                  Browse verified shops (search, filter)
└── /shops/:shopId          Shop details + products
    └── /shops/:shopId/products/:productId   Product details

Customer  (/app/…)          top navbar on desktop, bottom tab bar on mobile
├── /app                    Dashboard (active order, quick reorder, next schedule)
├── /app/cart               Cart / order summary
├── /app/checkout           Checkout
├── /app/orders             Order history
├── /app/orders/:id         Order tracking + payment status
├── /app/orders/:id/confirmation   Order placed confirmation
├── /app/schedules          Recurring schedules (list)
├── /app/schedules/new      Create schedule   (/:id/edit to edit)
├── /app/addresses          Delivery addresses
├── /app/payments           Payment history
├── /app/notifications      Notifications
└── /app/profile            Profile

Shop owner  (/shop/…)       sidebar on desktop, offcanvas on mobile
├── /shop                   Dashboard (today's KPIs, incoming queue)
├── /shop/orders            Order management (tabs: Incoming, Active, Completed, Rejected/Cancelled)
├── /shop/orders/:id        Order details + accept/reject/assign rider
├── /shop/deliveries        Delivery monitoring
├── /shop/products          Product management (add/edit modal, availability toggle)
├── /shop/riders            Riders
├── /shop/sales             Sales summaries
└── /shop/profile           Shop profile + verification status

Rider  (/rider/…)           mobile bottom tab bar
├── /rider                  Today's deliveries
├── /rider/deliveries/:id   Delivery details, progress, confirm
├── /rider/deliveries/:id/payment   Payment status (live)
├── /rider/history          Delivery history
└── /rider/profile          Profile

Admin  → Django Admin at backend /admin (Phase 2)
Misc   → /unauthorized, * (404)
```

After login, each role is redirected to its home (`/app`, `/shop`, `/rider`). A customer visiting `/shop` sees *Unauthorized*.

---

## 6. Proposed frontend architecture

**Stack:** React 19 + Vite 8, React Router 7 (same `Routes`/`Route` API taught in the course), Context API, Bootstrap 5 (+ Bootstrap Icons), Axios. No other UI libraries.

```
frontend/
├── index.html
├── .env.example            VITE_API_URL, VITE_USE_MOCK=true
├── src/
│   ├── main.jsx            Bootstrap CSS + providers + router
│   ├── App.jsx             Route table
│   ├── styles/             theme.css (brand variables overriding Bootstrap)
│   ├── layouts/            PublicLayout, CustomerLayout, ShopLayout, RiderLayout
│   ├── routes/             ProtectedRoute (checks login + role)
│   ├── context/            AuthContext, CartContext, NotificationContext
│   ├── services/
│   │   ├── apiClient.js    Axios instance, JWT header, refresh interceptor
│   │   ├── authService.js  login/register/me
│   │   ├── shopService.js, orderService.js, paymentService.js, ...
│   │   └── mock/           mockDb.js (localStorage-backed), seed data, fake latency
│   ├── components/
│   │   ├── common/         Button, StatusBadge, EmptyState, Loader, ConfirmModal, PageHeader, StatCard
│   │   ├── shops/          ShopCard, ShopFilters, ProductCard
│   │   ├── orders/         OrderTimeline, OrderItemsTable, OrderCard
│   │   └── forms/          AddressForm, ScheduleForm, ProductForm
│   ├── pages/
│   │   ├── public/  customer/  shop/  rider/  errors/
│   └── utils/              formatters (KES, dates, phone), validators, constants (statuses, roles)
```

**Key decisions**
1. **Service layer with a mock switch.** Every page calls e.g. `orderService.list()`. Each service checks `VITE_USE_MOCK`; in mock mode it reads/writes a `localStorage` "database" with a small artificial delay; in real mode it calls Django through `apiClient`. In Phase 3 we flip the flag and fill in endpoints, with no page rewrites.
2. **Mock data persists in localStorage**, so a whole flow can be demoed across roles: place an order as a customer, log in as the shop to accept it, log in as the rider to deliver it, and the mock "Safaricom" completes payment after a few seconds (with a toggle to simulate failure).
3. **AuthContext** stores user + tokens; `ProtectedRoute allowedRoles={['customer']}` guards each area.
4. **CartContext** holds one shop's cart (switching shop asks to clear the cart).
5. **Bootstrap theming with CSS variables** rather than Sass, to avoid an extra build dependency.

**Visual identity (proposal)**
- Primary *Maji Blue* `#0B5ED7`-ish deep water blue, accent *Fresh Aqua* `#22C3E6`, success *Paid Green* `#1F9D55` (M-Pesa association), warm neutral background `#F5F9FC`, dark text `#0F2A3D`.
- Typography: system font stack with *Plus Jakarta Sans* / *Inter* fallback via Google Fonts (one font, two weights).
- Logo: a water drop with a home roof inside ("Karibu" = welcome).
- Rounded cards (12px), soft shadows, generous spacing, Bootstrap Icons only.

---

## 7. Preliminary data model (plan only)

```mermaid
erDiagram
    USER ||--o{ ADDRESS : has
    USER ||--o| SHOP : owns
    SHOP ||--o{ RIDER_PROFILE : employs
    USER ||--o| RIDER_PROFILE : is
    SHOP ||--o{ PRODUCT : sells
    USER ||--o{ ORDER : places
    SHOP ||--o{ ORDER : receives
    ADDRESS ||--o{ ORDER : "delivered to"
    RIDER_PROFILE ||--o{ ORDER : delivers
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--o{ ORDER_ITEM : "ordered as"
    ORDER ||--o{ PAYMENT : "paid by (attempts)"
    ORDER ||--o{ ORDER_STATUS_EVENT : "history"
    USER ||--o{ SCHEDULE : creates
    SCHEDULE ||--|{ SCHEDULE_ITEM : contains
    SCHEDULE ||--o{ ORDER : generates
    USER ||--o{ NOTIFICATION : receives
    SHOP ||--o{ VERIFICATION_DOCUMENT : uploads
```

| Entity | Key fields | Notes |
|---|---|---|
| **User** (custom) | email, phone (unique, 2547…), first/last name, role (customer / shop_owner / rider / admin) | `AbstractUser` subclass |
| **Shop** | owner→User, name, slug, description, estate, address, lat, lng, delivery_radius_km, delivery_fee, opening/closing time, mpesa_shortcode, verification_status (pending/verified/rejected/suspended), rejection_reason, rating_avg | Only `verified` shown to customers |
| **VerificationDocument** | shop, type (health cert, KEBS, excise), file, uploaded_at | Reviewed in Django Admin |
| **RiderProfile** | user, shop, vehicle, is_active | A rider belongs to one shop (ASSUMPTION) |
| **Product** | shop, name, size_litres, product_type (refill / new_bottle), price, is_available | unique (shop, size, type) |
| **Address** | customer, label, estate, building, house_no, landmark, lat, lng, is_default | |
| **Order** | reference (MK-2412-0001), customer, shop, address (+ snapshot text), rider (nullable), status, scheduled_for, subtotal, delivery_fee, total, payment_method (mpesa_on_delivery), payment_status, notes, schedule (nullable), cancel_reason, timestamps | indexes on (shop, status), (rider, status), (customer, created_at) |
| **OrderItem** | order, product, product_name/size/type snapshot, unit_price, quantity, line_total | Prices snapshotted so history never changes |
| **OrderStatusEvent** | order, from_status, to_status, actor, note, created_at | Powers the tracking timeline and audit |
| **Schedule** | customer, shop, address, frequency, weekday(s), time_slot, start_date, end_date, next_run_date, is_active | |
| **ScheduleItem** | schedule, product, quantity | |
| **Payment** | order, phone, amount, merchant_request_id, checkout_request_id (unique), mpesa_receipt (unique, nullable), status (initiated / pending / success / failed / cancelled / timeout), result_code, result_desc, raw_callback (JSON), initiated_by, created_at, completed_at | One order can have several attempts; at most one success |
| **Notification** | user, title, message, type, order (nullable), is_read, created_at | |

**Proposed order lifecycle**

```
(pay-now orders start at AWAITING_PAYMENT ──STK success──▶ PENDING; prepaid orders go DELIVERED ──▶ PAID immediately)
PENDING ──accept──▶ ACCEPTED ──▶ PREPARING ──assign rider──▶ READY ──rider picks up──▶ OUT_FOR_DELIVERY ──confirm──▶ DELIVERED ──callback OK──▶ PAID
   │                    │             │                                                  │                         │
   ├─reject─▶ REJECTED  │             │                                                  └─▶ FAILED_DELIVERY        └─ payment failed → stays DELIVERED, payment_status=FAILED, retry allowed
   └─cancel─▶ CANCELLED ◀─────────────┘ (cancel allowed by customer only while PENDING — ASSUMPTION)
```

`payment_status` is tracked separately: `unpaid → pending → paid | failed`.

---

## 7b. Proposed API contract (REST, `/api/v1/`)

| Method & path | Who | Purpose |
|---|---|---|
| POST `/auth/register/` | public | Create customer or shop owner |
| POST `/auth/token/` · `/auth/token/refresh/` | public | JWT login / refresh |
| GET/PATCH `/auth/me/` | any | Profile |
| GET `/shops/?search=&estate=&size=&open_now=&ordering=distance` | public | Verified shops only |
| GET `/shops/{id}/` · `/shops/{id}/products/` | public | Shop detail + products |
| GET/POST/PATCH `/my-shop/` | shop owner | Own shop profile; POST `/my-shop/documents/` |
| CRUD `/my-shop/products/` | shop owner | Own products |
| CRUD `/my-shop/riders/` | shop owner | Own riders |
| GET `/my-shop/sales/summary/?period=week` | shop owner | Sales summary |
| CRUD `/addresses/` | customer | Own addresses |
| GET/POST `/orders/` | customer, shop owner, rider (scoped) | List (filtered by role) / create (customer) |
| GET `/orders/{id}/` | scoped | Detail + timeline + payments |
| POST `/orders/{id}/cancel/` | customer | If eligible |
| POST `/orders/{id}/accept/` · `/reject/` · `/prepare/` · `/assign-rider/` | shop owner | Shop actions |
| POST `/orders/{id}/acknowledge/` · `/pick-up/` · `/fail-delivery/` | assigned rider | Rider progress |
| POST `/orders/{id}/confirm-delivery/` | assigned rider | Sets DELIVERED and triggers STK Push |
| POST `/orders/{id}/payments/retry/` | assigned rider or customer | New STK Push if last attempt failed/timed out |
| GET `/payments/` · `/payments/{id}/` | scoped | Payment history / status |
| POST `/payments/mpesa/callback/` | Safaricom only | STK callback (idempotent) |
| POST `/payments/{id}/query/` | system/admin | Transaction status query |
| CRUD `/schedules/` + POST `/schedules/{id}/pause/` · `/resume/` | customer | Recurring orders |
| GET `/notifications/` · POST `/notifications/{id}/read/` · `/read-all/` | any | In-app notifications |
| GET `/schema/` · `/docs/` | public | drf-spectacular OpenAPI + Swagger UI |

All list endpoints paginated (`?page=`), with `search` and `ordering` where useful. Error format: `{ "detail": "...", "errors": { field: [...] } }`.

---

## 8. Business rules and unresolved decisions

### Rules we can treat as settled (from your brief)
1. Only **verified** shops appear in search and can receive orders.
2. Pay on delivery: no payment is required before delivery.
3. Only the **assigned rider** can confirm delivery; confirmation triggers the STK Push.
4. An order becomes **Paid only** after a successful Safaricom callback or Transaction Status Query. Riders and the frontend can never set it.
5. Duplicate callbacks are ignored (idempotent on `checkout_request_id`).
6. A shop owner sees only their own shop's data; a rider sees only their assignments; a customer sees only their own records.
7. One order = one shop (cart cannot mix shops).
8. Order item prices are snapshotted at order time.


### 8a. Decisions made by Martin (8 Dec 2026)

These replace the matching assumptions in the table below.

| # | Topic | Decision | How the app does it |
|---|---|---|---|
| 1 | Rider assignment | **Shop owner assigns riders** by hand | "Assign rider" dropdown on the shop's order page; owner can reassign until the rider picks the order up |
| 3 | Schedule frequency | **Weekly on chosen days** (e.g. every Monday, or Mon + Thu) **or monthly** (a day of the month, e.g. the 1st) | Schedule form: Frequency = Weekly (tick days) or Monthly (pick day 1–28) |
| 6 | Bottles and prices | **Water price and bottle price are separate.** A refill pays only for the water. If the customer has no bottle, the bottle price is added | Each product (size) has `water_price` and `bottle_price`. Each cart line has a "I need a bottle" switch. Receipt shows water, bottles and delivery fee as separate lines |
| 9 | New customers | **New customers pay before delivery** (for trust) | "New" = a customer with no completed paid order yet. Their first order is **Pay now**: STK Push at checkout, and the shop sees the order only after payment succeeds. After one paid order, **Pay on delivery** unlocks (Pay now stays available) |
| 11 | Delivery fee | **Depends on distance** from the shop to the customer | Shop sets base fee, km included in base, and price per extra km, plus a maximum radius. Fee = base + extra km × rate, rounded up to the next Ksh 10. Distance is calculated from map coordinates (straight line, Haversine formula) |
| 7 | M-Pesa failure | **If the prompt fails, the customer can pay manually to the shop's till number** after delivery | After a failed or timed-out STK Push, rider and customer see the shop's till number. The customer pays and types the M-Pesa code (e.g. QKT7Y2M4PL) in the app. The **shop owner** checks it against their till statement and confirms it. The rider still cannot mark anything paid |
| 5 | Cancellation | Not answered, so the default stays | Free while Pending; prepaid orders cancelled before acceptance are marked for refund |

**Effect on the "only Safaricom marks Paid" rule:** an order becomes Paid either by a verified STK callback / status query, **or** by the shop owner confirming a manual till payment code. Both are recorded in `Payment` with who confirmed it. Riders can never do either.

**Data model changes from these decisions**
- `Product`: one row per size with `water_price`, `bottle_price`, `is_available`, `bottles_in_stock` (replaces the refill / new-bottle product type).
- `OrderItem`: `quantity`, `with_bottle` (bool), `water_unit_price`, `bottle_unit_price`, `line_total`.
- `Shop`: `till_number`, `delivery_base_fee`, `delivery_base_km`, `delivery_fee_per_km`, `delivery_radius_km`.
- `Order`: `payment_timing` (`pay_now` / `on_delivery`), `distance_km`, `water_total`, `bottle_total`, `delivery_fee`, `total`. New status **AWAITING_PAYMENT** for pay-now orders before the STK succeeds.
- `Payment`: `method` (`stk_push` / `manual_till`), `submitted_code`, `verified_by`, `verified_at`; status adds `pending_verification`.
- `Schedule`: `frequency` (`weekly` / `monthly`), `weekdays` (list), `day_of_month`.

### Original open questions (for reference) (mock frontend uses the ASSUMPTION shown)

| # | Question | Options | ASSUMPTION in mock |
|---|---|---|---|
| 1 | **Rider assignment** | (a) shop owner picks a rider manually; (b) auto-assign to least-busy rider; (c) riders claim from a pool | (a) Manual by shop owner |
| 2 | **Do riders belong to one shop?** | One shop vs freelance across shops | One shop |
| 3 | **Schedule frequency** | Daily / weekly (pick weekdays) / every 2 weeks / monthly | Weekly on chosen weekdays, plus every-2-weeks and monthly |
| 4 | **When are scheduled orders created?** | Night before (gives shop time) vs morning of | Created the evening before at 6 pm, status PENDING |
| 5 | **Cancellation** | Customer can cancel while PENDING only? Also while ACCEPTED? Any fee? | Free while PENDING; after that, "contact the shop" |
| 6 | **Bottle deposits / new bottles** | Customer must own an empty to order a refill? Price of a new bottle includes bottle; track "My bottles"? Deposits refundable? | Two product types: Refill (bring/swap your empty) and New bottle + water. No deposit; bottle count tracking deferred |
| 7 | **Payment failure** | How many STK retries? What if customer never pays: does the order stay "Delivered – unpaid", block new orders, allow cash? | Up to 3 resend attempts; order stays DELIVERED with payment FAILED; customer can't place new order while one is unpaid; no cash |
| 8 | **STK timeout** | How long before we run a status query? | 60 s wait, then status query, then "timed out" |
| 9 | **New customer risk** | Earlier plan suggested first order Pay now. Your brief says never pay first. | Pay on delivery for everyone |
| 10 | **Whose M-Pesa account receives money?** | Platform paybill (then pays shops) vs each shop's own till | Each shop's own till/paybill (platform never holds money); in sandbox all go to the test shortcode |
| 11 | **Delivery fee** | Flat per shop vs by distance | Flat per shop |
| 12 | **Shop discovery "nearby"** | Browser geolocation + distance vs choose estate | Filter by estate + rough distance from mock coordinates; real geolocation optional later |
| 13 | **Notifications channel** | In-app only vs SMS (Africa's Talking) | In-app only for MVP |
| 14 | **Ratings/reviews** | Include in MVP? | Shown as static rating on shops; submitting reviews deferred |
| 15 | **Shop opening hours** | Block orders when closed or allow "deliver when open"? | Allow scheduled time slot; ASAP disabled when closed |

---

## 9. Frontend implementation plan (Phase 1)

| Step | Deliverable | How you'll test it |
|---|---|---|
| **1.1 Setup** | Vite + React project, Bootstrap 5 + icons, folder structure, theme CSS, router with all routes stubbed, AuthContext + ProtectedRoute, Axios client + mock switch, layouts per role, 404/Unauthorized | `npm run dev`, visit every route, log in as each demo role, confirm wrong-role pages redirect |
| **1.2 Design system** | Brand palette, logo, buttons, status badges, cards, empty states, loader, toast notifications | Visual check on phone and desktop width |
| **1.3 Mock data layer** | Seed data (8 shops in Nairobi estates, products, riders, orders), localStorage DB, all services | Reset demo data button; data survives refresh |
| **1.4 Public + auth** | Landing, login (demo role buttons), register with validation | Invalid phone/email/password errors show |
| **1.5 Customer** | Shops discovery, shop details, product details, cart, checkout, confirmation, tracking, history, addresses, schedules, payments, notifications, profile | Full order flow end to end |
| **1.6 Shop owner** | Dashboard, orders (tabs), order details, accept/reject/assign rider, deliveries, products CRUD, riders, sales, profile + verification banner | Accept an order placed in 1.5 |
| **1.7 Rider** | Today list, delivery details, progress buttons, confirm delivery, live payment status with mock STK (success/fail toggle), history | Deliver the order from 1.6 and watch it become Paid in all three roles |
| **1.8 Validation** | Route check, form checks, responsive check at 375 px / 768 px / 1280 px, `npm run build` passes, lint passes, test checklist doc | Checklist in `docs/PHASE1-TEST-CHECKLIST.md` |

Then **stop for your review** before any Django work.
