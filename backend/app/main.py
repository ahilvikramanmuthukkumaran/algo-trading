"""
AlgoTrade ML — FastAPI Application Entry Point
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from contextlib import asynccontextmanager

from app.api import auth, strategies, backtest, portfolio, market_data, predictions
from app.database import engine, Base


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    # Create tables on startup
    Base.metadata.create_all(bind=engine)
    print("✅ Database tables created")
    yield
    print("🔴 Server shutting down")


app = FastAPI(
    title="AlgoTrade ML API",
    description="Full-Stack Algorithmic Trading Platform with ML-Powered Strategies",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Middleware
app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(strategies.router, prefix="/api/strategies", tags=["Strategies"])
app.include_router(backtest.router, prefix="/api/backtest", tags=["Backtesting"])
app.include_router(portfolio.router, prefix="/api/portfolio", tags=["Portfolio"])
app.include_router(market_data.router, prefix="/api/market", tags=["Market Data"])
app.include_router(predictions.router, prefix="/api/predictions", tags=["ML Predictions"])


@app.get("/", tags=["Health"])
async def root():
    return {
        "status": "running",
        "service": "AlgoTrade ML API",
        "version": "1.0.0",
        "docs": "/docs"
    }


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "healthy", "database": "connected"}
