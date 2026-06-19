"""Authentication API routes."""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel, EmailStr

from app.database import get_db
from app.models.models import User
from app.config import settings

router = APIRouter()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


# ─── Schemas ──────────────────────────────────────────────────────────────────

class UserCreate(BaseModel):
    email: str
    username: str
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    username: str
    is_active: bool

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# ─── Helpers ──────────────────────────────────────────────────────────────────

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise credentials_exception
    return user


# ─── Routes ───────────────────────────────────────────────────────────────────

@router.post("/register", response_model=UserResponse)
def register(user_data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == user_data.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    if db.query(User).filter(User.username == user_data.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")

    user = User(
        email=user_data.email,
        username=user_data.username,
        hashed_password=get_password_hash(user_data.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Seed default strategy for new user
    _seed_default_data(user.id, db)
    return user


@router.post("/login", response_model=Token)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    token = create_access_token(data={"sub": user.email})
    return Token(access_token=token, token_type="bearer", user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.post("/seed-admin")
def seed_admin(db: Session = Depends(get_db)):
    """Create default admin user for demo."""
    if db.query(User).filter(User.email == "admin@algotrade.com").first():
        return {"message": "Admin already exists"}

    user = User(
        email="admin@algotrade.com",
        username="admin",
        hashed_password=get_password_hash("admin123"),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    _seed_default_data(user.id, db)
    return {"message": "Admin created", "email": "admin@algotrade.com", "password": "admin123"}


def _seed_default_data(user_id: int, db: Session):
    """Seed default strategies and portfolio for a new user."""
    from app.models.models import Strategy, Portfolio

    strategies = [
        Strategy(name="Golden Cross MA", strategy_type="ma_crossover",
                 description="50/200 day moving average crossover strategy",
                 parameters={"fast_period": 50, "slow_period": 200}, owner_id=user_id),
        Strategy(name="RSI Momentum", strategy_type="rsi",
                 description="RSI overbought/oversold signals",
                 parameters={"period": 14, "overbought": 70, "oversold": 30}, owner_id=user_id),
        Strategy(name="MACD Signal", strategy_type="macd",
                 description="MACD line and signal line crossover",
                 parameters={"fast": 12, "slow": 26, "signal": 9}, owner_id=user_id),
        Strategy(name="ML Ensemble", strategy_type="ml_based",
                 description="XGBoost + LightGBM ensemble for signal prediction",
                 parameters={"lookback": 20, "threshold": 0.6}, owner_id=user_id),
    ]
    for s in strategies:
        db.add(s)

    portfolio = Portfolio(name="Main Portfolio", owner_id=user_id, cash=100000.0,
                          holdings={"AAPL": 10, "MSFT": 8, "GOOGL": 5, "TSLA": 15})
    db.add(portfolio)
    db.commit()
