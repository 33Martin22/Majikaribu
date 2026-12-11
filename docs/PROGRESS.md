# MajiKaribu — Progress log

## Session 1 · 8 Dec 2026

**Current phase:** Phase 1 (frontend), Step 1.1 done.

**Completed**
- Phase 0 planning document (`docs/PHASE0-PLANNING.md`).
- Step 1.1 project setup: Vite + React 19, React Router 7, Bootstrap 5.3 + Bootstrap Icons, Axios. Brand theme. Route map for all four areas. AuthContext with mock login/register/session restore. ProtectedRoute (login + role) and GuestOnlyRoute. Axios client with JWT header and automatic token refresh (ready for Django). Mock localStorage database with demo users. Layouts: public navbar/footer, customer (desktop navbar + mobile bottom tabs), shop (sidebar + mobile slide-out), rider (phone-width app with bottom tabs). Finished pages: landing, login (with demo-role buttons), register (customer or shop owner, validation, Kenyan phone normalisation to 2547…), 404, unauthorized.
- Automated browser check: 26/26 passing (redirects, role blocking, validation, session restore, logout, mobile menus), no console errors. Fixed one bug it found: the shop's mobile menu links didn't navigate.

**Placeholders still in place:** every customer, shop and rider screen shows "Scheduled for Step 1.x" so routes can be tested.

**Outstanding (Phase 1)**
- 1.2 Shared UI pieces (status badges, empty states, toasts, confirm modal, stat cards)
- 1.3 Mock data: shops, products, addresses, orders, schedules, payments, notifications + services
- 1.4 already covered by 1.1 (landing/login/register)
- 1.5 Customer screens · 1.6 Shop screens · 1.7 Rider screens incl. mock STK Push · 1.8 Full validation
- Answers to the open business-rule questions (Phase 0 §8)

**Next step:** Step 1.2 + 1.3: shared UI components and the full mock data layer, then the customer shop-discovery and ordering screens.

## Session 2 · 8 Dec 2026

**Current phase:** Phase 1 (frontend). Steps 1.2, 1.3 and 1.5 (customer) done.

**Business rules decided by Martin** (recorded in PHASE0-PLANNING.md §8a): shop owner assigns riders; schedules weekly on chosen days or monthly; new customers pay before delivery; water and bottle priced separately; delivery fee by distance; manual till payment if the M-Pesa prompt fails, confirmed by the shop owner.

**Completed**
- 1.3 Mock data layer: 8 shops (6 verified, 1 pending, 1 rejected), 26 products, 3 riders, 6 addresses, 19 orders across every status, payments, schedules, notifications. Fake Safaricom (`mpesaSimulator.js`) resolves STK Push after ~6 s; the demo ribbon picks the outcome (pays / cancels / times out). Services for orders, payments, shops, addresses, schedules, notifications and profile, each with a mock and a real (Axios) version. Mock services enforce the backend rules: role scoping, valid status transitions, max 3 STK attempts, unpaid-order block, pay-now for new customers, delivery radius.
- 1.2 Shared UI: Modal, ConfirmModal, toasts, status/payment badges, empty and loading states, stat cards, quantity stepper, price breakdown, order timeline, order card, payment panel, shop/product cards, address form with GPS option, cart context.
- 1.5 Customer screens: shops discovery (deliver-to, search, size, open now, sort), shop details, product details, cart, checkout, confirmation (waits for M-Pesa on pay-now), live tracking, order history with reorder, dashboard, addresses, schedules list + form, payments, notifications, profile.
- Tests: 26/26 smoke checks and 37/37 customer-journey checks pass with no console errors. Bugs found and fixed: checkout crashed for a moment after placing an order (empty cart re-render).

**Placeholders still in place:** shop owner and rider screens.

**Next step:** 1.6 Shop owner screens (dashboard, order queue with accept/reject/assign rider, confirm till payments, products, riders, deliveries, sales, shop profile + verification), then 1.7 rider screens.

## Session 3 · 8 Dec 2026

**Current phase:** Phase 1 (frontend). Step 1.6 (shop owner) done.

**Completed**
- Shop dashboard: today's numbers, new-order queue with Accept/Reject, "till payments to check", in-progress list, stock alerts. Refreshes every 5 s.
- Orders: tabs (Incoming, Active, Completed, Rejected & cancelled), search, table on desktop and cards on phones.
- Order details: next-step hint, Accept / Reject (reason required) / Start preparing / Assign rider / Ready for pickup, customer contact and Google Maps link, timeline, payment panel. The shop owner confirms or rejects manual till codes here.
- Deliveries: live board grouped by rider, flags accepted orders without a rider.
- Products: separate refill and bottle prices, stock, availability switch, add/edit/delete, duplicate-size check.
- Riders: add rider (validated), activate/deactivate (blocked while carrying deliveries).
- Sales: today / 7 / 30 days, revenue, paid orders, litres, revenue-by-day bars, by-size table, unpaid list.
- Shop profile: first-time setup for new owners (other shop pages redirect there until a shop exists), details, hours, till number, distance-based delivery fee with live examples, licence uploads (PDF/JPG/PNG, max 5 MB) and verification status. Pending/rejected shops stay hidden from customers.
- Tests: shop journey 32/32, customer journey 37/37, smoke 26/26, no console errors.

**Placeholders still in place:** rider screens.

