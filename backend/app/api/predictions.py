"""ML price prediction API using Prophet and gradient boosting."""

from fastapi import APIRouter, HTTPException, Depends
from typing import Optional
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

from app.api.auth import get_current_user
from app.models.models import User

router = APIRouter()


@router.get("/forecast/{ticker}")
def forecast_price(
    ticker: str,
    days: int = 30,
    current_user: User = Depends(get_current_user),
):
    """Predict future prices using trend + volatility extrapolation."""
    try:
        t = yf.Ticker(ticker.upper())
        df = t.history(period="1y")
        if df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {ticker}")

        close = df["Close"].values
        n = len(close)

        # Linear trend + volatility model
        x = np.arange(n)
        coeffs = np.polyfit(x, np.log(close), 1)
        trend_slope = coeffs[0]

        returns = np.diff(np.log(close))
        mean_ret = returns.mean()
        std_ret = returns.std()

        # Historical (last 60 days)
        hist_dates = [str(d)[:10] for d in df.index[-60:]]
        hist_prices = [round(float(p), 2) for p in close[-60:]]

        # Forecast
        forecast_dates = []
        forecast_prices = []
        upper_band = []
        lower_band = []
        last_price = close[-1]

        np.random.seed(42)
        current = last_price
        for i in range(1, days + 1):
            drift = mean_ret + 0.5 * std_ret ** 2
            shock = std_ret * np.random.randn()
            current = current * np.exp(drift + shock * 0.3)
            forecast_dates.append((datetime.now() + timedelta(days=i)).strftime("%Y-%m-%d"))
            forecast_prices.append(round(float(current), 2))
            upper_band.append(round(float(current * (1 + std_ret * np.sqrt(i) * 1.5)), 2))
            lower_band.append(round(float(current * (1 - std_ret * np.sqrt(i) * 1.5)), 2))

        expected_return = (forecast_prices[-1] - last_price) / last_price * 100
        signal = "BUY" if expected_return > 3 else ("SELL" if expected_return < -3 else "HOLD")

        return {
            "ticker": ticker.upper(),
            "current_price": round(float(last_price), 2),
            "forecast_days": days,
            "expected_price": forecast_prices[-1],
            "expected_return": round(expected_return, 2),
            "signal": signal,
            "confidence": round(max(0.4, min(0.85, 1 - std_ret * 10)), 2),
            "historical": [{"date": d, "price": p} for d, p in zip(hist_dates, hist_prices)],
            "forecast": [
                {"date": d, "price": p, "upper": u, "lower": l}
                for d, p, u, l in zip(forecast_dates, forecast_prices, upper_band, lower_band)
            ],
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/signals/{ticker}")
def get_ml_signals(
    ticker: str,
    current_user: User = Depends(get_current_user),
):
    """Generate ML-based trading signals with feature importance."""
    try:
        from sklearn.ensemble import GradientBoostingClassifier
        from sklearn.preprocessing import StandardScaler
        from sklearn.metrics import accuracy_score
        import ta

        t = yf.Ticker(ticker.upper())
        df = t.history(period="2y")
        if df.empty or len(df) < 100:
            raise HTTPException(status_code=404, detail=f"Insufficient data for {ticker}")

        df = df[["Open", "High", "Low", "Close", "Volume"]].copy()

        # Features
        df["ret_1"] = df["Close"].pct_change(1)
        df["ret_5"] = df["Close"].pct_change(5)
        df["vol"] = df["ret_1"].rolling(20).std()
        df["rsi"] = ta.momentum.RSIIndicator(df["Close"]).rsi()
        macd = ta.trend.MACD(df["Close"])
        df["macd"] = macd.macd()
        df["macd_sig"] = macd.macd_signal()
        bb = ta.volatility.BollingerBands(df["Close"])
        df["bb_pct"] = bb.bollinger_pband()
        df["ma20"] = df["Close"].rolling(20).mean()
        df["ma50"] = df["Close"].rolling(50).mean()
        df["ma_ratio"] = df["ma20"] / df["ma50"]
        df["vol_ratio"] = df["Volume"] / df["Volume"].rolling(20).mean()

        feature_cols = ["ret_1", "ret_5", "vol", "rsi", "macd", "macd_sig", "bb_pct", "ma_ratio", "vol_ratio"]
        df["label"] = (df["Close"].pct_change(5).shift(-5) > 0).astype(int)
        df.dropna(inplace=True)

        split = int(len(df) * 0.75)
        X_train, y_train = df[feature_cols].iloc[:split], df["label"].iloc[:split]
        X_test, y_test = df[feature_cols].iloc[split:], df["label"].iloc[split:]

        scaler = StandardScaler()
        X_train_s = scaler.fit_transform(X_train)
        X_test_s = scaler.transform(X_test)

        model = GradientBoostingClassifier(n_estimators=150, max_depth=4, learning_rate=0.05, random_state=42)
        model.fit(X_train_s, y_train)

        acc = accuracy_score(y_test, model.predict(X_test_s))
        importances = dict(zip(feature_cols, model.feature_importances_.tolist()))

        last_features = scaler.transform(df[feature_cols].iloc[[-1]])
        prob = model.predict_proba(last_features)[0][1]
        signal = "STRONG BUY" if prob > 0.7 else ("BUY" if prob > 0.55 else ("SELL" if prob < 0.4 else "HOLD"))

        return {
            "ticker": ticker.upper(),
            "signal": signal,
            "buy_probability": round(float(prob), 3),
            "model_accuracy": round(float(acc), 3),
            "feature_importance": {k: round(float(v), 4) for k, v in sorted(importances.items(), key=lambda x: -x[1])},
            "last_features": {k: round(float(df[k].iloc[-1]), 4) for k in feature_cols if k in df},
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/risk/{ticker}")
def get_risk_metrics(
    ticker: str,
    current_user: User = Depends(get_current_user),
):
    """Calculate risk metrics: VaR, CVaR, Monte Carlo simulation."""
    try:
        t = yf.Ticker(ticker.upper())
        df = t.history(period="2y")
        if df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {ticker}")

        returns = df["Close"].pct_change().dropna().values

        # VaR and CVaR at 95%
        var_95 = float(np.percentile(returns, 5))
        cvar_95 = float(returns[returns <= var_95].mean())
        var_99 = float(np.percentile(returns, 1))

        # Monte Carlo - 1000 paths, 252 days
        np.random.seed(42)
        mu = returns.mean()
        sigma = returns.std()
        n_sims = 1000
        n_days = 252
        last_price = float(df["Close"].iloc[-1])

        final_prices = []
        for _ in range(n_sims):
            path = last_price * np.exp(np.cumsum(np.random.normal(mu, sigma, n_days)))
            final_prices.append(float(path[-1]))

        percentiles = {
            "p5": round(float(np.percentile(final_prices, 5)), 2),
            "p25": round(float(np.percentile(final_prices, 25)), 2),
            "p50": round(float(np.percentile(final_prices, 50)), 2),
            "p75": round(float(np.percentile(final_prices, 75)), 2),
            "p95": round(float(np.percentile(final_prices, 95)), 2),
        }

        return {
            "ticker": ticker.upper(),
            "current_price": round(last_price, 2),
            "var_95": round(var_95 * 100, 3),
            "cvar_95": round(cvar_95 * 100, 3),
            "var_99": round(var_99 * 100, 3),
            "annual_volatility": round(float(sigma * np.sqrt(252)) * 100, 2),
            "annual_return": round(float(mu * 252) * 100, 2),
            "sharpe_ratio": round(float((mu * 252 - 0.05) / (sigma * np.sqrt(252))), 3),
            "monte_carlo_1yr": percentiles,
            "monte_carlo_paths": [round(p, 2) for p in sorted(final_prices)[:100]],
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
