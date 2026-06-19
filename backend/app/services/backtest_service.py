"""
Core backtesting engine — simulates trading strategies on historical data.
Supports: MA Crossover, RSI, MACD, Bollinger Bands, ML-Based strategies.
"""

import pandas as pd
import numpy as np
import yfinance as yf
from typing import Optional
import ta


def run_backtest(
    ticker: str,
    strategy_type: str,
    parameters: dict,
    start_date: str,
    end_date: str,
    initial_capital: float = 100000.0,
) -> dict:
    """Run a backtest for the given strategy and return metrics + trade log."""

    # ── Fetch data ────────────────────────────────────────────────────────────
    t = yf.Ticker(ticker.upper())
    df = t.history(start=start_date, end=end_date)
    if df.empty:
        raise ValueError(f"No data found for {ticker}")

    df = df[["Open", "High", "Low", "Close", "Volume"]].copy()
    df.dropna(inplace=True)

    # ── Generate signals ──────────────────────────────────────────────────────
    if strategy_type == "ma_crossover":
        signals = _ma_crossover_signals(df, parameters)
    elif strategy_type == "rsi":
        signals = _rsi_signals(df, parameters)
    elif strategy_type == "macd":
        signals = _macd_signals(df, parameters)
    elif strategy_type == "bollinger":
        signals = _bollinger_signals(df, parameters)
    elif strategy_type == "ml_based":
        signals = _ml_signals(df, parameters)
    else:
        raise ValueError(f"Unknown strategy type: {strategy_type}")

    df["signal"] = signals
    df.dropna(subset=["signal"], inplace=True)

    # ── Simulate trades ───────────────────────────────────────────────────────
    result = _simulate_trades(df, initial_capital)

    # ── Compute metrics ───────────────────────────────────────────────────────
    metrics = _compute_metrics(result["equity_curve"], result["trades"], initial_capital)

    return {
        "ticker": ticker.upper(),
        "strategy_type": strategy_type,
        "start_date": start_date,
        "end_date": end_date,
        "initial_capital": initial_capital,
        "metrics": metrics,
        "equity_curve": result["equity_curve"],
        "trades": result["trades"],
    }


# ── Signal generators ─────────────────────────────────────────────────────────

def _ma_crossover_signals(df: pd.DataFrame, params: dict) -> pd.Series:
    fast = params.get("fast_period", 20)
    slow = params.get("slow_period", 50)
    df["fast_ma"] = df["Close"].rolling(fast).mean()
    df["slow_ma"] = df["Close"].rolling(slow).mean()
    signal = pd.Series(0, index=df.index)
    signal[df["fast_ma"] > df["slow_ma"]] = 1
    signal[df["fast_ma"] < df["slow_ma"]] = -1
    return signal


def _rsi_signals(df: pd.DataFrame, params: dict) -> pd.Series:
    period = params.get("period", 14)
    ob = params.get("overbought", 70)
    os_ = params.get("oversold", 30)
    rsi = ta.momentum.RSIIndicator(df["Close"], window=period).rsi()
    signal = pd.Series(0, index=df.index)
    signal[rsi < os_] = 1
    signal[rsi > ob] = -1
    return signal


def _macd_signals(df: pd.DataFrame, params: dict) -> pd.Series:
    fast = params.get("fast", 12)
    slow = params.get("slow", 26)
    sig = params.get("signal", 9)
    macd = ta.trend.MACD(df["Close"], window_fast=fast, window_slow=slow, window_sign=sig)
    macd_line = macd.macd()
    signal_line = macd.macd_signal()
    signal = pd.Series(0, index=df.index)
    signal[macd_line > signal_line] = 1
    signal[macd_line < signal_line] = -1
    return signal


def _bollinger_signals(df: pd.DataFrame, params: dict) -> pd.Series:
    window = params.get("window", 20)
    std = params.get("std", 2)
    bb = ta.volatility.BollingerBands(df["Close"], window=window, window_dev=std)
    signal = pd.Series(0, index=df.index)
    signal[df["Close"] < bb.bollinger_lband()] = 1
    signal[df["Close"] > bb.bollinger_hband()] = -1
    return signal


