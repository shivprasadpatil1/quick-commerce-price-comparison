from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import or_
from slowapi import Limiter
from slowapi.util import get_remote_address
from database import get_db
from models import User, Vendor, Category, Product, Order, OrderItem, Payment
from auth import hash_pw, verify_pw, validate_password, create_token, get_current_user, require_role

limiter = Limiter(key_func=get_remote_address)
router = APIRouter()
COMMISSION_RATE = 0.10  # 10% platform commission — bonus feature

def user_to_dict(u):
    return {"id": u.id, "name": u.name, "email": u.email, "role": u.role}

def marketplace_product_to_dict(p):
    # Marketplace price: selling_price ho to wahi, nahi to Blinkit/Zepto me sabse sasta
    price = p.selling_price
    if price is None and p.prices:
        price = min(pr.price for pr in p.prices)
    return {
        "id": p.id, "name": p.name, "brand": p.brand, "qty": p.qty,
        "category": p.category, "price": price, "stock": p.stock,
        "vendor_id": p.vendor_id,
        "vendor": p.vendor.shop_name if p.vendor else None,
    }

# --- Auth: Customer / Vendor / Admin — JWT + bcrypt + password rules ---
@router.post("/api/auth/register")
def register(data: dict, db: Session = Depends(get_db)):
    if db.query(User).filter_by(email=data["email"]).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    validate_password(data["password"])
    role = data.get("role", "customer")
    if role not in ("customer", "vendor", "admin"):
        role = "customer"
    u = User(name=data["name"], email=data["email"],
             password_hash=hash_pw(data["password"]), role=role)
    db.add(u); db.commit(); db.refresh(u)
    return {**user_to_dict(u), "access_token": create_token(u), "token_type": "bearer"}

@router.post("/api/auth/login")
@limiter.limit("5/minute")
def login(request: Request, data: dict, db: Session = Depends(get_db)):
    u = db.query(User).filter_by(email=data["email"]).first()
    if not u or not verify_pw(data["password"], u.password_hash):
        raise HTTPException(status_code=401, detail="Wrong email or password")
    return {**user_to_dict(u), "access_token": create_token(u), "token_type": "bearer"}

# --- Vendor registration + Admin approval ---
@router.post("/api/vendors/register")
def vendor_register(data: dict, db: Session = Depends(get_db)):
    # data: name, email, password, shop_name
    if db.query(User).filter_by(email=data["email"]).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    validate_password(data["password"])
    u = User(name=data["name"], email=data["email"],
             password_hash=hash_pw(data["password"]), role="vendor")
    db.add(u); db.commit(); db.refresh(u)
    v = Vendor(user_id=u.id, shop_name=data["shop_name"], status="pending")
    db.add(v); db.commit(); db.refresh(v)
    return {"vendor_id": v.id, "shop_name": v.shop_name, "status": v.status, "user": user_to_dict(u)}

@router.get("/api/vendors")
def list_vendors(db: Session = Depends(get_db)):
    out = []
    for v in db.query(Vendor).all():
        out.append({"id": v.id, "shop_name": v.shop_name, "status": v.status,
                    "owner": v.user.name if v.user else None, "email": v.user.email if v.user else None})
    return out

