#!/bin/bash

# Zeta AI - Native Startup (No Docker)
# Uses native Milvus Lite (SQLite-based) instead of Docker containers

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$SCRIPT_DIR/.logs"
PID_FILE="$LOG_DIR/zeta.pids"

mkdir -p "$LOG_DIR"
> "$PID_FILE"

log_msg() { echo -e "${BLUE}[$(date '+%H:%M:%S')]${NC} $1"; }
success_msg() { echo -e "${GREEN}✅ $1${NC}"; }
error_msg() { echo -e "${RED}❌ $1${NC}"; }
warning_msg() { echo -e "${YELLOW}⚠️  $1${NC}"; }

cleanup() {
    echo ""
    warning_msg "Shutting down services..."
    
    while IFS= read -r pid; do
        if kill -0 "$pid" 2>/dev/null; then
            kill "$pid" 2>/dev/null || true
        fi
    done < "$PID_FILE"
    
    success_msg "All services stopped"
    exit 0
}

trap cleanup SIGINT SIGTERM

echo -e "${BLUE}"
cat << "EOF"
  ╔═════════════════════════════════════════╗
  ║  🚀 Zeta AI - Native Stack (No Docker) 🚀║
  ║                                         ║
  ║   Starting all services with logging    ║
  ╚═════════════════════════════════════════╝
EOF
echo -e "${NC}"

# Check prerequisites
log_msg "Checking prerequisites..."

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
log_msg "Checking for Ollama..."

if command -v ollama &> /dev/null; then
    success_msg "Ollama found (native)"
    
    # Start Ollama server
    log_msg "Starting Ollama..."
    ollama serve >> "$LOG_DIR/ollama.log" 2>&1 &
    OLLAMA_PID=$!
    echo $OLLAMA_PID >> "$PID_FILE"
    success_msg "Ollama started (PID: $OLLAMA_PID)"
    
    sleep 3
    
    # Pull models
    warning_msg "Pulling models (first time: 5-10 min)..."
    ollama pull mxbai-embed-large >> "$LOG_DIR/ollama-models.log" 2>&1 &
    ollama pull llama3.2 >> "$LOG_DIR/ollama-models.log" 2>&1 &
    wait
    success_msg "Ollama models ready"
else
    warning_msg "Ollama not installed. Install from: https://ollama.ai"
    warning_msg "Continuing without Ollama (RAG features will be limited)"
fi

echo ""

# Backend Setup
log_msg "Setting up backend..."
cd "$SCRIPT_DIR/backend"

if [ ! -d "venv" ]; then
    log_msg "Creating Python virtual environment..."
    python3 -m venv venv >> "$LOG_DIR/backend-setup.log" 2>&1
    success_msg "Virtual environment created"
fi

source venv/bin/activate

log_msg "Installing backend dependencies..."
pip install -q -r requirements.txt >> "$LOG_DIR/backend-setup.log" 2>&1

# Replace Milvus with Milvus Lite in app.py for testing
if ! grep -q "milvus_lite" app.py; then
    warning_msg "Installing Milvus Lite (SQLite-based)..."
    pip install -q milvus-lite >> "$LOG_DIR/backend-setup.log" 2>&1
fi

success_msg "Backend dependencies installed"

log_msg "Starting FastAPI backend..."
uvicorn app:app --reload --host 0.0.0.0 --port 8000 >> "$LOG_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID >> "$PID_FILE"
success_msg "Backend started (PID: $BACKEND_PID)"

sleep 3

echo ""

# Frontend Setup
log_msg "Setting up frontend..."
cd "$SCRIPT_DIR/frontend"

if [ ! -d "node_modules" ]; then
    log_msg "Installing npm dependencies (1-2 min)..."
    npm install >> "$LOG_DIR/frontend-setup.log" 2>&1
    success_msg "Frontend dependencies installed"
fi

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
echo ""
echo -e "${YELLOW}📋 Log files in:${NC}"
echo -e "   ${BLUE}$LOG_DIR/${NC}"
echo -e "   • frontend.log"
echo -e "   • backend.log"
echo -e "   • ollama.log (if installed)"
echo ""
echo -e "${YELLOW}🔍 View logs:${NC}"
echo -e "   ${BLUE}tail -f $LOG_DIR/frontend.log${NC}"
echo -e "   ${BLUE}tail -f $LOG_DIR/backend.log${NC}"
echo ""
echo -e "${YELLOW}⏹️  To stop: Press ${BLUE}Ctrl+C${NC}"
echo ""

# Monitor services
while true; do
    if ! kill -0 $BACKEND_PID 2>/dev/null; then
        error_msg "Backend process died"
    fi
    
    if ! kill -0 $FRONTEND_PID 2>/dev/null; then
        error_msg "Frontend process died"
    fi
    
    if command -v ollama &> /dev/null; then
        if ! kill -0 $OLLAMA_PID 2>/dev/null; then
            error_msg "Ollama process died"
        fi
    fi
    
    sleep 5
done
