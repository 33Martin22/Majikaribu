# MajiKaribu — Frontend

Water refill ordering and scheduling with **M-Pesa pay on delivery**.
React 19 + Vite, React Router, Context API, Bootstrap 5, Axios.

> Phase 1 status: the whole app runs on realistic mock data with no backend. The Django REST API is built in Phase 2 and connected in Phase 3 by switching one setting.

## Run it

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173
```

| Script | Does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build on :4173 |
| `npm run lint` | oxlint code checks |

Settings live in `.env.local` (copy `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `VITE_USE_MOCK` | `true` | `true` = browser mock data, `false` = call Django |
| `VITE_API_URL` | `http://localhost:8000/api/v1` | Django API base URL |
| `VITE_MAP_TILE_URL` | OpenStreetMap | Map tile URL template for the footer map (optional) |

Never put secrets in `VITE_` variables: they are bundled into the browser code. M-Pesa keys only ever live in the Django backend.

## Try every role in 3 minutes (sandbox)

While `VITE_USE_MOCK=true`, a small **Sandbox tools** tab sits on the right edge of the screen. It signs you in as a sample customer, shop owner or rider, chooses how the simulated Safaricom answers the next M-Pesa prompt, and resets all data. It is not rendered when `VITE_USE_MOCK=false`. Sample accounts: `wanjiku@example.com`, `otieno@example.com`, `brian@example.com`, `achieng@example.com`, password `maji1234` (browser-only test data).

1. **Customer (Wanjiku):** Find water → Kahawa Pure Water → choose 20 L **Refill** × 2 → Continue to delivery → Review → Confirm order (pay on delivery).
2. **Shop owner (Otieno):** Dashboard → Accept → Start preparing → assign **Brian** → Ready for pickup.
3. **Rider (Brian):** open the new delivery → Got it → Picked up → Confirm delivery. In Sandbox tools set the next prompt to "Customer cancels" to see the failure path, then "Customer pays" and Resend.
4. **Customer:** the order shows **Paid** with the M-Pesa receipt.

Also: sign up as a new customer (first order must be **Pay now**), sign in as Achieng to pay a failed order to the **till** and let the shop confirm the code, create a weekly schedule, open **About MajiKaribu**, and use the shop map in the footer.

## Media, map and licences

- **Hero video:** `public/videos/hero-water.mp4` (+ `hero-water.jpg` poster). Clip "A stream of transparent water fills a container" from [Mixkit](https://mixkit.co/free-stock-video/a-stream-of-transparent-water-fills-a-container-over-a-99933/), [Mixkit Stock Video Free License](https://mixkit.co/license/#videoFree). Compressed to ~1.9 MB, muted. Visitors with reduced motion or data saver get the still image. If the files are missing the hero falls back to the blue gradient.
- **Footer map:** [Leaflet](https://leafletjs.com/) with [OpenStreetMap](https://www.openstreetmap.org/copyright) tiles (attribution shown on the map). Markers come from `shopService.list()`, so with the real API they show verified shops automatically. For heavy production traffic set `VITE_MAP_TILE_URL` to a tile provider you have an account with.

## Business rules in the UI (Phase 0 §8a)

- Only **verified** shops are visible to customers.
- New customers pay before delivery; after one paid order, Pay on delivery unlocks.
- Water and bottle are priced separately; a refill pays only for water.
- Delivery fee = base fee for the first km(s) + price per extra km, within the shop's radius.
- After a failed prompt: resend up to 3 times, or pay to the shop's till; the **shop owner** confirms the code.
- Riders can never mark an order paid. Customers cancel free while Pending.
- Schedules: weekly on chosen days, or monthly on a day 1–28.

## How ordering works (no shopping cart)

1. **Choose a shop** on Find water (search, size chips, Open now, sort).
2. **Choose your water:** for each size pick **Refill** (swap your empty bottle, water price only) or **New bottle + water** (bottle price added). Each choice becomes a + / − counter. Your order panel (a bottom bar on phones) shows the running total.
3. **Delivery details:** address, phone, when, payment.
4. **Review and confirm:** every section has a Change link. Payment is an M-Pesa prompt after the rider delivers.

An order belongs to one shop. Choosing water from another shop asks before starting a new order. `/app/cart` redirects to checkout for old links.

## Structure

```
src/
  main.jsx              Bootstrap, providers (Auth, Toast, OrderDraft), router
  App.jsx               All routes, grouped by role (incl. /about)
  styles/               theme.css (brand colours, WCAG AA, interactions), components.css (shared component styles), landing.css, about.css
  layouts/              Public, Customer, Shop, Rider layouts
  routes/               ProtectedRoute (login + role), GuestOnlyRoute, RequireShop
  context/              AuthContext, OrderDraftContext (one-shop order in progress), ToastContext, ShopContext
  hooks/                useAsync, useInterval, useOrderBuilder, useReorder, useOrderAction, ...
  services/             apiClient (Axios + JWT refresh) and one service per resource
    mock/               localStorage database, seed data, M-Pesa simulator, serializers
  components/           common/, orders/, shops/, shop/, rider/, forms/, landing/, footer/
  pages/                public/, customer/, shop/, rider/, shared/, errors/
  utils/                constants, formatters, validators, pricing, estates
tests-e2e/              Playwright browser tests (see its README)
```

**How mock and real APIs are swapped:** pages only call service functions such as `orderService.accept(id)`. Each service has a `mock` and a `real` (Axios) implementation and picks one from `VITE_USE_MOCK`. The mock versions also enforce the rules the backend will (who can do what, valid status changes), so the screens already handle real error messages.

## Tests

See `tests-e2e/README.md`. Current results are in `docs/PHASE1-TEST-CHECKLIST.md`.

## Deploying to Vercel

Framework preset Vite, build `npm run build`, output `dist`. `vercel.json` rewrites all paths to `index.html` so deep links work. Set `VITE_API_URL` and `VITE_USE_MOCK` in Vercel's environment variables.
