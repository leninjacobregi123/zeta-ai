#!/bin/bash

# Zeta AI - Complete Startup Script with Unified Logging
# This script starts all services and streams all logs in real-time

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$SCRIPT_DIR/.logs"
PID_FILE="$LOG_DIR/zeta.pids"

# Service names
MILVUS_NAME="zeta_milvus"
OLLAMA_NAME="zeta_ollama"

# Create logs directory
mkdir -p "$LOG_DIR"
> "$PID_FILE"  # Clear PID file

# Function to print with timestamp
log_msg() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

# Function to print success
success_msg() {
    echo -e "${GREEN}✅ $1${NC}"
}

# Function to print error
error_msg() {
    echo -e "${RED}❌ $1${NC}"
}

# Function to print warning
warning_msg() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Cleanup function
cleanup() {
    echo ""
    warning_msg "Shutting down services..."
    
    # Kill all background processes
    while IFS= read -r pid; do
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null || true
        fi
    done < "$PID_FILE"
    
    # Stop Docker containers
    docker stop $MILVUS_NAME $OLLAMA_NAME 2>/dev/null || true
    
    success_msg "All services stopped"
    echo "Logs saved in: $LOG_DIR"
    exit 0
}

# Set trap for Ctrl+C
trap cleanup SIGINT SIGTERM

# Main startup
echo -e "${BLUE}"
cat << "EOF"
  ╔═══════════════════════════════════════╗
  ║     🚀 Zeta AI - Complete Stack 🚀    ║
  ║                                       ║
  ║  Starting all services with logging   ║
  ╚═══════════════════════════════════════╝
EOF
echo -e "${NC}"

# Step 1: Check prerequisites
log_msg "Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    error_msg "Docker not found"
    exit 1
fi
success_msg "Docker found"

if ! command -v python3 &> /dev/null; then
    error_msg "Python 3 not found"
    exit 1
fi
success_msg "Python 3 found"

if ! command -v node &> /dev/null; then
    error_msg "Node.js not found"
    exit 1
fi
success_msg "Node.js found"

if ! command -v npm &> /dev/null; then
    error_msg "npm not found"
    exit 1
fi
success_msg "npm found"

echo ""

# Step 2: Start Milvus
log_msg "Starting Milvus..."
docker stop $MILVUS_NAME 2>/dev/null || true
docker rm $MILVUS_NAME 2>/dev/null || true

docker run -d \
  --name $MILVUS_NAME \
  -p 19530:19530 \
  -p 9091:9091 \
  -v milvus_data:/var/lib/milvus \
  milvusdb/milvus:latest > "$LOG_DIR/milvus.pid"

sleep 5

if docker ps | grep -q $MILVUS_NAME; then
    success_msg "Milvus started (PID logged)"
else
    error_msg "Milvus failed to start"
    docker logs $MILVUS_NAME >> "$LOG_DIR/milvus.log"
    exit 1
fi

# Stream Milvus logs
docker logs -f $MILVUS_NAME >> "$LOG_DIR/milvus.log" 2>&1 &
MILVUS_LOG_PID=$!
echo $MILVUS_LOG_PID >> "$PID_FILE"

echo ""

# Step 3: Start Ollama
log_msg "Starting Ollama..."
docker stop $OLLAMA_NAME 2>/dev/null || true
docker rm $OLLAMA_NAME 2>/dev/null || true

docker run -d \
  --name $OLLAMA_NAME \
  -p 11434:11434 \
  -v ollama_data:/root/.ollama \
  ollama/ollama:latest > "$LOG_DIR/ollama.pid"

sleep 5

if docker ps | grep -q $OLLAMA_NAME; then
    success_msg "Ollama started (PID logged)"
else
    error_msg "Ollama failed to start"
    docker logs $OLLAMA_NAME >> "$LOG_DIR/ollama.log"
    exit 1
fi

# Stream Ollama logs
docker logs -f $OLLAMA_NAME >> "$LOG_DIR/ollama.log" 2>&1 &
OLLAMA_LOG_PID=$!
echo $OLLAMA_LOG_PID >> "$PID_FILE"

echo ""
warning_msg "Pulling Ollama models (first time: 5-10 min, ~2-3 GB)..."

