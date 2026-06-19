"""Portfolio management API — holdings, optimization, performance."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Dict, List, Optional
import yfinance as yf
import numpy as np
import pandas as pd

from app.database import get_db
from app.models.models import Portfolio, User
from app.api.auth import get_current_user

router = APIRouter()


class PortfolioUpdate(BaseModel):
    holdings: Dict[str, int]
    cash: Optional[float] = None


@router.get("/")
def get_portfolio(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    portfolio = db.query(Portfolio).filter(Portfolio.owner_id == current_user.id).first()
    if not portfolio:
        portfolio = Portfolio(owner_id=current_user.id, name="Main Portfolio", cash=100000.0, holdings={})
        db.add(portfolio)
        db.commit()
        db.refresh(portfolio)

    holdings_detail = []
    total_market_value = 0
    for ticker, shares in (portfolio.holdings or {}).items():
        try:
            t = yf.Ticker(ticker)
            hist = t.history(period="2d")
            if not hist.empty:
                price = float(hist["Close"].iloc[-1])
                prev = float(hist["Close"].iloc[-2]) if len(hist) > 1 else price
                change_pct = ((price - prev) / prev * 100) if prev else 0
                market_value = price * shares
                total_market_value += market_value
                holdings_detail.append({
                    "ticker": ticker,
                    "shares": shares,
                    "price": round(price, 2),
                    "change_pct": round(change_pct, 2),
                    "market_value": round(market_value, 2),
                    "weight": 0,  # computed below
                })
        except Exception:
            pass

    total_value = total_market_value + (portfolio.cash or 0)
    for h in holdings_detail:
        h["weight"] = round(h["market_value"] / total_value * 100, 2) if total_value else 0

    return {
        "id": portfolio.id,
        "name": portfolio.name,
        "cash": round(portfolio.cash or 0, 2),
        "total_value": round(total_value, 2),
        "market_value": round(total_market_value, 2),
        "holdings": holdings_detail,
    }


@router.put("/")
def update_portfolio(
    data: PortfolioUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    portfolio = db.query(Portfolio).filter(Portfolio.owner_id == current_user.id).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    portfolio.holdings = data.holdings
    if data.cash is not None:
        portfolio.cash = data.cash
    db.commit()
    return {"message": "Portfolio updated"}


@router.get("/optimize")
def optimize_portfolio(
    tickers: str,  # comma-separated
    current_user: User = Depends(get_current_user),
):
    """Markowitz mean-variance portfolio optimization."""
    ticker_list = [t.strip().upper() for t in tickers.split(",") if t.strip()]
    if len(ticker_list) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 tickers")

    try:
        # Fetch historical returns
        prices = {}
        for ticker in ticker_list:
            t = yf.Ticker(ticker)
            hist = t.history(period="2y")
            if not hist.empty:
                prices[ticker] = hist["Close"]

        if len(prices) < 2:
            raise HTTPException(status_code=400, detail="Could not fetch price data")

        df = pd.DataFrame(prices).dropna()
        returns = df.pct_change().dropna()

        # Monte Carlo optimization
        n_portfolios = 1000
        n_assets = len(df.columns)
        results = {"returns": [], "volatility": [], "sharpe": [], "weights": []}

        mean_returns = returns.mean() * 252
        cov_matrix = returns.cov() * 252
        rf = 0.05  # risk-free rate

        for _ in range(n_portfolios):
            w = np.random.random(n_assets)
            w /= w.sum()
            port_ret = float(np.dot(w, mean_returns))
            port_vol = float(np.sqrt(np.dot(w.T, np.dot(cov_matrix, w))))
            sharpe = (port_ret - rf) / port_vol if port_vol > 0 else 0
            results["returns"].append(round(port_ret * 100, 3))
            results["volatility"].append(round(port_vol * 100, 3))
            results["sharpe"].append(round(sharpe, 3))
            results["weights"].append({t: round(float(wi) * 100, 2) for t, wi in zip(df.columns, w)})

        # Best Sharpe portfolio
        best_idx = int(np.argmax(results["sharpe"]))
        min_vol_idx = int(np.argmin(results["volatility"]))

        return {
            "tickers": list(df.columns),
            "efficient_frontier": [
                {"ret": results["returns"][i], "vol": results["volatility"][i], "sharpe": results["sharpe"][i]}
                for i in range(n_portfolios)
            ][:200],
            "max_sharpe": {
                "weights": results["weights"][best_idx],
                "return": results["returns"][best_idx],
                "volatility": results["volatility"][best_idx],
                "sharpe": results["sharpe"][best_idx],
            },
            "min_volatility": {
                "weights": results["weights"][min_vol_idx],
                "return": results["returns"][min_vol_idx],
                "volatility": results["volatility"][min_vol_idx],
                "sharpe": results["sharpe"][min_vol_idx],
            },
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/performance")
def get_portfolio_performance(current_user: User = Depends(get_current_user)):
    """Generate mock portfolio performance history."""
    import random
    random.seed(42)

    performance = []
    value = 100000.0
    for i in range(365):
        daily_ret = random.gauss(0.0004, 0.012)
        value *= (1 + daily_ret)
        from datetime import datetime, timedelta
        date = (datetime.now() - timedelta(days=365 - i)).strftime("%Y-%m-%d")
        performance.append({"date": date, "value": round(value, 2), "daily_return": round(daily_ret * 100, 3)})

    total_return = (value - 100000) / 100000 * 100
    returns_arr = np.array([p["daily_return"] / 100 for p in performance])
    sharpe = (returns_arr.mean() / returns_arr.std()) * np.sqrt(252) if returns_arr.std() > 0 else 0

    return {
        "performance": performance,
        "summary": {
            "total_return": round(total_return, 2),
            "sharpe_ratio": round(sharpe, 3),
            "current_value": round(value, 2),
            "initial_value": 100000.0,
        }
    }
