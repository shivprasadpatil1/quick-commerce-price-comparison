import os

from fastapi import FastAPI, Query, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session
from sqlalchemy import or_

from database import Base, engine, SessionLocal, get_db
from models import Platform, Product, ProductPrice
from seed import seed_db
from marketplace import router as marketplace_router

limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title="Quick Commerce Compare API")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.include_router(marketplace_router)

@app.middleware("http")
async def security_headers(request: Request, call_next):
    # Basic security headers — production me HTTPS (TLS) se serve karo
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    return resp

FRONTEND_URL = os.getenv("FRONTEND_URL", "")
_allowed_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
if FRONTEND_URL:
    _allowed_origins.append(FRONTEND_URL)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    # Vercel par deploy hua frontend (koi bhi *.vercel.app URL) bhi API use kar sake
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    # Tables banao + DB khaali ho to 10 products seed karo.
    # PostgreSQL ho ya local SQLite — dono me same code chalta hai.
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_db(db)
    finally:
        db.close()


def product_to_dict(product):
    prices = []
    for p in product.prices:
        prices.append({
            "platform": p.platform.name,
            "price": p.price,
            "mrp": p.mrp,
            "discount": p.discount,
            "in_stock": p.in_stock,
            "delivery_time": p.delivery_time,
            # "11 Dec, 10:00 AM" jaisa readable format
            "last_updated": p.last_updated.strftime("%d %b, %I:%M %p") if p.last_updated else None,
        })
    return {
        "id": product.id,
        "name": product.name,
        "brand": product.brand,
        "qty": product.qty,
        "category": product.category,
        "image": product.image,
        "prices": prices,
    }


@app.get("/")
def root():
    return {"message": "Quick Commerce Compare API is running"}


@app.get("/api/platforms")
def get_platforms(db: Session = Depends(get_db)):
    return [{"id": p.id, "name": p.name} for p in db.query(Platform).all()]


@app.get("/api/products")
def get_products(search: str = Query(default=""), db: Session = Depends(get_db)):
    q = search.strip()
    query = db.query(Product)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(
            Product.name.ilike(like),
            Product.brand.ilike(like),
            Product.category.ilike(like),
        ))
    return [product_to_dict(p) for p in query.order_by(Product.id).all()]


@app.get("/api/products/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product_to_dict(product)
