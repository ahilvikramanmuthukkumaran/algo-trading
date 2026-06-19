#!/usr/bin/env bash
# AlgoTrade ML — One-command setup script
set -e

echo ""
echo "╔══════════════════════════════════════╗"
echo "║     AlgoTrade ML — Setup Script     ║"
echo "╚══════════════════════════════════════╝"
echo ""

# ── Backend ───────────────────────────────────────────────────────────────────
echo "📦 Setting up Python backend..."
cd backend
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip -q
pip install -r requirements.txt -q
echo "✅ Backend dependencies installed"

# Seed admin user on first boot
echo ""
echo "🌱 Admin credentials:"
echo "   Email   : admin@algotrade.com"
echo "   Password: admin123"
echo "   (Run POST /api/auth/seed-admin after starting backend)"
cd ..

# ── Frontend ──────────────────────────────────────────────────────────────────
echo ""
echo "📦 Setting up Node frontend..."
cd frontend
npm install --silent
echo "✅ Frontend dependencies installed"
cd ..

echo ""
echo "╔══════════════════════════════════════════════════════╗"
echo "║               Setup Complete! 🎉                    ║"
echo "╠══════════════════════════════════════════════════════╣"
echo "║  Start backend : cd backend && source venv/bin/     ║"
echo "║                  activate && uvicorn app.main:app   ║"
echo "║                  --reload --port 8000               ║"
echo "║                                                      ║"
echo "║  Start frontend: cd frontend && npm run dev         ║"
echo "║                                                      ║"
echo "║  API Docs      : http://localhost:8000/docs          ║"
echo "║  Frontend      : http://localhost:5173               ║"
echo "╚══════════════════════════════════════════════════════╝"
echo ""
