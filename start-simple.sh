#!/bin/bash

# Zeta AI - Lightweight Docker Setup
# Uses pre-built images only, no building during startup

set -e

echo "🚀 Starting Zeta AI Stack (Lightweight)..."
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed."
    exit 1
fi

echo "✅ Docker found"
echo ""

# Variables
NETWORK="zeta_network"
MILVUS="zeta_milvus"
OLLAMA="zeta_ollama"

# Clean up
echo "🧹 Cleaning up old containers..."
docker stop $MILVUS $OLLAMA 2>/dev/null || true
docker rm $MILVUS $OLLAMA 2>/dev/null || true

# Create network
docker network inspect $NETWORK > /dev/null 2>&1 || docker network create $NETWORK

echo ""
echo "📦 Starting services..."
echo ""

# Milvus
echo "1️⃣  Starting Milvus (vector database)..."
docker run -d \
  --name $MILVUS \
  --network $NETWORK \
  -p 19530:19530 \
  -p 9091:9091 \
  -v milvus_data:/var/lib/milvus \
  milvusdb/milvus:latest

# Ollama
echo "2️⃣  Starting Ollama (LLM server)..."
docker run -d \
  --name $OLLAMA \
  --network $NETWORK \
  -p 11434:11434 \
  -v ollama_data:/root/.ollama \
  ollama/ollama:latest

echo ""
echo "⏳ Waiting 20 seconds for services to start..."
sleep 20

echo ""
echo "✅ Milvus & Ollama are running!"
echo ""
echo "📍 Service URLs:"
echo "   Milvus: localhost:19530"
echo "   Ollama: localhost:11434"
echo ""
echo "📋 Next steps:"
echo ""
echo "1️⃣  SETUP: Pull required Ollama models (one-time, takes 5-10 min):"
echo "   ./setup-ollama.sh"
echo ""
echo "2️⃣  BACKEND: Start the FastAPI backend (new terminal):"
echo "   cd backend"
echo "   python -m venv venv"
echo "   source venv/bin/activate  # or: venv\\Scripts\\activate (Windows)"
echo "   pip install -r requirements.txt"
echo "   uvicorn app:app --reload --host 0.0.0.0 --port 8000"
echo ""
echo "3️⃣  FRONTEND: Start the React frontend (new terminal):"
echo "   cd frontend"
echo "   npm install"
echo "   npm run dev"
echo ""
echo "4️⃣  OPEN: http://localhost:5173"
echo ""
echo "❌ To stop Milvus & Ollama:"
echo "   docker stop $MILVUS $OLLAMA"
