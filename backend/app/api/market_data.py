"""Market data API — fetches stock prices, OHLCV, and indicators."""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import yfinance as yf
import pandas as pd
import numpy as np
from datetime import datetime, timedelta

router = APIRouter()


def _safe_float(val):
    try:
        v = float(val)
        return None if (np.isnan(v) or np.isinf(v)) else round(v, 4)
    except Exception:
        return None


@router.get("/quote/{ticker}")
def get_quote(ticker: str):
    """Get real-time quote for a ticker."""
    try:
        t = yf.Ticker(ticker.upper())
        info = t.info
        hist = t.history(period="2d")
        if hist.empty:
            raise HTTPException(status_code=404, detail=f"Ticker {ticker} not found")

        current = float(hist["Close"].iloc[-1])
        prev = float(hist["Close"].iloc[-2]) if len(hist) > 1 else current
        change = current - prev
        change_pct = (change / prev) * 100 if prev else 0

        return {
            "ticker": ticker.upper(),
            "name": info.get("longName", ticker.upper()),
            "price": round(current, 2),
            "change": round(change, 2),
            "change_pct": round(change_pct, 2),
            "volume": int(hist["Volume"].iloc[-1]),
            "market_cap": info.get("marketCap"),
            "pe_ratio": _safe_float(info.get("trailingPE")),
            "52w_high": _safe_float(info.get("fiftyTwoWeekHigh")),
            "52w_low": _safe_float(info.get("fiftyTwoWeekLow")),
            "sector": info.get("sector", "N/A"),
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/history/{ticker}")
def get_history(
    ticker: str,
    period: str = Query("1y", description="1mo, 3mo, 6mo, 1y, 2y, 5y"),
    interval: str = Query("1d", description="1d, 1wk, 1mo"),
):
    """Get OHLCV historical data."""
    try:
        t = yf.Ticker(ticker.upper())
        hist = t.history(period=period, interval=interval)
        if hist.empty:
            raise HTTPException(status_code=404, detail=f"No data for {ticker}")

        hist = hist.reset_index()
        records = []
        for _, row in hist.iterrows():
            records.append({
                "date": str(row["Date"])[:10] if hasattr(row["Date"], "__str__") else str(row["Date"])[:10],
                "open": round(float(row["Open"]), 2),
                "high": round(float(row["High"]), 2),
                "low": round(float(row["Low"]), 2),
                "close": round(float(row["Close"]), 2),
                "volume": int(row["Volume"]),
            })
        return {"ticker": ticker.upper(), "period": period, "interval": interval, "data": records}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/indicators/{ticker}")
def get_indicators(
    ticker: str,
    period: str = Query("1y"),
):
    """Calculate technical indicators (MA, RSI, MACD, Bollinger Bands)."""
    try:
        import ta
        t = yf.Ticker(ticker.upper())
        df = t.history(period=period)
        if df.empty:
            raise HTTPException(status_code=404, detail=f"No data for {ticker}")

        close = df["Close"]

        # Moving Averages
        df["ma20"] = close.rolling(20).mean()
        df["ma50"] = close.rolling(50).mean()
        df["ma200"] = close.rolling(200).mean()

        # RSI
        df["rsi"] = ta.momentum.RSIIndicator(close, window=14).rsi()

        # MACD
        macd = ta.trend.MACD(close)
        df["macd"] = macd.macd()
        df["macd_signal"] = macd.macd_signal()
        df["macd_hist"] = macd.macd_diff()

        # Bollinger Bands
        bb = ta.volatility.BollingerBands(close)
        df["bb_upper"] = bb.bollinger_hband()
        df["bb_lower"] = bb.bollinger_lband()
        df["bb_mid"] = bb.bollinger_mavg()

        df = df.reset_index().tail(252)  # 1 year of trading days
        records = []
        for _, row in df.iterrows():
            records.append({
                "date": str(row["Date"])[:10],
                "close": _safe_float(row["Close"]),
                "ma20": _safe_float(row["ma20"]),
                "ma50": _safe_float(row["ma50"]),
                "ma200": _safe_float(row["ma200"]),
                "rsi": _safe_float(row["rsi"]),
                "macd": _safe_float(row["macd"]),
                "macd_signal": _safe_float(row["macd_signal"]),
                "macd_hist": _safe_float(row["macd_hist"]),
                "bb_upper": _safe_float(row["bb_upper"]),
                "bb_lower": _safe_float(row["bb_lower"]),
                "bb_mid": _safe_float(row["bb_mid"]),
            })
        return {"ticker": ticker.upper(), "indicators": records}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/search")
def search_tickers(q: str = Query(..., min_length=1)):
    """Search for tickers by name or symbol."""
    popular = [
        {"symbol": "AAPL", "name": "Apple Inc.", "sector": "Technology"},
        {"symbol": "MSFT", "name": "Microsoft Corp.", "sector": "Technology"},
        {"symbol": "GOOGL", "name": "Alphabet Inc.", "sector": "Technology"},
        {"symbol": "AMZN", "name": "Amazon.com Inc.", "sector": "Consumer Cyclical"},
        {"symbol": "TSLA", "name": "Tesla Inc.", "sector": "Consumer Cyclical"},
        {"symbol": "NVDA", "name": "NVIDIA Corp.", "sector": "Technology"},
        {"symbol": "META", "name": "Meta Platforms Inc.", "sector": "Technology"},
        {"symbol": "BRK-B", "name": "Berkshire Hathaway", "sector": "Financial"},
        {"symbol": "JPM", "name": "JPMorgan Chase", "sector": "Financial"},
        {"symbol": "V", "name": "Visa Inc.", "sector": "Financial"},
        {"symbol": "SPY", "name": "SPDR S&P 500 ETF", "sector": "ETF"},
        {"symbol": "QQQ", "name": "Invesco QQQ ETF", "sector": "ETF"},
        {"symbol": "GLD", "name": "SPDR Gold Shares", "sector": "Commodity"},
        {"symbol": "BTC-USD", "name": "Bitcoin USD", "sector": "Crypto"},
        {"symbol": "ETH-USD", "name": "Ethereum USD", "sector": "Crypto"},
    ]
    q_lower = q.lower()
    results = [
        t for t in popular
        if q_lower in t["symbol"].lower() or q_lower in t["name"].lower()
    ]
    return {"results": results[:10]}


@router.get("/market-overview")
def get_market_overview():
    """Get major market indices overview."""
    indices = ["^GSPC", "^DJI", "^IXIC", "^RUT", "GC=F", "CL=F"]
    names = {
        "^GSPC": "S&P 500", "^DJI": "Dow Jones", "^IXIC": "NASDAQ",
        "^RUT": "Russell 2000", "GC=F": "Gold", "CL=F": "Crude Oil"
    }
    results = []
    for symbol in indices:
        try:
            t = yf.Ticker(symbol)
            hist = t.history(period="2d")
            if not hist.empty:
                curr = float(hist["Close"].iloc[-1])
                prev = float(hist["Close"].iloc[-2]) if len(hist) > 1 else curr
                chg = curr - prev
                chg_pct = (chg / prev) * 100 if prev else 0
                results.append({
                    "symbol": symbol,
                    "name": names.get(symbol, symbol),
                    "price": round(curr, 2),
                    "change": round(chg, 2),
                    "change_pct": round(chg_pct, 2),
                })
        except Exception:
            pass
    return {"indices": results}
