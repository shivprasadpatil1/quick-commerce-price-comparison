# QuickCompare — Blinkit × Zepto Price Comparison + Multi-Vendor Marketplace

QuickCompare is a full-stack web application that compares grocery prices across
Blinkit and Zepto, and provides a multi-vendor marketplace with customer, vendor
and admin roles.

## Features

- **Price Comparison** — Search products and compare Blinkit vs Zepto prices,
  MRP, discount, stock status, delivery time and last-updated time. The lowest
  in-stock price is highlighted, with savings shown.
- **Marketplace** — Browse products by vendor and category, view product details,
  add to cart, checkout and view order history.
- **Vendor Dashboard** — Register as a vendor, manage products (add / edit /
  delete), view orders and update order status. Vendors become active after
  admin approval.
- **Admin Dashboard** — Approve or reject vendors, manage products and orders.
- **Orders & Payments** — Orders are split vendor-wise with a 10% platform
  commission calculated per item. Payments are recorded against the order total.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS v4 |
| Backend | Python 3.12, FastAPI, Uvicorn |
| Database | PostgreSQL / Supabase (SQLite fallback for local development) |
| Auth | JWT, bcrypt |
| Code Quality | ESLint 9 |
| Automation | Playwright (data refresh approach, see `ARCHITECTURE.md`) |

## Project Structure

```
code/
├── backend/            # FastAPI app — main.py, marketplace.py, auth.py, models.py, seed.py
└── client/             # React + Vite app — src/App.jsx, src/App.css
```

## Getting Started

### Prerequisites

- Python 3.12+
- Node.js 18+

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### Frontend

```bash
cd client
npm install
npm run dev
```

App: http://localhost:5173

On first run, the backend seeds 10 products, 2 vendors and demo users
automatically when the database is empty.

## Environment Variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. If empty, local SQLite is used. |
| `SECRET_KEY` | Secret used to sign JWT tokens. Set a long random value in production. |

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@test.com | admin123 |
| Customer | customer@test.com | customer123 |
| Vendor — Ramesh Kirana Store | vendor1@test.com | vendor123 |
| Vendor — Suresh Fresh Mart | vendor2@test.com | vendor123 |

## API Overview

- `GET /api/products?search=milk` — Price comparison products
- `GET /api/products/{id}` — Product detail with platform prices
- `POST /api/auth/register` / `POST /api/auth/login` — Auth, returns JWT
- `GET /api/vendors` — Vendor list
- `POST /api/vendors/{id}/approve` / `POST /api/vendors/{id}/reject` — Admin only
- `GET /api/marketplace/products` — Marketplace products
- `POST /api/orders` — Create order
- `POST /api/payments` — Record payment

Full API list and database design: `ARCHITECTURE.md`

## Security

- JWT authentication with 1-hour token expiry; protected endpoints require
  a valid `Authorization: Bearer` token.
- Passwords are hashed with bcrypt. Registration requires a minimum of
  8 characters including at least one digit.
- Login is rate-limited to 5 attempts per minute per IP.
- Role-based access is enforced on the server: vendor actions require the
  vendor role, admin actions require the admin role.
- Secrets are loaded from `.env` and never committed to the repository.
