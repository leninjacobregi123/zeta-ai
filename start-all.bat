@echo off
REM Zeta AI - Complete Startup Script with Unified Logging (Windows)

setlocal enabledelayedexpansion

REM Set colors and paths
for /F %%A in ('echo prompt $H ^| cmd') do set "BS=%%A"
set "SCRIPT_DIR=%~dp0"
set "LOG_DIR=%SCRIPT_DIR%.logs"
set "PID_FILE=%LOG_DIR%\zeta.pids"

REM Service names
set "MILVUS_NAME=zeta_milvus"
set "OLLAMA_NAME=zeta_ollama"

REM Create logs directory
if not exist "%LOG_DIR%" mkdir "%LOG_DIR%"
if exist "%PID_FILE%" del "%PID_FILE%"

echo.
echo.  ╔═════════════════════════════════════════╗
echo.  ║     🚀 Zeta AI - Complete Stack 🚀    ║
echo.  ║                                         ║
echo.  ║  Starting all services with logging     ║
echo.  ╚═════════════════════════════════════════╝
echo.

REM Step 1: Check prerequisites
echo [%date% %time%] Checking prerequisites...

docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker not found
    exit /b 1
)
echo ✅ Docker found

python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python not found
    exit /b 1
)
echo ✅ Python found

node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Node.js not found
    exit /b 1
)
echo ✅ Node.js found

npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ npm not found
    exit /b 1
)
echo ✅ npm found

echo.

REM Step 2: Start Milvus
echo [%date% %time%] Starting Milvus...
docker stop %MILVUS_NAME% >nul 2>&1
docker rm %MILVUS_NAME% >nul 2>&1

docker run -d ^
  --name %MILVUS_NAME% ^
  -p 19530:19530 ^
  -p 9091:9091 ^
  -v milvus_data:/var/lib/milvus ^
  milvusdb/milvus:latest >"%LOG_DIR%\milvus.pid"

timeout /t 5 /nobreak >nul

docker ps | find "%MILVUS_NAME%" >nul
if errorlevel 1 (
    echo ❌ Milvus failed to start
    docker logs %MILVUS_NAME% >> "%LOG_DIR%\milvus.log"
    exit /b 1
)
echo ✅ Milvus started

REM Start logging Milvus
start "Milvus Logs" cmd /c "docker logs -f %MILVUS_NAME% >> "%LOG_DIR%\milvus.log" 2>&1"

echo.

REM Step 3: Start Ollama
echo [%date% %time%] Starting Ollama...
docker stop %OLLAMA_NAME% >nul 2>&1
docker rm %OLLAMA_NAME% >nul 2>&1

docker run -d ^
  --name %OLLAMA_NAME% ^
  -p 11434:11434 ^
  -v ollama_data:/root/.ollama ^
  ollama/ollama:latest >"%LOG_DIR%\ollama.pid"

timeout /t 5 /nobreak >nul

docker ps | find "%OLLAMA_NAME%" >nul
if errorlevel 1 (
    echo ❌ Ollama failed to start
    docker logs %OLLAMA_NAME% >> "%LOG_DIR%\ollama.log"
    exit /b 1
)
echo ✅ Ollama started

REM Start logging Ollama
start "Ollama Logs" cmd /c "docker logs -f %OLLAMA_NAME% >> "%LOG_DIR%\ollama.log" 2>&1"

echo.
echo ⚠️  Pulling Ollama models (first time: 5-10 min, ~2-3 GB)...

REM Pull models
docker exec %OLLAMA_NAME% ollama pull mxbai-embed-large >> "%LOG_DIR%\ollama-models.log" 2>&1
docker exec %OLLAMA_NAME% ollama pull llama3.2 >> "%LOG_DIR%\ollama-models.log" 2>&1

echo ✅ Ollama models ready

echo.

REM Step 4: Backend Setup
echo [%date% %time%] Setting up backend...
cd /d "%SCRIPT_DIR%backend"

if not exist "venv" (
    echo Creating Python virtual environment...
    python -m venv venv >> "%LOG_DIR%\backend-setup.log" 2>&1
    echo ✅ Virtual environment created
)

REM Install dependencies
call venv\Scripts\activate.bat
pip install -q -r requirements.txt >> "%LOG_DIR%\backend-setup.log" 2>&1
echo ✅ Backend dependencies installed

REM Start backend
echo [%date% %time%] Starting FastAPI backend...
start "Backend" cmd /c "call venv\Scripts\activate.bat && uvicorn app:app --reload --host 0.0.0.0 --port 8000 >> "%LOG_DIR%\backend.log" 2>&1"
echo ✅ Backend started

timeout /t 3 /nobreak >nul

echo.

REM Step 5: Frontend Setup
echo [%date% %time%] Setting up frontend...
cd /d "%SCRIPT_DIR%frontend"

if not exist "node_modules" (
    echo Installing npm dependencies (first time: 1-2 min)...
    call npm install >> "%LOG_DIR%\frontend-setup.log" 2>&1
    echo ✅ Frontend dependencies installed
)

REM Start frontend
echo [%date% %time%] Starting React frontend...
start "Frontend" cmd /c "npm run dev >> "%LOG_DIR%\frontend.log" 2>&1"
echo ✅ Frontend started

timeout /t 3 /nobreak >nul

echo.
echo ════════════════════════════════════════════════
echo 🎉 All services are running!
echo ════════════════════════════════════════════════
echo.
echo 📍 Access the application:
echo    Frontend:  http://localhost:5173
echo    Backend:   http://localhost:8000
echo    Milvus:    localhost:19530
echo    Ollama:    localhost:11434
echo.
echo 📋 Log files in: %LOG_DIR%
echo    frontend.log
echo    backend.log
echo    milvus.log
echo    ollama.log
echo.
echo ⏹️  To stop all services:
echo    Close all command windows
echo.
pause
