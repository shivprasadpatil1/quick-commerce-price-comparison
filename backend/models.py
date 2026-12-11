from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from database import Base

# --- Task 1: Price comparison ---
class Platform(Base):
    __tablename__ = "platforms"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)  # Blinkit, Zepto
    prices = relationship("ProductPrice", back_populates="platform")

class Product(Base):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)      # Amul Milk 500ml
    brand = Column(String)
    qty = Column(String)                   # 500ml, 1kg
    category = Column(String)              # Dairy, Grocery
    image = Column(String, nullable=True)
    # Task 2: marketplace — kis vendor ka product hai, kitna stock, kis price par bech raha hai
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=True)
    stock = Column(Integer, default=100)
    selling_price = Column(Float, nullable=True)
    prices = relationship("ProductPrice", back_populates="product")
    vendor = relationship("Vendor", back_populates="products")

class ProductPrice(Base):
    __tablename__ = "product_prices"
    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"))
    platform_id = Column(Integer, ForeignKey("platforms.id"))
    price = Column(Float)
    mrp = Column(Float, nullable=True)
    discount = Column(Float, default=0)    # percent
    in_stock = Column(Boolean, default=True)
    delivery_time = Column(String, nullable=True)  # 10 mins
    last_updated = Column(DateTime, default=datetime.utcnow)
    product = relationship("Product", back_populates="prices")
    platform = relationship("Platform", back_populates="prices")

# --- Task 2: Multi-vendor marketplace ---
class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    email = Column(String, unique=True, index=True)
    password_hash = Column(String)
    role = Column(String, default="customer")  # customer | vendor | admin
    vendors = relationship("Vendor", back_populates="user")
    orders = relationship("Order", back_populates="customer")

class Vendor(Base):
    __tablename__ = "vendors"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    shop_name = Column(String)
    status = Column(String, default="pending")  # pending | approved | rejected
    user = relationship("User", back_populates="vendors")
    products = relationship("Product", back_populates="vendor")
    order_items = relationship("OrderItem", back_populates="vendor")

class Category(Base):
    __tablename__ = "categories"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)  # Dairy, Grocery, Snacks...

class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("users.id"))
    total_amount = Column(Float, default=0)
    status = Column(String, default="placed")  # placed | packed | shipped | delivered | cancelled
    created_at = Column(DateTime, default=datetime.utcnow)
    customer = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order")
    payments = relationship("Payment", back_populates="order")

# --- Task 3: Payments (pehle missing tha, ab add kiya) ---
class Payment(Base):
    __tablename__ = "payments"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    amount = Column(Float)  # order.total_amount ke barabar hona chahiye
    method = Column(String, default="UPI")  # UPI | Card | COD
    status = Column(String, default="success")  # pending | success | failed
    created_at = Column(DateTime, default=datetime.utcnow)
    order = relationship("Order", back_populates="payments")

class OrderItem(Base):
    __tablename__ = "order_items"
    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id"))
    product_id = Column(Integer, ForeignKey("products.id"))
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=True)
    qty = Column(Integer, default=1)
    price = Column(Float)  # ek piece ka price
    commission = Column(Float, default=0)  # 10% platform commission, bonus feature
    order = relationship("Order", back_populates="items")
    vendor = relationship("Vendor", back_populates="order_items")
    product = relationship("Product")
