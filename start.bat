@echo off
REM Zeta AI - Quick Start Script for Windows

setlocal enabledelayedexpansion

echo 🚀 Starting Zeta AI Stack...
echo.

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker is not installed. Please install Docker Desktop first.
    exit /b 1
)

REM Check if Docker Compose is installed
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Docker Compose is not installed. Please install Docker Desktop first.
    exit /b 1
)

echo ✅ Docker and Docker Compose found
echo.

REM Clean up old containers
echo 🧹 Cleaning up old containers...
docker-compose down 2>nul
echo.

REM Build and start all services in background
echo 📦 Building and starting services...
docker-compose up --build -d

echo.
echo ⏳ Waiting for services to start...
timeout /t 10 /nobreak

echo.
echo 🎉 All services are starting!
echo.
echo 📍 Access the application at:
echo    Frontend: http://localhost:5173
echo    Backend API: http://localhost:8000
echo    Milvus: localhost:19530
echo    Ollama: localhost:11434
echo.
echo ⚠️  IMPORTANT: Before using the app, pull Ollama models:
echo    Windows:    setup-ollama.bat
echo    Linux/Mac:  ./setup-ollama.sh
echo.
echo    This will download the required models (~2-3 GB)
echo    First download takes 3-5 minutes
echo.
echo To view logs:
echo    docker-compose logs -f
echo.
echo To stop:
echo    docker-compose down
echo.
pause