# Pull models
docker exec $OLLAMA_NAME ollama pull mxbai-embed-large >> "$LOG_DIR/ollama-models.log" 2>&1
docker exec $OLLAMA_NAME ollama pull llama3.2 >> "$LOG_DIR/ollama-models.log" 2>&1

success_msg "Ollama models ready"

echo ""

# Step 4: Backend Setup
log_msg "Setting up backend..."
cd "$SCRIPT_DIR/backend"

if [ ! -d "venv" ]; then
    log_msg "Creating Python virtual environment..."
    python3 -m venv venv >> "$LOG_DIR/backend-setup.log" 2>&1
    success_msg "Virtual environment created"
fi

# Activate venv and install dependencies
source venv/bin/activate
pip install -q -r requirements.txt >> "$LOG_DIR/backend-setup.log" 2>&1
success_msg "Backend dependencies installed"

# Start backend
log_msg "Starting FastAPI backend..."
uvicorn app:app --reload --host 0.0.0.0 --port 8000 >> "$LOG_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID >> "$PID_FILE"
success_msg "Backend started (PID: $BACKEND_PID)"

sleep 3

echo ""

# Step 5: Frontend Setup
log_msg "Setting up frontend..."
cd "$SCRIPT_DIR/frontend"

if [ ! -d "node_modules" ]; then
    log_msg "Installing npm dependencies (first time: 1-2 min)..."
    npm install >> "$LOG_DIR/frontend-setup.log" 2>&1
    success_msg "Frontend dependencies installed"
fi

# Start frontend
log_msg "Starting React frontend..."
npm run dev >> "$LOG_DIR/frontend.log" 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID >> "$PID_FILE"
success_msg "Frontend started (PID: $FRONTEND_PID)"

sleep 3

echo ""
echo -e "${GREEN}════════════════════════════════════════════════${NC}"
echo -e "${GREEN}🎉 All services are running!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════${NC}"
echo ""
echo -e "${YELLOW}📍 Access the application:${NC}"
echo -e "   Frontend:  ${BLUE}http://localhost:5173${NC}"
echo -e "   Backend:   ${BLUE}http://localhost:8000${NC}"
echo -e "   Milvus:    ${BLUE}localhost:19530${NC}"
echo -e "   Ollama:    ${BLUE}localhost:11434${NC}"
echo ""
echo -e "${YELLOW}📋 Log files:${NC}"
echo -e "   Frontend:  ${BLUE}$LOG_DIR/frontend.log${NC}"
echo -e "   Backend:   ${BLUE}$LOG_DIR/backend.log${NC}"
echo -e "   Milvus:    ${BLUE}$LOG_DIR/milvus.log${NC}"
echo -e "   Ollama:    ${BLUE}$LOG_DIR/ollama.log${NC}"
echo ""
echo -e "${YELLOW}🔍 View real-time logs:${NC}"
echo -e "   Frontend:  ${BLUE}tail -f $LOG_DIR/frontend.log${NC}"
echo -e "   Backend:   ${BLUE}tail -f $LOG_DIR/backend.log${NC}"
echo -e "   All logs:  ${BLUE}tail -f $LOG_DIR/*.log${NC}"
echo ""
echo -e "${YELLOW}⏹️  To stop all services:${NC}"
echo -e "   Press ${BLUE}Ctrl+C${NC} here"
echo ""
echo -e "${YELLOW}💾 PIDs saved in:${NC}"
echo -e "   ${BLUE}$PID_FILE${NC}"
echo ""

# Keep script running and display logs
while true; do
    # Check if any service died
    if ! docker ps | grep -q $MILVUS_NAME; then
        error_msg "Milvus container stopped unexpectedly"
    fi
    
    if ! docker ps | grep -q $OLLAMA_NAME; then
        error_msg "Ollama container stopped unexpectedly"
    fi
    
    if ! kill -0 $BACKEND_PID 2>/dev/null; then
        error_msg "Backend process died (PID: $BACKEND_PID)"
    fi
    
    if ! kill -0 $FRONTEND_PID 2>/dev/null; then
        error_msg "Frontend process died (PID: $FRONTEND_PID)"
    fi
    
    sleep 5
done
