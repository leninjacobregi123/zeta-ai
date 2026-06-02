# 🚀 Zeta AI - One Command Startup

## Quick Start (1 Command)

### Linux / Mac
```bash
chmod +x start
./start
```

That's it! 🎉

---

## What This Does

✅ **Installs everything in parallel** (2-3 minutes)
✅ **Starts all services** automatically
✅ **Logs everything** to `.logs/` directory
✅ **Press Ctrl+C** to stop everything

---

## First Run

```bash
./start
```

Wait for this output:
```
🎉 All services are running!

📍 Open in browser:
   http://localhost:5173
```

Then open **http://localhost:5173** in your browser! 🎉

---

## What This Script Does

✅ **Starts all services automatically:**
- Milvus (vector database)
- Ollama (LLM + embeddings)  
- Backend (FastAPI on port 8000)
- Frontend (React on port 5173)

✅ **Logs everything:**
- All logs saved to `.logs/` directory
- Real-time monitoring of each service
- Easy debugging with separate log files

✅ **One-time setup:**
- Creates virtual environments
- Installs npm dependencies
- Pulls Ollama models (~2-3 GB first run)
- Handles everything automatically

---

## What to Do After Running

1. **Wait for startup** (~5-10 min on first run for model downloads)

2. **Open browser** → http://localhost:5173

3. **View logs in real-time** (optional):
   ```bash
   tail -f .logs/backend.log
   tail -f .logs/frontend.log
   tail -f .logs/ollama.log
   ```

4. **Stop everything** → Press Ctrl+C in the terminal

---

## Log Files

Located in `.logs/` directory:
- `frontend.log` — React app logs
- `backend.log` — FastAPI logs
- `milvus.log` — Vector database logs
- `ollama.log` — LLM server logs
- `ollama-models.log` — Model download logs
- `frontend-setup.log` — npm install logs
- `backend-setup.log` — pip install logs

---

## Troubleshooting

**If something crashes, check:**
```bash
cat .logs/backend.log | tail -50
cat .logs/frontend.log | tail -50
cat .logs/ollama.log | tail -50
```

**If port is in use:**
```bash
# Linux/Mac
lsof -i :5173    # Frontend
lsof -i :8000    # Backend

# Windows
netstat -ano | findstr :5173
netstat -ano | findstr :8000
```

**If Docker fails:**
```bash
docker ps -a
docker logs zeta_milvus
docker logs zeta_ollama
```

---

## Architecture

```
┌─────────────────────────────────────┐
│   start-all.sh / start-all.bat      │
├─────────────────────────────────────┤
│ Starts:                             │
│ ├─ Milvus (port 19530)              │
│ ├─ Ollama (port 11434)              │
│ ├─ Backend (port 8000)              │
│ └─ Frontend (port 5173)             │
├─────────────────────────────────────┤
│ Logs to:                            │
│ └─ .logs/*.log                      │
└─────────────────────────────────────┘
```

---

## System Requirements

- Docker (for Milvus & Ollama)
- Python 3.10+
- Node.js 18+
- npm
- At least 4GB RAM available
- 10GB disk space (for models & databases)

---

## First Run Notes

⏱️ **First run takes 5-10 minutes** because:
1. Docker pulls Milvus image (~1 min)
2. Docker pulls Ollama image (~1 min)
3. Ollama downloads `mxbai-embed-large` model (~1-2 GB)
4. Ollama downloads `llama3.2` model (~1-2 GB)
5. npm installs dependencies
6. pip installs dependencies

💾 **Subsequent runs: ~30 seconds** (everything cached)

---

## Next Steps

Once running, go to:
- **Frontend:** http://localhost:5173
- **API Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/health

Try uploading an audio file and see the full pipeline in action! 🎵➡️📝➡️💬
