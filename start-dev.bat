@echo off
echo ===================================================
echo       Iniciando Twitch Clips AI (Modo Local)
echo ===================================================

echo [1/3] Levantando base de datos (PostgreSQL 16) y cola (Redis 7)...
docker compose up -d postgres redis

echo [2/3] Levantando Backend (FastAPI en http://localhost:8000)...
start "Twitch Clips AI - Backend" cmd /k "cd backend && uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

echo [3/3] Levantando Frontend (Next.js en http://localhost:3000)...
start "Twitch Clips AI - Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo ===================================================
echo   Sistema iniciando correctamente.
echo   Abre tu navegador en: http://localhost:3000
echo ===================================================
