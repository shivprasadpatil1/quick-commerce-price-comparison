"""Security: bcrypt password hashing + JWT tokens (1 hour expiry).
SECRET_KEY .env se aata hai — code me kabhi mat likho.
"""
import os
from datetime import datetime, timedelta
import bcrypt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from database import get_db
from models import User

SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60  # 1 ghanta

pwd_context = None  # passlib hata diya — direct bcrypt use karte hain (passlib + bcrypt 4.1 ka bug)
bearer = HTTPBearer(auto_error=False)

def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode()[:72], bcrypt.gensalt()).decode()

def verify_pw(pw: str, hashed: str) -> bool:
    # Purane SHA-256 demo users ko bhi support karo (pehli login par bcrypt me upgrade hoga)
    try:
        return bcrypt.checkpw(pw.encode()[:72], hashed.encode())
    except (ValueError, TypeError):
        import hashlib
        return hashlib.sha256(pw.encode()).hexdigest() == hashed

def validate_password(pw: str):
    # Password rules: kam se kam 8 characters, kam se kam ek number
    if len(pw) < 8:
        raise HTTPException(status_code=400, detail="Password kam se kam 8 characters ka hona chahiye")
    if not any(c.isdigit() for c in pw):
        raise HTTPException(status_code=400, detail="Password me kam se kam ek number hona chahiye")

def create_token(user: User) -> str:
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": str(user.id), "role": user.role, "exp": expire}, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)) -> User:
    if not creds:
        raise HTTPException(status_code=401, detail="Login zaroori hai — token nahi mila")
    try:
        payload = jwt.decode(creds.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = int(payload.get("sub"))
    except (JWTError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Token galat hai ya expire ho gaya — dobara login karo")
    user = db.query(User).filter_by(id=user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User nahi mila")
    return user

def require_role(*roles: str):
    def checker(user: User = Depends(get_current_user)):
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Is kaam ke liye permission nahi hai")
        return user
    return checker
