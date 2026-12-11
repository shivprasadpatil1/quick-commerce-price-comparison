# Seed data — Task 1 ke 10 products + Task 2 marketplace (2 vendors, 5+ products)
# Chalao:  cd backend  &&  python seed.py
# Ya backend start hote hi main.py khud seed kar deta hai, agar DB khaali ho.
from datetime import datetime
from database import Base, engine, SessionLocal
from models import Platform, Product, ProductPrice, User, Vendor, Category
from auth import hash_pw as _hash  # bcrypt — SHA-256 ki jagah

PRODUCTS = [
    ("Amul Milk 500ml", "Amul", "500ml", "Dairy", None,
     [("Blinkit", 34, 36, True, "10 mins"), ("Zepto", 32, 36, True, "12 mins")]),
    ("Tata Salt 1kg", "Tata", "1kg", "Grocery", None,
     [("Blinkit", 28, 30, True, "10 mins"), ("Zepto", 26, 30, True, "12 mins")]),
    ("Aashirvaad Atta 5kg", "Aashirvaad", "5kg", "Grocery", None,
     [("Blinkit", 265, 280, True, "10 mins"), ("Zepto", 259, 280, True, "12 mins")]),
    ("Fortune Oil 1L", "Fortune", "1L", "Grocery", None,
     [("Blinkit", 145, 160, True, "10 mins"), ("Zepto", 149, 160, True, "12 mins")]),
    ("Maggi 70g", "Maggi", "70g", "Grocery", None,
     [("Blinkit", 14, 15, True, "10 mins"), ("Zepto", 15, 15, True, "12 mins")]),
    ("Parle-G 200g", "Parle-G", "200g", "Snacks", None,
     [("Blinkit", 25, 28, True, "10 mins"), ("Zepto", 23, 28, True, "12 mins")]),
    ("Coca-Cola 750ml", "Coca-Cola", "750ml", "Beverages", None,
     [("Blinkit", 40, 45, True, "10 mins"), ("Zepto", 38, 45, True, "12 mins")]),
    ("Onion 1kg", "Fresh", "1kg", "Vegetables", None,
     [("Blinkit", 32, 35, False, "10 mins"), ("Zepto", 30, 35, True, "12 mins")]),
    ("Banana 1 dozen", "Fresh", "1 dozen", "Fruits", None,
     [("Blinkit", 45, 50, True, "10 mins"), ("Zepto", 48, 50, True, "12 mins")]),
    ("Bread 400g", "Britannia", "400g", "Bakery", None,
     [("Blinkit", 38, 42, True, "10 mins"), ("Zepto", 36, 42, True, "12 mins")]),
]

def seed_db(db):
    # Platforms
    platforms = {}
    for name in ("Blinkit", "Zepto"):
        p = db.query(Platform).filter_by(name=name).first()
        if not p:
            p = Platform(name=name)
            db.add(p); db.commit()
        platforms[name] = p

    # Task 1 products
    if db.query(Product).count() == 0:
        now = datetime.now()
        for name, brand, qty, category, image, prices in PRODUCTS:
            product = Product(name=name, brand=brand, qty=qty, category=category, image=image)
            db.add(product); db.commit()
            for platform_name, price, mrp, in_stock, delivery_time in prices:
                discount = round((mrp - price) / mrp * 100, 1) if mrp else 0
                db.add(ProductPrice(product_id=product.id, platform_id=platforms[platform_name].id,
                                    price=price, mrp=mrp, discount=discount,
                                    in_stock=in_stock, delivery_time=delivery_time, last_updated=now))
            db.commit()
        print(f"Seeded: 2 platforms, {len(PRODUCTS)} products, {len(PRODUCTS) * 2} prices.")
    else:
        print("Products already seeded, kuch nahi badla.")

    # Categories
    for cname in ("Dairy", "Grocery", "Snacks", "Beverages", "Vegetables", "Fruits", "Bakery"):
        if not db.query(Category).filter_by(name=cname).first():
            db.add(Category(name=cname))
    db.commit()

    # Task 2: demo users — admin, customer, 2 vendors (approved)
    # Login: admin@test.com / admin123, customer@test.com / customer123,
    # vendor1@test.com / vendor123, vendor2@test.com / vendor123
    def get_user(email, name, role, pw):
        u = db.query(User).filter_by(email=email).first()
        if not u:
            u = User(name=name, email=email, password_hash=_hash(pw), role=role)
            db.add(u); db.commit(); db.refresh(u)
        return u

    admin = get_user("admin@test.com", "Admin", "admin", "admin123")
    customer = get_user("customer@test.com", "Demo Customer", "customer", "customer123")
    v1_user = get_user("vendor1@test.com", "Ramesh Kirana", "vendor", "vendor123")
    v2_user = get_user("vendor2@test.com", "Suresh Fresh", "vendor", "vendor123")

    vendors = {}
    for user, shop in ((v1_user, "Ramesh Kirana Store"), (v2_user, "Suresh Fresh Mart")):
        v = db.query(Vendor).filter_by(user_id=user.id).first()
        if not v:
            v = Vendor(user_id=user.id, shop_name=shop, status="approved")
            db.add(v); db.commit(); db.refresh(v)
        vendors[shop] = v

    # 10 products ko 2 vendors me baanto, selling_price + stock set karo
    products = db.query(Product).order_by(Product.id).all()
    for i, p in enumerate(products):
        if p.vendor_id is None:
            v = vendors["Ramesh Kirana Store"] if i % 2 == 0 else vendors["Suresh Fresh Mart"]
            p.vendor_id = v.id
            # selling_price = sabse sasti Blinkit/Zepto price
            if p.prices:
                p.selling_price = min(pr.price for pr in p.prices)
            p.stock = 100
    db.commit()
    print("Seeded marketplace: admin, customer, 2 approved vendors, 7 categories, 10 products assigned.")

if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_db(db)
    finally:
        db.close()
