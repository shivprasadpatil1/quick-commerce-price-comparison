# QuickCompare — Blinkit × Zepto Price Comparison + Multi-vendor Marketplace

B-Power Industries take-home task — AI-Powered Full-Stack Developer / Product Builder.
Submit by: Sunday, 13 Dec 2026 (Google Form)

**v2 — built 11 Dec 2026 from the approved v2 professional design** (`../DESIGN.md`).
Deep Emerald #0F7A5C + Slate #0F172A + White, Inter font, 16px cards.
Backend is the same tested FastAPI code as v1; the React frontend was restyled
and rebuilt screen-by-screen from the approved design prototypes.

## Tech — required stack only
- Frontend: React (Vite) + **Tailwind CSS v4** — `client/` (`@tailwindcss/vite`, `src/index.css` me `@import "tailwindcss"`)
- Code quality: **ESLint 9** — `client/eslint.config.js`, `npm run lint` — 0 errors
- Backend: Python FastAPI — `backend/`
- Database: PostgreSQL / Supabase — `backend/models.py`, `backend/database.py`
  Local test ke liye SQLite fallback hai; production me `.env` me `DATABASE_URL` se Postgres chalega.
- Automation: Playwright (data refresh approach — see `ARCHITECTURE.md`)
- AI tools: Muse / ChatGPT / Claude / Cursor
- Version control: GitHub

## Security — JWT + bcrypt + rate limiting (11 Dec evening add hua)
- **JWT auth** — `backend/auth.py`, PyJWT, token 1 ghante me expire. Login `access_token` deta hai, frontend `localStorage` me rakhta hai aur har protected call par `Authorization: Bearer <token>` bhejta hai.
- **bcrypt password hashing** — SHA-256 hata diya, direct `bcrypt` library. (passlib + bcrypt 4.1 ka bug aaya tha, isliye direct bcrypt use kiya.)
- **Password rules** — kam se kam 8 characters + kam se kam ek number, nahi to register 400.
- **Rate limiting** — login par 5 tries/minute per IP (slowapi), brute force rokne ke liye.
- **Role check server par** — vendor add/edit/delete sirf vendor role, approve/reject sirf admin role, order status sirf vendor/admin. Bina token ke 401, galat role par 403.
- **Security headers** — `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`.
- **CORS** — sirf `http://localhost:5173` allowed. Production me HTTPS se serve karo.
- **Secrets `.env` me** — `SECRET_KEY` aur `DATABASE_URL` code me nahi, `.env.example` me sample hai, `.gitignore` me `.env`, `.venv/`, `*.db` covered hain.
- Test (11 Dec, live): weak password → 400, bina token vendor add → 401, bina token approve → 401, customer token se vendor add → 403, vendor token se product add → success, login se JWT token mila.

## Run locally (laptop)
```bash
# Backend — terminal 1
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # optional: DATABASE_URL set karo for Postgres, nahi to SQLite
uvicorn main:app --reload --port 8000

# Frontend — terminal 2
cd client
npm install
npm run dev
```
- Frontend: http://localhost:5173
- Backend: http://localhost:8000
- API docs (FastAPI auto): http://localhost:8000/docs
- Pehli baar backend start hote hi DB khaali ho to 10 products + 2 vendors + demo users seed ho jate hain.

## Demo logins
| Role | Email | Password |
|---|---|---|
| Admin | admin@test.com | admin123 |
| Customer | customer@test.com | customer123 |
| Vendor 1 — Ramesh Kirana Store | vendor1@test.com | vendor123 |
| Vendor 2 — Suresh Fresh Mart | vendor2@test.com | vendor123 |

## Task 1 — Price Comparison (35 marks) ✅
- 10 products, Blinkit + Zepto dono ki price, MRP strike, discount %, In/Out of Stock, delivery time, last-updated time
- Home: trending chips (Milk, Salt, Atta, Oil, Maggi, Bread) + trending products grid
- Search (naam / brand / category), Sort (Low to High / High to Low), Filters (In Stock only, Blinkit / Zepto only)
- Compare view: dono platform ke cards, sabse sasti price green “Best price” se highlight, “You save ₹X”, Add cheapest to cart
- Test: `GET /api/products?search=milk` → Amul Milk, Blinkit ₹34 / Zepto ₹32

## Task 2 — Multi-vendor Marketplace (30 marks) ✅
- Roles: Customer, Vendor, Admin — `POST /api/auth/register`, `POST /api/auth/login`
- 2 approved vendors seeded: Ramesh Kirana Store, Suresh Fresh Mart — 10 products unme baante hue hain
- Customer: marketplace grid (vendor name + stock), product detail (qty +/−, Add to Cart), cart (qty +/−, remove), checkout (address + UPI / Card / COD + order summary → Order id + status Placed), order history
- Vendor: register (status Pending) → Admin approve/reject → dashboard: products table + Add / Edit / Delete, apne orders + status update
- Admin: vendors table (Approve / Reject), all products table, all orders table (status update), categories list
- Bonus: order vendor-wise split hota hai, har item par 10% commission calculate hota hai
- Test: order Milk x2 + Salt x1 = ₹90, payment ₹90 (UPI) success

## Task 3 — Backend & database (15 marks) ✅
- 9 tables: platforms, products, product_prices, users, vendors, categories, orders, order_items, payments
- 23 REST APIs total (Task 1: 4, Marketplace: 16, Payments: 3)
- Full design in `ARCHITECTURE.md`: ER relationships, table columns, API list, auth note, data flow

## APIs
- Task 1: `GET /api/products?search=milk`, `GET /api/products/1`, `GET /api/platforms`
- Auth: `POST /api/auth/register`, `POST /api/auth/login`
- Vendors: `POST /api/vendors/register`, `GET /api/vendors`, `POST /api/vendors/{id}/approve`, `POST /api/vendors/{id}/reject`
- Products: `GET /api/marketplace/products?search=&category=`, `POST /api/marketplace/products`, `PUT /api/marketplace/products/{id}`, `DELETE /api/marketplace/products/{id}`
- Orders: `POST /api/orders`, `GET /api/orders?customer_id=`, `GET /api/orders/all`, `GET /api/vendor/orders?vendor_id=`, `PUT /api/orders/{id}/status`
- Payments: `POST /api/payments`, `GET /api/payments?order_id=`, `GET /api/payments/all`

## Task 5 — Technical explanation (10 marks) ✅
- `TECHNICAL_EXPLANATION.md`: 8 short answers — kya banaya, stack kyun, price compare kaise, marketplace kaise, commission/payment kaise, data kaise, AI tools kaise use kiye, hardest part + improvements

## Honest note — JWT auth
**JWT token auth ab implement hai** (11 Dec evening) — upar Security section dekho. Baaki improvement: refresh token aur
login ke baad purane SHA-256 demo users ka bcrypt upgrade — abhi login par SHA-256 fallback se kaam chalta hai, naya register
seed hamesha bcrypt se hota hai.

## Baaki — Sunday 13 Dec submit se pehle
- [ ] GitHub repo `quick-commerce-compare` banao aur push karo (Task 4, 10 marks — commits per task)
- [ ] Google Form se submit karo: https://forms.gle/XHEBKJoaSbwHq2X77 — GitHub link + TECHNICAL_EXPLANATION.md ke answers
- [ ] Laptop par ek baar run karke check karo (backend `uvicorn main:app --reload --port 8000`, frontend `npm run dev`)
