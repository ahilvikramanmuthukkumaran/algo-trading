"""Strategies CRUD API routes."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, Dict, Any

from app.database import get_db
from app.models.models import Strategy, User
from app.api.auth import get_current_user

router = APIRouter()


class StrategyCreate(BaseModel):
    name: str
    description: Optional[str] = ""
    strategy_type: str
    parameters: Optional[Dict[str, Any]] = {}


class StrategyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    parameters: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None


@router.get("/")
def list_strategies(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    strategies = db.query(Strategy).filter(Strategy.owner_id == current_user.id).all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "description": s.description,
            "strategy_type": s.strategy_type,
            "parameters": s.parameters,
            "is_active": s.is_active,
            "created_at": str(s.created_at),
        }
        for s in strategies
    ]


@router.post("/")
def create_strategy(
    data: StrategyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    strategy = Strategy(
        name=data.name,
        description=data.description,
        strategy_type=data.strategy_type,
        parameters=data.parameters or {},
        owner_id=current_user.id,
    )
    db.add(strategy)
    db.commit()
    db.refresh(strategy)
    return strategy


@router.get("/{strategy_id}")
def get_strategy(
    strategy_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    s = db.query(Strategy).filter(Strategy.id == strategy_id, Strategy.owner_id == current_user.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Strategy not found")
    return s


@router.put("/{strategy_id}")
def update_strategy(
    strategy_id: int,
    data: StrategyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    s = db.query(Strategy).filter(Strategy.id == strategy_id, Strategy.owner_id == current_user.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Strategy not found")
    if data.name is not None:
        s.name = data.name
    if data.description is not None:
        s.description = data.description
    if data.parameters is not None:
        s.parameters = data.parameters
    if data.is_active is not None:
        s.is_active = data.is_active
    db.commit()
    db.refresh(s)
    return s


@router.delete("/{strategy_id}")
def delete_strategy(
    strategy_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    s = db.query(Strategy).filter(Strategy.id == strategy_id, Strategy.owner_id == current_user.id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Strategy not found")
    db.delete(s)
    db.commit()
    return {"message": "Strategy deleted"}


@router.get("/types/list")
def get_strategy_types():
    """Return available strategy types with parameter definitions."""
    return {
        "types": [
            {
                "id": "ma_crossover",
                "name": "Moving Average Crossover",
                "description": "Buy when fast MA crosses above slow MA",
                "parameters": [
                    {"key": "fast_period", "label": "Fast Period", "type": "int", "default": 20, "min": 5, "max": 100},
                    {"key": "slow_period", "label": "Slow Period", "type": "int", "default": 50, "min": 20, "max": 300},
                ],
            },
            {
                "id": "rsi",
                "name": "RSI Mean Reversion",
                "description": "Buy oversold, sell overbought based on RSI",
                "parameters": [
                    {"key": "period", "label": "RSI Period", "type": "int", "default": 14, "min": 5, "max": 50},
                    {"key": "overbought", "label": "Overbought Level", "type": "int", "default": 70, "min": 60, "max": 90},
                    {"key": "oversold", "label": "Oversold Level", "type": "int", "default": 30, "min": 10, "max": 40},
                ],
            },
            {
                "id": "macd",
                "name": "MACD Crossover",
                "description": "Trade on MACD and signal line crossover",
                "parameters": [
                    {"key": "fast", "label": "Fast EMA", "type": "int", "default": 12, "min": 5, "max": 30},
                    {"key": "slow", "label": "Slow EMA", "type": "int", "default": 26, "min": 15, "max": 60},
                    {"key": "signal", "label": "Signal Period", "type": "int", "default": 9, "min": 3, "max": 20},
                ],
            },
            {
                "id": "bollinger",
                "name": "Bollinger Bands",
                "description": "Trade on price breakouts from Bollinger Bands",
                "parameters": [
                    {"key": "window", "label": "Window Period", "type": "int", "default": 20, "min": 10, "max": 50},
                    {"key": "std", "label": "Std Deviations", "type": "float", "default": 2.0, "min": 1.0, "max": 3.0},
                ],
            },
            {
                "id": "ml_based",
                "name": "ML Ensemble (XGBoost)",
                "description": "Machine learning signals using gradient boosting",
                "parameters": [
                    {"key": "lookback", "label": "Lookback Days", "type": "int", "default": 20, "min": 10, "max": 60},
                    {"key": "threshold", "label": "Signal Threshold", "type": "float", "default": 0.6, "min": 0.5, "max": 0.9},
                ],
            },
        ]
    }
