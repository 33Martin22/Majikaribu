# MajiKaribu — Phase 1 frontend test checklist

*Run on 8 December 2026 against the production build (`npm run build && npx vite preview`), mock mode.*

## Automated results

| Suite | What it covers | Result |
|---|---|---|
| `tests-e2e/smoke.mjs` | Landing, login/logout, register validation, session restore, role blocking, 404, mobile menus | **26 / 26 pass** |
| `tests-e2e/customer.mjs` | Shop discovery and filters, cart, cross-shop warning, checkout, cancel, reorder, addresses, schedules, payments, notifications, profile, unpaid-order block, till code, new customer pay-first with a failed then successful prompt | **37 / 37 pass** |
| `tests-e2e/shop.mjs` | Dashboard, confirm till payment, accept → prepare → assign rider → ready, reject with reason, deliveries board, products (validation, duplicate size, availability), riders, sales, profile and fee examples, new-owner setup with document upload, pending shop hidden from customers | **32 / 32 pass** |
| `tests-e2e/rider.mjs` | Full journey on a 390 px phone: customer orders → shop assigns → rider acknowledges, picks up, confirms delivery → M-Pesa fails → resend → Paid seen by the customer; failed-delivery form, history, profile, rider blocked from shop pages | **22 / 22 pass** |
| `tests-e2e/validate.mjs` | Every route for every role at 375, 768 and 1280 px: JS errors, horizontal overflow, unlabeled inputs, nameless buttons/links, images without alt, missing page title, stuck loading | **117 page views, 0 issues** |
| `tests-e2e/axe.mjs` | axe-core WCAG 2 A/AA scan of 19 key pages | **0 violations** |
| `npm run lint` (oxlint) | Code quality rules incl. React hooks | **0 warnings** |
| `npm run build` | Production build | **passes** |

No JavaScript or console errors were recorded in any suite.

## Acceptance criteria from the brief

| Requirement | Status |
|---|---|
| All four role-based experiences implemented | ✔ Customer, shop owner and rider in React; admin is Django Admin by design (Phase 2) |
| All essential pages exist | ✔ 40 routes, no placeholder pages |
| Routes work and role navigation works | ✔ smoke + validate suites |
| Forms validate inputs | ✔ register, login, address, checkout phone, M-Pesa code, schedule, product, rider, shop profile, profile, password, reject/fail reasons |
| Products can be browsed | ✔ search, size filter, open now, sort, distance-based fee |
| Orders can be simulated | ✔ full lifecycle incl. reject, cancel, failed delivery |
| Scheduling works | ✔ weekly on chosen days or monthly, pause/resume/edit/delete, next delivery date |
| Dashboards show sample data | ✔ customer, shop, rider |
| Tables and filters work | ✔ orders tabs and search, payments filter, sales periods, history periods |
| Responsive layouts | ✔ 375 / 768 / 1280 px, rider app is phone-first |
| No decorative buttons | ✔ every button and link has an action and an accessible name |

## Bugs found and fixed during Phase 1

1. Shop mobile menu links didn't navigate (Bootstrap's dismiss attribute cancelled React Router's click).
2. Checkout crashed for a moment after placing an order (empty cart re-render).
3. Landing page was 12 px wider than a 375 px phone (Bootstrap gutter).
4. Two rider screens had no page heading.
5. Several colours failed WCAG contrast (muted grey, greens, reds, light aqua logo text, 50% white).
6. Dialogs didn't move keyboard focus; fixed without stealing focus while typing.

## Manual checks to do on your own phone

- [ ] Open the app on your phone and run the three-role demo (see README).
- [ ] "Use my current location" on the address form asks for permission and fills GPS.
- [ ] "Call" and "Directions" open the dialer and Google Maps.
- [ ] Rotate the phone on the rider delivery screen; the bottom button stays reachable.

## Known limitations (by design, until Phase 2–3)

- Data lives in the browser (localStorage); each browser has its own sandbox data.
- M-Pesa is simulated; outcome chosen in the Sandbox tools panel.
- Distances are straight-line (Haversine), not road distance.
- Licence uploads store only the file name in mock mode.
- Opening hours use the device's clock and timezone.
