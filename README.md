# MajiKaribu 💧

**Order clean drinking water refills to your door. Pay with M-Pesa only after delivery.**

MajiKaribu connects homes and offices in Kenya with verified water refill shops nearby. Customers order or schedule 5–20 L refills, a rider swaps the bottle at the door, and an M-Pesa STK Push prompt is sent so the customer pays only after the water arrives.

🔗 **Live app:** <frontend link>
🔗 **API docs:** <backend link>/api/docs/

---

## The Problem
Getting drinking water refills in Kenya often means carrying heavy bottles to a shop, calling vendors who may not pick up, or paying upfront and hoping the delivery comes. Customers also can't easily tell whether a refill shop is safe and certified.

## The Solution
MajiKaribu brings refills online:
- **Order in a few taps** from verified shops near you
- **Schedule repeat deliveries** (for example, every Monday) so you never run out
- **Pay on delivery** through M-Pesa, so you pay only after you receive your water
- **Track your order** from placed to delivered

## User Roles
| Role | What they can do |
|---|---|
| **Customer** | Browse nearby shops, order or schedule refills, track orders, pay via M-Pesa |
| **Shop Owner** | Manage products and prices, accept orders, assign riders, view revenue |
| **Rider** | View assigned deliveries, mark orders delivered, which sends the payment prompt |
| **Admin** | Verify shops, manage users, oversee orders and payments |

## How It Works
1. The customer chooses a shop and bottle size, then places or schedules an order.
2. The shop accepts the order and assigns a rider.
3. The rider delivers, swaps the bottle, and taps **Delivered**.
4. The customer receives an **M-Pesa STK Push** and enters their PIN.
5. M-Pesa confirms the payment and the order is marked **Paid**.

## Tech Stack
**Frontend:** React (Vite), React Router, Context API, Bootstrap, Axios
**Backend:** Python, Django, Django REST Framework, JWT authentication, drf-spectacular (Swagger)
**Database:** PostgreSQL (SQLite for local development)
**Payments:** Safaricom M-Pesa Daraja API (STK Push, callbacks, transaction status query)
**Deployment:** <Render/Railway> for the backend, <Vercel/Netlify> for the frontend

## Project Structure
```
majikaribu/
├── backend/    # Django REST API (accounts, shops, orders, schedules, payments, notifications)
├── frontend/   # React + Vite web app
└── docs/       # Planning and design documents
```

## Running Locally

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # On Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # then add your own keys
python manage.py migrate
python manage.py seed_sample_data
python manage.py runserver
```
The API runs at http://127.0.0.1:8000, and the Swagger docs are at `/api/docs/`.

### Frontend
```bash
cd frontend
npm install
copy .env.example .env       # set the API URL
npm run dev
```
The app runs at http://localhost:5173.

## Environment Variables
Copy each `.env.example` file to `.env` and fill in your values, including the Django secret key, database URL and M-Pesa Daraja sandbox credentials. **Never commit `.env` files.**

## Business Model
- A small **commission on each order** paid by partner shops
- A **monthly subscription** for shops that want premium listing and analytics
- **Delivery fees** shared with riders

## Future Plans
- Native mobile app for customers and riders
- Live rider tracking on a map
- Loyalty points and referral rewards
- Expansion to more towns across Kenya

## Author
**Martin Kioko**
GitHub: [@33Martin22](https://github.com/33Martin22)
