#!/bin/bash

# Zeta AI - Quick Start Script
# This script uses pure Docker commands (no docker-compose) for reliability

set -e

NETWORK_NAME="zeta_network"
MILVUS_NAME="zeta_milvus"
OLLAMA_NAME="zeta_ollama"
BACKEND_NAME="zeta_backend"
FRONTEND_NAME="zeta_frontend"

echo "🚀 Starting Zeta AI Stack..."
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

echo "✅ Docker found"
echo ""

# Clean up old containers
echo "🧹 Cleaning up old containers..."
docker stop $MILVUS_NAME $OLLAMA_NAME $BACKEND_NAME $FRONTEND_NAME 2>/dev/null || true
docker rm $MILVUS_NAME $OLLAMA_NAME $BACKEND_NAME $FRONTEND_NAME 2>/dev/null || true
sleep 2

# Create network if it doesn't exist
docker network inspect $NETWORK_NAME > /dev/null 2>&1 || docker network create $NETWORK_NAME

echo ""
echo "📦 Starting services..."
echo ""

# Start Milvus
echo "1️⃣  Starting Milvus..."
docker run -d \
  --name $MILVUS_NAME \
  --network $NETWORK_NAME \
  -p 19530:19530 \
  -p 9091:9091 \
  -e COMMON_STORAGETYPE=local \
  -v milvus_data:/var/lib/milvus \
  milvusdb/milvus:latest

# Start Ollama
echo "2️⃣  Starting Ollama..."
docker run -d \
  --name $OLLAMA_NAME \
  --network $NETWORK_NAME \
  -p 11434:11434 \
  -e OLLAMA_HOST=0.0.0.0:11434 \
  -v ollama_data:/root/.ollama \
  ollama/ollama:latest

echo ""
echo "⏳ Waiting for Milvus and Ollama to be ready..."
sleep 10

# Build backend image
echo "3️⃣  Building backend..."
cd backend
docker build -t zeta_backend:latest .
cd ..

# Start backend
echo "4️⃣  Starting backend..."
docker run -d \
  --name $BACKEND_NAME \
  --network $NETWORK_NAME \
  -p 8000:8000 \
  -e PYTHONUNBUFFERED=1 \
  -v "$(pwd)/backend:/app" \
  -v milvus_rag:/app/milvus_rag.db \
  zeta_backend:latest \
  uvicorn app:app --host 0.0.0.0 --port 8000 --reload

# Build frontend image
echo "5️⃣  Building frontend..."
cd frontend
docker build -t zeta_frontend:latest .
cd ..

# Start frontend
echo "6️⃣  Starting frontend..."
docker run -d \
  --name $FRONTEND_NAME \
  --network $NETWORK_NAME \
  -p 5173:5173 \
  -e VITE_API_URL=http://localhost:8000 \
  -v "$(pwd)/frontend/src:/app/src" \
  -v "$(pwd)/frontend/public:/app/public" \
  zeta_frontend:latest \
  sh -c "npm install && npm run dev -- --host 0.0.0.0"

echo ""
echo "🎉 All services are starting!"
echo ""
echo "📍 Access the application at:"
echo "   Frontend: http://localhost:5173"
echo "   Backend API: http://localhost:8000"
echo "   Milvus: localhost:19530"
echo "   Ollama: localhost:11434"
echo ""
echo "⚠️  IMPORTANT: Before using the app, pull Ollama models:"
echo "   ./setup-ollama.sh"
echo ""
echo "To view logs:"
echo "   docker logs -f $BACKEND_NAME"
echo "   docker logs -f $FRONTEND_NAME"
echo "   docker logs -f $OLLAMA_NAME"
echo ""
echo "To stop all:"
echo "   docker stop $MILVUS_NAME $OLLAMA_NAME $BACKEND_NAME $FRONTEND_NAME"