**Next step:** 1.7 Rider screens (today's deliveries, delivery details, pick up, confirm delivery → M-Pesa prompt, payment status, failed delivery, history), then 1.8 full validation.

## Session 4 · 8 Dec 2026

**Current phase:** Phase 1 (frontend). Step 1.7 (rider) done. All four roles now have real screens (admin uses Django Admin), and no placeholder pages remain.

**Completed**
- Rider "Today": counters (to deliver, awaiting payment, done today), unpaid deliveries first, numbered delivery list, "New" flag until the rider opens it. Refreshes every 5 s.
- Delivery screen: customer, address, landmark, notes, Call and Google Maps directions, items and empties to collect, amount to collect. One big bottom button that changes with the status: Got it → Picked up · Start delivery → Confirm delivery (records empties collected, sends the M-Pesa prompt) → Payment status. "Can't deliver?" reports a failed delivery with a reason.
- Payment screen: amber "Waiting for PIN" with countdown, green "Paid" with receipt, red "Payment not completed" with Resend (max 3) and the shop's till number. The rider has no way to mark an order paid.
- History (today / 7 / 30 days with deliveries, litres, empties), rider notifications, rider profile showing their shop.
- Removed the temporary ComingSoon placeholder.
- Tests: full customer → shop → rider → M-Pesa journey on a 390 px phone screen 22/22; shop 32/32; customer 37/37; smoke 26/26; no console errors.

**Next step:** 1.8 Frontend validation: a written test checklist, responsive checks at 375 / 768 / 1280 px for every page, accessibility pass, README update, then present the frontend for Martin's review (stop before backend).

## Session 5 · 8 Dec 2026

**Current phase:** Phase 1 complete. **Waiting for Martin's review and approval before Phase 2 (Django backend).**

**Completed (Step 1.8 validation)**
- Every route for every role checked at 375 / 768 / 1280 px (117 page views, 0 issues after fixes).
- axe-core WCAG 2 A/AA scan: 0 violations after darkening muted text, greens, reds, logo aqua and 50% white text.
- Dialogs move keyboard focus in and back out.
- All suites pass on the production build: smoke 26, customer 37, shop 32, rider 22; lint clean.
- Wrote docs/PHASE1-TEST-CHECKLIST.md and a full frontend README with a 3-minute demo script.

**Outstanding before Phase 2**
- Martin reviews the frontend and approves (or lists changes).
- Optional: create a GitHub repository so the code is versioned.

**Exact next step after approval:** Phase 2 Step 1: create the Django project (`backend/`) with DRF, Simple JWT, drf-spectacular, django-cors-headers, django-environ, PostgreSQL settings (SQLite locally), apps `accounts`, `shops`, `orders`, `payments`, `schedules`, `notifications`.


## Session 6 (8 Dec 2026): product polish and frontend enhancements

**Done**
- Removed all "demo", "sample" and course wording from the UI. The yellow demo bar and the login page's demo accounts are replaced by a discreet **Sandbox tools** tab (mock mode only): M-Pesa outcome, quick sign-in, reset. Sample accounts now use `@example.com`, password `maji1234`.
- Landing hero: muted looping water video (Mixkit free licence, 1.9 MB) with a blue tint, poster image, and a still image for reduced motion or data saver.
- **About MajiKaribu** page (`/about`) with who we are, story, vision, mission, core values, impact and SDG 6. Linked in the navbar and footer.
- New footer: brand, quick links, support contacts ("To be announced" placeholders), and an interactive **Leaflet + OpenStreetMap** map. Markers come from `shopService.list()`, so they show verified shops automatically once the API is live. Popups label mock data as "Sample listing".
- Interactions: page fade-in, navbar active underline, button press feedback, "Added ✓" and "in your cart" on product cards, cart badge bump, interactive revenue chart (hover/tap/arrow keys), expandable rows in the shop order table, live schedule summary with the next 4 delivery dates. Animations switch off for reduced motion.
- Fixed a time-zone bug: dates built with `toISOString()` were a day early in Kenya between midnight and 3 am. New `toLocalISODate()` helper.

**Tests**: smoke 27, customer 37, shop 32, rider 22, enhancements 41 all pass. validate: 120 page views, no issues. axe: no WCAG A/AA violations.

**Next**: Phase 2 (Django backend), after Martin's go-ahead.


## Session 7 (9 Dec 2026): tab content interactivity and consistency

**Done**
- **Removed the shopping cart.** New flow: shop → choose water (Refill or New bottle + water, with quantity) → delivery details → review and confirm. Order in progress is kept in `OrderDraftContext` (one shop). Three-step progress bar across the flow. Phone gets a bottom order bar with an expandable summary.
- Shops: picture cards with Verified and Open/Closed badges, size chips, Open now, search with clear, result count, Clear filters.
- Products: separate Refill and New bottle options with their own price, bottle art, "N in your order" feedback, out-of-stock states.
- How it works (landing) and the About story: interactive step explorers (keyboard arrows, Previous/Next, progress). About has a sticky jump bar.
- My Orders: filter tabs with counts, search, six-stage progress bar, expandable details, Track / Order again.
- Schedules: All/Active/Paused filter, pause switch, weekday strip, upcoming dates. Profile: tabs, unsaved-changes warning with Undo, show passwords, strength meter.
- Shop dashboard: clickable stat cards and an order pipeline. Rider: tap-to-filter tiles, waiting-for-payment banner, "Next:" hints, outcome filter in history.
- New shared `styles/components.css` for one consistent design system.

**Tests**: smoke 27, customer 49, shop 32, rider 24, enhancements 56 all pass. validate: 117 page views, no issues. axe (all routes + order flow): no WCAG A/AA violations.

**Next**: Phase 2 (Django backend), after Martin's go-ahead.
