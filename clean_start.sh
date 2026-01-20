#!/bin/bash

# Clean Start Script for TheOne Analytics Dashboard
# Usage: ./clean_start.sh

echo "🧹 [1/3] Killing stale processes (Ports 8002, 5173)..."
lsof -ti:8002,5173 | xargs kill -9 2>/dev/null

echo "🚀 [2/3] Starting Backend (Port 8002)..."
export PYTHONPATH=$PYTHONPATH:$(pwd)
nohup python3 -m uvicorn server.main:app --host 0.0.0.0 --port 8002 --reload > server_start.log 2>&1 &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

echo "🎨 [3/3] Starting Frontend (Port 5173)..."
cd client
nohup npm run dev > vite_start.log 2>&1 &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

echo "✅ Done! Dashboard should be available at http://localhost:5173"
