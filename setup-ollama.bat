@echo off
REM Setup script for Ollama models (Windows)

echo 🧠 Pulling Ollama models...
echo.

echo Waiting for Ollama to be ready...
setlocal enabledelayedexpansion
for /L %%i in (1,1,30) do (
    for /f %%j in ('curl -s http://localhost:11434/api/tags 2^>nul') do (
        echo ✅ Ollama is ready
        goto :continue
    )
    echo ⏳ Waiting for Ollama... (%%i/30)
    timeout /t 2 /nobreak
)

:continue
echo.
echo 📥 Pulling embedding model (mxbai-embed-large)...
docker exec zeta_ollama ollama pull mxbai-embed-large

echo.
echo 📥 Pulling LLM model (llama3.2)...
docker exec zeta_ollama ollama pull llama3.2

echo.
echo ✅ Models ready! You can now use the application.
pause