def _ml_signals(df: pd.DataFrame, params: dict) -> pd.Series:
    """XGBoost-based signal generator with engineered features."""
    from sklearn.ensemble import GradientBoostingClassifier
    from sklearn.preprocessing import StandardScaler

    lookback = params.get("lookback", 20)
    threshold = params.get("threshold", 0.55)

    # Feature engineering
    df = df.copy()
    df["ret_1"] = df["Close"].pct_change(1)
    df["ret_5"] = df["Close"].pct_change(5)
    df["ret_10"] = df["Close"].pct_change(10)
    df["vol_10"] = df["ret_1"].rolling(10).std()
    df["vol_20"] = df["ret_1"].rolling(20).std()
    df["rsi"] = ta.momentum.RSIIndicator(df["Close"], window=14).rsi()
    macd_obj = ta.trend.MACD(df["Close"])
    df["macd"] = macd_obj.macd()
    df["macd_sig"] = macd_obj.macd_signal()
    df["bb_pos"] = (df["Close"] - ta.volatility.BollingerBands(df["Close"]).bollinger_mavg()) / (
        ta.volatility.BollingerBands(df["Close"]).bollinger_wband() + 1e-9
    )
    df["ma20"] = df["Close"].rolling(20).mean()
    df["ma50"] = df["Close"].rolling(50).mean()
    df["ma_ratio"] = df["ma20"] / (df["ma50"] + 1e-9)

    features = ["ret_1", "ret_5", "ret_10", "vol_10", "vol_20", "rsi", "macd", "macd_sig", "bb_pos", "ma_ratio"]
    df["future_ret"] = df["Close"].pct_change(5).shift(-5)
    df["label"] = (df["future_ret"] > 0).astype(int)

    df.dropna(inplace=True)
    if len(df) < 100:
        return pd.Series(0, index=df.index)

    split = int(len(df) * 0.7)
    X_train, y_train = df[features].iloc[:split], df["label"].iloc[:split]
    X_test = df[features].iloc[split:]

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    model = GradientBoostingClassifier(n_estimators=100, max_depth=3, random_state=42)
    model.fit(X_train_s, y_train)

    probs = model.predict_proba(X_test_s)[:, 1]
    preds = pd.Series(0, index=df.index[split:])
    preds[probs > threshold] = 1
    preds[probs < (1 - threshold)] = -1

    full_signal = pd.Series(0, index=df.index)
    full_signal[preds.index] = preds.values
    return full_signal


# ── Trade simulation ──────────────────────────────────────────────────────────

def _simulate_trades(df: pd.DataFrame, initial_capital: float) -> dict:
    capital = initial_capital
    position = 0
    shares = 0
    entry_price = 0.0
    trades = []
    equity_curve = []

    for date, row in df.iterrows():
        price = float(row["Close"])
        signal = int(row["signal"])

        # Entry
        if signal == 1 and position == 0:
            shares = int(capital * 0.95 / price)
            if shares > 0:
                cost = shares * price
                capital -= cost
                position = 1
                entry_price = price
                trades.append({"date": str(date)[:10], "action": "BUY", "price": round(price, 2), "shares": shares})

        # Exit
        elif signal == -1 and position == 1:
            proceeds = shares * price
            pnl = proceeds - (shares * entry_price)
            pnl_pct = (pnl / (shares * entry_price)) * 100
            capital += proceeds
            trades.append({
                "date": str(date)[:10], "action": "SELL", "price": round(price, 2),
                "shares": shares, "pnl": round(pnl, 2), "pnl_pct": round(pnl_pct, 2)
            })
            position = 0
            shares = 0

        equity = capital + (shares * price if position else 0)
        equity_curve.append({"date": str(date)[:10], "equity": round(equity, 2)})

    # Close open position
    if position and shares > 0:
        price = float(df["Close"].iloc[-1])
        proceeds = shares * price
        pnl = proceeds - (shares * entry_price)
        trades.append({
            "date": str(df.index[-1])[:10], "action": "SELL", "price": round(price, 2),
            "shares": shares, "pnl": round(pnl, 2), "pnl_pct": round((pnl / (shares * entry_price)) * 100, 2)
        })
        capital += proceeds

    return {"equity_curve": equity_curve, "trades": trades}


# ── Metrics computation ───────────────────────────────────────────────────────

def _compute_metrics(equity_curve: list, trades: list, initial_capital: float) -> dict:
    if not equity_curve:
        return {}

    equities = [e["equity"] for e in equity_curve]
    final = equities[-1]
    total_return = (final - initial_capital) / initial_capital * 100

    # Annualized return
    n_days = len(equities)
    ann_return = ((final / initial_capital) ** (252 / n_days) - 1) * 100 if n_days > 0 else 0

    # Daily returns
    eq_arr = np.array(equities)
    daily_rets = np.diff(eq_arr) / eq_arr[:-1]

    # Sharpe ratio
    sharpe = (daily_rets.mean() / (daily_rets.std() + 1e-9)) * np.sqrt(252) if len(daily_rets) > 1 else 0

    # Sortino ratio
    downside = daily_rets[daily_rets < 0]
    sortino = (daily_rets.mean() / (downside.std() + 1e-9)) * np.sqrt(252) if len(downside) > 0 else 0

    # Max drawdown
    peak = eq_arr[0]
    max_dd = 0
    for e in eq_arr:
        if e > peak:
            peak = e
        dd = (peak - e) / peak
        if dd > max_dd:
            max_dd = dd

    # Win rate
    sell_trades = [t for t in trades if t["action"] == "SELL" and "pnl" in t]
    wins = [t for t in sell_trades if t["pnl"] > 0]
    win_rate = len(wins) / len(sell_trades) * 100 if sell_trades else 0

    # Profit factor
    gross_profit = sum(t["pnl"] for t in sell_trades if t["pnl"] > 0)
    gross_loss = abs(sum(t["pnl"] for t in sell_trades if t["pnl"] < 0))
    profit_factor = gross_profit / gross_loss if gross_loss > 0 else 0

    return {
        "total_return": round(total_return, 2),
        "annualized_return": round(ann_return, 2),
        "sharpe_ratio": round(sharpe, 3),
        "sortino_ratio": round(sortino, 3),
        "max_drawdown": round(max_dd * 100, 2),
        "win_rate": round(win_rate, 2),
        "total_trades": len(sell_trades),
        "profit_factor": round(profit_factor, 3),
        "final_capital": round(final, 2),
        "gross_profit": round(gross_profit, 2),
        "gross_loss": round(gross_loss, 2),
    }
