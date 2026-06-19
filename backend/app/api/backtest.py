"""Backtesting API routes."""

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta

from app.database import get_db
from app.models.models import Backtest, Strategy, User
from app.services.backtest_service import run_backtest
from app.api.auth import get_current_user

router = APIRouter()


class BacktestRequest(BaseModel):
    ticker: str
    strategy_id: Optional[int] = None
    strategy_type: Optional[str] = "ma_crossover"
    parameters: Optional[dict] = {}
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    initial_capital: float = 100000.0


@router.post("/run")
def run_backtest_endpoint(
    req: BacktestRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run a backtest for a strategy on a ticker."""
    # Resolve dates
    end_date = req.end_date or datetime.now().strftime("%Y-%m-%d")
    start_date = req.start_date or (datetime.now() - timedelta(days=365 * 2)).strftime("%Y-%m-%d")

    # If strategy_id provided, load params from DB
    strategy_type = req.strategy_type
    parameters = req.parameters or {}

    if req.strategy_id:
        strategy = db.query(Strategy).filter(Strategy.id == req.strategy_id).first()
        if strategy:
            strategy_type = strategy.strategy_type
            parameters = {**strategy.parameters, **(req.parameters or {})}

    try:
        result = run_backtest(
            ticker=req.ticker,
            strategy_type=strategy_type,
            parameters=parameters,
            start_date=start_date,
            end_date=end_date,
            initial_capital=req.initial_capital,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Backtest failed: {str(e)}")

    # Save to DB
    metrics = result.get("metrics", {})
    bt = Backtest(
        strategy_id=req.strategy_id,
        ticker=req.ticker,
        start_date=start_date,
        end_date=end_date,
        initial_capital=req.initial_capital,
        total_return=metrics.get("total_return"),
        annualized_return=metrics.get("annualized_return"),
        sharpe_ratio=metrics.get("sharpe_ratio"),
        sortino_ratio=metrics.get("sortino_ratio"),
        max_drawdown=metrics.get("max_drawdown"),
        win_rate=metrics.get("win_rate"),
        total_trades=metrics.get("total_trades"),
        profit_factor=metrics.get("profit_factor"),
        results_json={"equity_curve": result["equity_curve"][:50], "trades": result["trades"][:50]},
    )
    db.add(bt)
    db.commit()
    db.refresh(bt)
    result["backtest_id"] = bt.id

    return result


@router.get("/history")
def get_backtest_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get past backtests for the current user's strategies."""
    strategy_ids = [s.id for s in db.query(Strategy).filter(Strategy.owner_id == current_user.id).all()]
    backtests = (
        db.query(Backtest)
        .filter(Backtest.strategy_id.in_(strategy_ids))
        .order_by(Backtest.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": b.id,
            "ticker": b.ticker,
            "strategy_id": b.strategy_id,
            "start_date": b.start_date,
            "end_date": b.end_date,
            "initial_capital": b.initial_capital,
            "total_return": b.total_return,
            "sharpe_ratio": b.sharpe_ratio,
            "max_drawdown": b.max_drawdown,
            "win_rate": b.win_rate,
            "total_trades": b.total_trades,
            "created_at": str(b.created_at),
        }
        for b in backtests
    ]


@router.get("/compare")
def compare_strategies(
    ticker: str,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    initial_capital: float = 100000.0,
    current_user: User = Depends(get_current_user),
):
    """Run all strategy types and compare results."""
    end = end_date or datetime.now().strftime("%Y-%m-%d")
    start = start_date or (datetime.now() - timedelta(days=365)).strftime("%Y-%m-%d")

    strategies_to_compare = [
        ("MA Crossover", "ma_crossover", {"fast_period": 20, "slow_period": 50}),
        ("RSI", "rsi", {"period": 14, "overbought": 70, "oversold": 30}),
        ("MACD", "macd", {"fast": 12, "slow": 26, "signal": 9}),
        ("Bollinger Bands", "bollinger", {"window": 20, "std": 2}),
    ]

    results = []
    for name, stype, params in strategies_to_compare:
        try:
            r = run_backtest(ticker, stype, params, start, end, initial_capital)
            results.append({"name": name, "strategy_type": stype, **r["metrics"]})
        except Exception:
            pass

    return {"ticker": ticker, "comparisons": results}
