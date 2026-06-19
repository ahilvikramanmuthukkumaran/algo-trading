# 📈 AlgoTrade ML — Algorithmic Trading Strategies Platform

A full-stack ML-powered algorithmic trading platform with real-time strategy backtesting, portfolio optimization, and predictive analytics.

---

## 🧰 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend API | Python · FastAPI · Uvicorn |
| ML Engine | scikit-learn · XGBoost · LightGBM · Prophet |
| Data Layer | PostgreSQL · Redis · SQLAlchemy |
| Frontend | React 18 · TypeScript · Vite · Recharts |
| Styling | Tailwind CSS |
| Auth | JWT (jose) |
| Containerization | Docker · Docker Compose |

---

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- Docker & Docker Compose (optional)

---

### 1. Clone & Setup Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create `.env` in `backend/`:
```
DATABASE_URL=sqlite:///./algotrade.db
REDIS_URL=redis://localhost:6379
SECRET_KEY=your-secret-key-change-in-production
ALPHA_VANTAGE_API_KEY=demo
```

Start the API:
```bash
uvicorn app.main:app --reload --port 8000
```

API Docs → http://localhost:8000/docs

---

### 2. Setup Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend → http://localhost:5173

---

### 3. Docker (Full Stack)

```bash
docker-compose up --build
```

---

## 📁 Project Structure

```
algo-trading/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entry point
│   │   ├── api/                 # Route handlers
│   │   │   ├── auth.py
│   │   │   ├── strategies.py
│   │   │   ├── backtest.py
│   │   │   ├── portfolio.py
│   │   │   └── market_data.py
│   │   ├── models/              # DB models
│   │   │   ├── user.py
│   │   │   └── strategy.py
│   │   ├── services/            # Business logic
│   │   │   ├── backtest_service.py
│   │   │   └── market_service.py
│   │   ├── ml/                  # ML models
│   │   │   ├── price_predictor.py
│   │   │   ├── strategy_optimizer.py
│   │   │   └── risk_analyzer.py
│   │   └── utils/
│   │       ├── indicators.py
│   │       └── helpers.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/               # Route pages
│   │   ├── components/          # UI components
│   │   ├── hooks/               # Custom hooks
│   │   └── utils/
│   ├── package.json
│   └── Dockerfile
├── notebooks/                   # Jupyter analysis
├── docker-compose.yml
└── README.md
```

---

## 🧠 ML Models

| Model | Purpose |
|-------|---------|
| LSTM / Prophet | Price forecasting |
| XGBoost | Signal classification (Buy/Hold/Sell) |
| LightGBM | Feature importance & regime detection |
| Monte Carlo | Risk simulation |
| Markowitz | Portfolio optimization |

---

## 📊 Features

- **Strategy Builder** — Moving Average Crossover, RSI, MACD, Bollinger Bands, ML-based
- **Backtester** — Historical simulation with full metrics (Sharpe, Sortino, Max Drawdown)
- **Portfolio Optimizer** — Efficient frontier & risk-adjusted allocation
- **Price Predictor** — ML forecasts with confidence intervals
- **Live Dashboard** — Real-time P&L, positions, signals
- **Risk Engine** — VaR, CVaR, Monte Carlo simulation

---

## 🔐 Default Login
- Email: `admin@algotrade.com`
- Password: `admin123`

---

## 📜 License
MIT
