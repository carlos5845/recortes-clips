@echo off
echo ===================================================
echo       Deteniendo Twitch Clips AI
echo ===================================================

echo Deteniendo contenedores Docker...
docker compose down

echo Deteniendo procesos locales de Uvicorn y Node...
taskkill /F /IM uvicorn.exe 2>nul
taskkill /F /FI "WINDOWTITLE eq Twitch Clips AI*" 2>nul

echo ===================================================
echo   Todos los servicios han sido detenidos.
echo ===================================================
