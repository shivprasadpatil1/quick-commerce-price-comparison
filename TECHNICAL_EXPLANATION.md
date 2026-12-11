# Task 5 — Technical Explanation (10 marks)

Short, simple answers — for the Google Form and for viva / interview.
Written in my own words, from the code I built and tested.

## 1. What did I build?

Two apps in one project, `quick-commerce-compare`:

- **Task 1 — Price comparison (35 marks):** a Blinkit vs Zepto grocery price
  comparison site. Search a product, see both prices, discount, stock,
  delivery time and last-updated time. The cheapest price is highlighted green.
- **Task 2 — Multi-vendor marketplace (30 marks):** Customer, Vendor and Admin
  roles. Customer buys, Vendor sells, Admin approves vendors.
- **Task 3 — Backend & database (15 marks):** 9 tables, 23 REST APIs, and a
  Payments table. Full design is in `ARCHITECTURE.md`.

## 2. Which tech stack, and why?

The PDF's required stack, only that stack:

- **Frontend — React (Vite):** fast, component-based, good for product cards,
  search and filters.
- **Backend — Python FastAPI:** fast to write, auto-generates API docs at
  `/docs`, good with database models.
- **Database — PostgreSQL / Supabase:** relational data fits this project —
  products, vendors, orders and payments are all linked. Local testing uses
  SQLite fallback, same code, set `DATABASE_URL` for Postgres.
- **Automation — Playwright:** planned for real price refresh (approach only,
  not live scraping in this submission).

I did not use MERN here, even though that is my main stack, because the
task PDF asked for this stack.

## 3. How does price comparison work?

Products and prices are separate tables. `products` holds name, brand, qty
and category. `product_prices` holds one row per product per platform —
price, MRP, discount %, in-stock, delivery time, last-updated time.

`GET /api/products?search=milk` returns the product with both platform
prices. The frontend compares them and highlights the lowest price in green.
Example, tested: Amul Milk 500ml — Blinkit ₹34, Zepto ₹32, so Zepto is
highlighted as lowest.

## 4. How does the marketplace work?

- **Vendor registers** — status starts as `pending`. **Admin approves** it.
  Only an approved vendor can add products.
- **Customer** sees products, searches, filters by category, adds to cart,
  checks out. Checkout creates one Order and one OrderItem per product.
- **Vendor** adds / edits / deletes their own products, sets price and stock,
  and sees only their own orders.
- **Admin** sees all vendors and all orders, and approves or rejects vendors.

Seeded demo: 2 approved vendors — Ramesh Kirana Store and Suresh Fresh Mart —
sharing the same 10 products. Demo logins: admin@test.com / admin123,
customer@test.com / customer123, vendor1@test.com / vendor123.

## 5. How are orders, commission and payments calculated?

- **Order total** = sum of (price × qty) for all items.
  Tested: Milk ×2 (₹32) + Salt ×1 (₹26) = ₹90.
- **Commission** = 10% of each item's price × qty, stored on the OrderItem.
  Tested: ₹6.40 + ₹2.60 = ₹9.00 on that ₹90 order. Each item also stores its
  `vendor_id`, so the order is split vendor-wise.
- **Payment:** `POST /api/payments` with order_id, amount and method
  (UPI / Card / COD). The API checks the amount equals the order total —
  a wrong amount is rejected with 400. Tested: ₹90 payment succeeded,
  ₹50 payment for the same order was rejected.

## 6. How was the data collected?

This submission uses seed data (`backend/seed.py`): 10 real grocery products
with realistic Blinkit / Zepto prices. No live scraping was done, because
scraping without permission is not the right approach for a submission.

For production, the plan is: official / affiliate API first; if there is
none, Playwright with permission, rate limits, refresh every 15 minutes;
match products by lowercase name + brand + qty.

## 7. How did I use AI tools? (Task 4)

I used Muse / ChatGPT / Claude for planning, boilerplate code, and debugging.
I reviewed every suggestion, tested the APIs myself, and fixed errors myself.
I did not copy-paste blindly — for example, I changed the whole backend from
Node/Express to FastAPI myself when I re-read the PDF and saw the required
stack was Python, not MERN.

GitHub: repo `quick-commerce-compare`, commits per task
(Task 1, Task 2, Task 3 + explanation). README has run steps and test results.

## 8. What was the hardest part, and what would I improve?

The hardest part was the vendor-wise order split — one checkout, many
vendors, commission per item, stock update per product. I solved it by
storing `vendor_id` and `commission` on every OrderItem.

What I would improve next: JWT token auth on every protected endpoint,
a real payment gateway instead of recording payment status, a Playwright
job to refresh prices every 15 minutes, and pagination on product lists.
