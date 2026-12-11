# MajiKaribu API (Django REST Framework)

The backend for MajiKaribu: customers order or schedule drinking-water refills from verified shops, the shop assigns a rider, and the customer pays with an **M-Pesa STK Push after delivery**.

| | |
|---|---|
| Framework | Django 5.2 LTS, Django REST Framework 3.18 |
| Login | JWT (Simple JWT): access token 30 min, refresh token 7 days |
| Database | SQLite on your PC, PostgreSQL when `DATABASE_URL` is set |
| Docs | Swagger UI at `/api/v1/docs/`, ReDoc at `/api/v1/redoc/`, OpenAPI file at `/api/v1/schema/` |
| Payments | Safaricom Daraja: STK Push, callback, transaction status query; plus a shop-confirmed till fallback |
| Tests | 54 automated tests (`python manage.py test`) |

---

## 1. Run it on Windows

You need **Python 3.12 or 3.13** from [python.org](https://www.python.org/downloads/). During setup, tick **"Add python.exe to PATH"**.

Open a terminal in VS Code (Ctrl + `) inside the `majikaribu` folder:

```powershell
cd backend
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_sample_data
python manage.py createsuperuser
python manage.py runserver
```

- If PowerShell says *"running scripts is disabled"*, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, answer **Y**, and activate again. (Or use a **Command Prompt** terminal instead of PowerShell.)
- Open **http://127.0.0.1:8000/api/v1/docs/** to see and try every endpoint.
- Open **http://127.0.0.1:8000/admin/** and log in with the superuser you just created.
- Next time you only need: `cd backend`, `.venv\Scripts\activate`, `python manage.py runserver`.

`seed_sample_data` loads the same shops, riders and orders as the frontend's sandbox. Sample logins use the password **maji1234**: `wanjiku@example.com` (customer), `otieno@example.com` (shop owner), `brian@example.com` (rider). Run `python manage.py seed_sample_data --reset` to start again. The command refuses to run when `DEBUG=False`, so it can't fill the live site by accident.

### Try it in Swagger
1. `POST /api/v1/auth/token/` with `{"email": "wanjiku@example.com", "password": "maji1234"}`.
2. Copy the `access` value, click **Authorize** (top right) and paste it.
3. Try `GET /api/v1/orders/`.

### Try it in Postman
Import `docs/MajiKaribu.postman_collection.json`. Run the folders in order: the login requests save their tokens, and "Place order" saves the order id, so the whole journey (order → accept → prepare → assign rider → ready → pick up → delivered → M-Pesa paid) runs by itself.

---

## 2. Settings (`.env`)

All secrets and machine-specific values live in `.env` (copied from `.env.example`). `.env` is in `.gitignore`, so it is never pushed to GitHub.

| Variable | What it does |
|---|---|
| `SECRET_KEY` | Django's signing key. Make one: `python -c "import secrets; print(secrets.token_urlsafe(50))"` |
| `DEBUG` | `True` on your PC, `False` on the live server |
| `ALLOWED_HOSTS` | Host names that may serve the API |
| `CORS_ALLOWED_ORIGINS` | Where the React app runs, e.g. `http://localhost:5173` |
| `DATABASE_URL` | Empty = SQLite. PostgreSQL: `postgres://USER:PASSWORD@localhost:5432/majikaribu` |
| `MPESA_ENV` | `simulate`, `sandbox` or `production` (see below) |
| `MPESA_*` | Daraja keys and callback settings |

### Using PostgreSQL on your PC (optional)
1. Install PostgreSQL and pgAdmin, then create a database called `majikaribu`.
2. In `.env`: `DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/majikaribu`
3. Run `python manage.py migrate` and `python manage.py seed_sample_data` again.

---

## 3. M-Pesa (Daraja)

### How a payment works
```
Rider taps "Delivered"
  → API: POST /mpesa/stkpush/v1/processrequest   (Payment row: pending)
  → Customer's phone shows the M-Pesa PIN prompt
  → Safaricom POSTs the result to /api/v1/payments/mpesa/callback/<secret>/
  → API marks the Payment success/failed and the Order paid (or "payment failed")
No callback after 90 s? → API asks Safaricom: /mpesa/stkpushquery/v1/query
```

### Three modes (`MPESA_ENV`)
| Mode | Use it for | Needs |
|---|---|---|
| `simulate` (default) | Building and testing on your PC with no internet or keys | Nothing. A fake Safaricom answers after `MPESA_SIMULATE_SECONDS` (6 s) with `MPESA_SIMULATE_OUTCOME` (`success`, `failed`, `timeout`) |
| `sandbox` | Real Daraja test system, prompts go to the Safaricom test phone | Consumer key and secret, shortcode, passkey, a **public HTTPS callback URL** |
| `production` | Real money | Safaricom "Go Live" approval and your own paybill or till |

### Switching to the Daraja sandbox
1. Create an account at [developer.safaricom.co.ke](https://developer.safaricom.co.ke), go to **My Apps**, create an app with **M-Pesa Express (Lipa Na M-Pesa Online)**, and copy the **Consumer Key** and **Consumer Secret**.
2. On the M-Pesa Express test page, copy the sandbox **Business Short Code** (174379) and the **Passkey**.
3. Safaricom must reach your callback URL over HTTPS. Either deploy the API (Render/Railway) or, on your PC, run a tunnel such as `ngrok http 8000` and use the `https://…ngrok…` address it prints (also add that host to `ALLOWED_HOSTS`).
4. Fill in `.env`:
   ```
   MPESA_ENV=sandbox
   MPESA_CONSUMER_KEY=...
   MPESA_CONSUMER_SECRET=...
   MPESA_SHORTCODE=174379
   MPESA_PASSKEY=...
   MPESA_CALLBACK_BASE_URL=https://your-public-address
   MPESA_CALLBACK_SECRET=any-long-random-text
   ```
5. Restart `runserver`. Missing keys never crash an order: the payment is recorded as failed with the message "M-Pesa is not set up yet. Missing: …".

### Payment rules the API enforces
- Only **Safaricom** (callback or status query) or the **shop owner confirming a till code** can mark a payment successful. No endpoint lets a rider or customer set "paid".
- Callbacks are only accepted with the secret in the URL, only for prompts we created, and only once (duplicates are ignored). If the amount paid doesn't match the order, it is not accepted.
- After a failed or timed-out prompt, the rider or customer can resend it, up to **3 prompts** for a delivered order. After that, the customer pays the shop's till by hand and types the M-Pesa code, and the shop owner confirms or rejects it.
- **New customers pay first:** until a customer has one paid order, every order is "pay now" (STK at checkout) and the shop only sees it after payment.
- A customer with a delivered but unpaid order cannot place a new one.

---

## 4. API overview (`/api/v1/`)

| Area | Endpoints |
|---|---|
| Auth | `POST auth/register/` · `POST auth/token/` · `POST auth/token/refresh/` · `GET/PATCH auth/me/` · `POST auth/change-password/` |
| Shops (public) | `GET shops/?search=&estate=&size=&open_now=&lat=&lng=&ordering=` · `GET shops/{id}/` · `GET shops/{id}/products/` · `GET shops/{id}/products/{pid}/` |
| My shop | `GET/POST/PATCH my-shop/` · `POST my-shop/documents/` · CRUD `my-shop/products/` · `GET/POST/PATCH my-shop/riders/` · `GET my-shop/sales/summary/?days=7` |
| Customer | CRUD `addresses/` · CRUD `schedules/` + `pause/` `resume/` |
| Orders | `GET/POST orders/` (`?status=a,b&search=`) · `GET orders/{id}/` · `POST orders/quote/` · `GET orders/payment-options/` |
| Order actions | customer: `cancel/` · shop: `accept/` `reject/` `prepare/` `assign-rider/` `ready/` · rider: `acknowledge/` `pick-up/` `confirm-delivery/` `fail-delivery/` |
| Payments | `POST orders/{id}/payments/retry/` · `POST orders/{id}/payments/manual/` · `GET payments/` · `POST payments/{id}/verify/` · `POST payments/{id}/query/` · `POST payments/mpesa/callback/{secret}/` |
| Other | `GET rider/me/` · `GET notifications/` · `POST notifications/{id}/read/` · `POST notifications/read-all/` · `GET /health/` |

Lists are paginated: `{ "count", "next", "previous", "results" }`, 50 per page (`?page_size=` up to 200). Every error has a readable `detail` plus field errors, e.g. `{"detail": "Choose a delivery address.", "address_id": ["Choose a delivery address."]}`.

### Who can see what
- **Customers:** only their own addresses, orders, schedules, payments and notifications.
- **Shop owners:** only their own shop's products, riders, orders and payments. Pay-now orders appear only after payment.
- **Riders:** only orders assigned to them.
- **Admins** use Django Admin: verify or suspend shops (with their documents), view orders and payments. Payments are read-only there.

### Order lifecycle
```
awaiting_payment ─paid─▶ pending                         (new customers / pay now)
pending ─▶ accepted ─▶ preparing ─▶ ready ─▶ out_for_delivery ─▶ delivered ─▶ paid
pending ─▶ rejected | cancelled          out_for_delivery ─▶ failed_delivery
```
Any other jump is refused with a message such as *An order that is "pending" cannot become "preparing".*

---

## 5. Scheduled jobs

| Command | When | What |
|---|---|---|
| `python manage.py create_scheduled_orders` | Daily at about 18:00 | Creates tomorrow's orders from active schedules. Safe to run twice. Skips (and notifies) customers who have no paid order yet, or have an unpaid one |
| `python manage.py check_pending_payments` | Every 5 minutes | Asks Safaricom about prompts that never got a callback |

On Render these are **Cron Jobs**. On Windows you can run them by hand, or with Task Scheduler.

---

## 6. Project layout

```
backend/
  config/            settings.py (reads .env), urls.py
  apps/
    core/            pricing (distance + delivery fee), phone validation, permissions, error format, test helpers
    accounts/        User (email login, role, phone), Address, register/login/profile, seed_sample_data command
    shops/           Shop, VerificationDocument, Product, RiderProfile, public discovery, "my shop", sales summary
    orders/          Order, OrderItem, OrderEvent, the status rules (services.py), all order actions
    payments/        Payment, Daraja client (mpesa.py), payment rules (services.py), callback, till check
    schedules/       Schedule, ScheduleItem, create_scheduled_orders command
    notifications/   Notification and notify()
  docs/              Postman collection
```

## 7. Tests

```powershell
python manage.py test
```
The 54 tests cover sign-up and login, phone formats, role permissions, shop verification, delivery-fee maths, the whole order journey, the "new customers pay first" and "unpaid order" rules, M-Pesa callbacks (success, duplicate, wrong secret, wrong amount), 3 resend attempts, the till fallback, schedules, notifications and the Swagger docs, plus the exact requests sent to Daraja (with the network faked). M-Pesa runs in simulate mode during tests, so no internet is needed.
