import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

load_dotenv()

# Required stack: PostgreSQL
# Local test ke liye agar DATABASE_URL nahi hai, to SQLite use hoga.
# Supabase / Postgres milte hi .env me DATABASE_URL daal do.
DATABASE_URL = os.getenv("DATABASE_URL") or "sqlite:///./quick_commerce.db"

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
