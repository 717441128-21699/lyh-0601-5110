@echo off
echo ============================================
echo   Magic City Planner - Startup Script
echo ============================================
echo.

echo [1/4] Starting PostgreSQL and Redis via Docker...
docker compose up -d
if %errorlevel% neq 0 (
    echo Docker failed. Is Docker Desktop running?
    pause
    exit /b 1
)

timeout /t 3 /nobreak > nul

echo.
echo [2/4] Installing dependencies...
call npm install

echo.
echo [3/4] Building shared module...
call npm --prefix shared run build

echo.
echo [4/4] Starting backend and frontend...
echo.
echo Backend:  http://localhost:3001
echo Frontend: http://localhost:3000
echo.
echo Press Ctrl+C to stop all services.
echo.

call npm run dev
