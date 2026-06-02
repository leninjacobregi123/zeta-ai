#!/bin/bash

# Setup script for Ollama models
# Run this once before starting the full stack

echo "🧠 Pulling Ollama models..."
echo ""

# Wait for Ollama to be ready
echo "Waiting for Ollama to be ready..."
for i in {1..30}; do
  if curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then
    echo "✅ Ollama is ready"
    break
  fi
  echo "⏳ Waiting for Ollama... ($i/30)"
  sleep 2
done

# Pull models
echo ""
echo "📥 Pulling embedding model (mxbai-embed-large)..."
docker exec zeta_ollama ollama pull mxbai-embed-large

echo ""
echo "📥 Pulling LLM model (llama3.2)..."
docker exec zeta_ollama ollama pull llama3.2

echo ""
echo "✅ Models ready! You can now use the application."