@router.post("/api/vendors/{vendor_id}/approve")
def approve_vendor(vendor_id: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    v = db.query(Vendor).filter_by(id=vendor_id).first()
    if not v: raise HTTPException(status_code=404, detail="Vendor not found")
    v.status = "approved"; db.commit()
    return {"id": v.id, "shop_name": v.shop_name, "status": v.status}

@router.post("/api/vendors/{vendor_id}/reject")
def reject_vendor(vendor_id: int, db: Session = Depends(get_db), admin: User = Depends(require_role("admin"))):
    v = db.query(Vendor).filter_by(id=vendor_id).first()
    if not v: raise HTTPException(status_code=404, detail="Vendor not found")
    v.status = "rejected"; db.commit()
    return {"id": v.id, "shop_name": v.shop_name, "status": v.status}

@router.get("/api/categories")
def list_categories(db: Session = Depends(get_db)):
    return [{"id": c.id, "name": c.name} for c in db.query(Category).all()]

# --- Marketplace: Customer product list / search / category ---
@router.get("/api/marketplace/products")
def list_marketplace_products(search: str = Query(default=""), category: str = Query(default=""),
                              db: Session = Depends(get_db)):
    q = db.query(Product)
    if search.strip():
        like = f"%{search.strip()}%"
        q = q.filter(or_(Product.name.ilike(like), Product.brand.ilike(like), Product.category.ilike(like)))
    if category.strip():
        q = q.filter(Product.category == category.strip())
    return [marketplace_product_to_dict(p) for p in q.order_by(Product.id).all()]

# --- Vendor: add / edit / delete product — sirf logged-in vendor ---
@router.post("/api/marketplace/products")
def add_product(data: dict, db: Session = Depends(get_db), vendor_user: User = Depends(require_role("vendor"))):
    v = db.query(Vendor).filter_by(id=data["vendor_id"]).first()
    if not v: raise HTTPException(status_code=404, detail="Vendor not found")
    if v.status != "approved":
        raise HTTPException(status_code=400, detail="Vendor not approved yet")
    p = Product(name=data["name"], brand=data.get("brand", ""), qty=data.get("qty", ""),
                category=data.get("category", "Grocery"), selling_price=data["price"],
                stock=data.get("stock", 100), vendor_id=v.id)
    db.add(p); db.commit(); db.refresh(p)
    return marketplace_product_to_dict(p)

@router.put("/api/marketplace/products/{product_id}")
def edit_product(product_id: int, data: dict, db: Session = Depends(get_db), vendor_user: User = Depends(require_role("vendor"))):
    p = db.query(Product).filter_by(id=product_id).first()
    if not p: raise HTTPException(status_code=404, detail="Product not found")
    if "price" in data: p.selling_price = data["price"]
    if "stock" in data: p.stock = data["stock"]
    if "name" in data: p.name = data["name"]
    db.commit(); db.refresh(p)
    return marketplace_product_to_dict(p)

@router.delete("/api/marketplace/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db), vendor_user: User = Depends(require_role("vendor"))):
    p = db.query(Product).filter_by(id=product_id).first()
    if not p: raise HTTPException(status_code=404, detail="Product not found")
    db.delete(p); db.commit()
    return {"deleted": product_id}

# --- Orders: checkout, vendor-wise split, commission ---
@router.post("/api/orders")
def create_order(data: dict, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # data: {customer_id, items: [{product_id, qty}]}
    customer = db.query(User).filter_by(id=data["customer_id"]).first()
    if not customer: raise HTTPException(status_code=404, detail="Customer not found")
    order = Order(customer_id=customer.id, total_amount=0, status="placed")
    db.add(order); db.commit(); db.refresh(order)
    total = 0.0
    for it in data["items"]:
        p = db.query(Product).filter_by(id=it["product_id"]).first()
        if not p: continue
        qty = it.get("qty", 1)
        if p.stock < qty:
            raise HTTPException(status_code=400, detail=f"{p.name} out of stock")
        price = p.selling_price if p.selling_price is not None else min(pr.price for pr in p.prices)
        commission = round(price * qty * COMMISSION_RATE, 2)
        total += price * qty
        p.stock -= qty
        db.add(OrderItem(order_id=order.id, product_id=p.id, vendor_id=p.vendor_id,
                         qty=qty, price=price, commission=commission))
    order.total_amount = total
    db.commit(); db.refresh(order)
    return {"order_id": order.id, "total_amount": total, "status": order.status,
            "note": "Order vendor-wise split ho gaya hai, har item par 10% commission calculate hua hai."}

@router.get("/api/orders")
def customer_orders(customer_id: int, db: Session = Depends(get_db)):
    out = []
    for o in db.query(Order).filter_by(customer_id=customer_id).order_by(Order.id.desc()).all():
        out.append({"id": o.id, "total_amount": o.total_amount, "status": o.status,
                    "items": [{"product": i.product.name if i.product else None, "qty": i.qty,
                               "price": i.price, "vendor_id": i.vendor_id, "commission": i.commission}
                              for i in o.items]})
    return out

@router.get("/api/orders/all")
def all_orders(db: Session = Depends(get_db)):
    out = []
    for o in db.query(Order).order_by(Order.id.desc()).all():
        out.append({"id": o.id, "customer_id": o.customer_id, "total_amount": o.total_amount,
                    "status": o.status,
                    "items": [{"product": i.product.name if i.product else None, "qty": i.qty,
                               "price": i.price, "vendor_id": i.vendor_id} for i in o.items]})
    return out

@router.get("/api/vendor/orders")
def vendor_orders(vendor_id: int, db: Session = Depends(get_db)):
    items = db.query(OrderItem).filter_by(vendor_id=vendor_id).all()
    return [{"order_id": i.order_id, "product": i.product.name if i.product else None,
             "qty": i.qty, "price": i.price, "commission": i.commission,
             "status": i.order.status if i.order else None} for i in items]

@router.put("/api/orders/{order_id}/status")
def update_order_status(order_id: int, data: dict, db: Session = Depends(get_db), user: User = Depends(require_role("vendor", "admin"))):
    o = db.query(Order).filter_by(id=order_id).first()
    if not o: raise HTTPException(status_code=404, detail="Order not found")
    o.status = data["status"]; db.commit()
    return {"id": o.id, "status": o.status}

# --- Payments: Task 3 — order ke liye payment record karo ---
def payment_to_dict(pay):
    return {"id": pay.id, "order_id": pay.order_id, "amount": pay.amount,
            "method": pay.method, "status": pay.status,
            "created_at": pay.created_at.strftime("%d %b, %I:%M %p") if pay.created_at else None}

@router.post("/api/payments")
def create_payment(data: dict, db: Session = Depends(get_db)):
    # data: {order_id, amount, method} — method: UPI | Card | COD
    order = db.query(Order).filter_by(id=data["order_id"]).first()
    if not order: raise HTTPException(status_code=404, detail="Order not found")
    if float(data["amount"]) != float(order.total_amount):
        raise HTTPException(status_code=400, detail="Payment amount must match order total")
    pay = Payment(order_id=order.id, amount=data["amount"],
                  method=data.get("method", "UPI"), status="success")
    db.add(pay); db.commit(); db.refresh(pay)
    return payment_to_dict(pay)

@router.get("/api/payments")
def order_payments(order_id: int, db: Session = Depends(get_db)):
    return [payment_to_dict(p) for p in db.query(Payment).filter_by(order_id=order_id).all()]

@router.get("/api/payments/all")
def all_payments(db: Session = Depends(get_db)):
    return [payment_to_dict(p) for p in db.query(Payment).order_by(Payment.id.desc()).all()]
