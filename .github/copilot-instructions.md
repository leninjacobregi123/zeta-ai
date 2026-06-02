# Copilot instructions for this repository

Purpose: give future Copilot sessions the precise commands, architecture summary, and repository-specific conventions needed to act effectively.

---

## Quick commands (build / run / install)

### Using the Unified Startup Script (Recommended - 1 Step)

```bash
chmod +x start
./start
```

This single command:
1. ✅ Installs Python backend dependencies
2. ✅ Installs Node.js frontend dependencies  
3. ✅ Pulls required Ollama models (first run only, ~3 min)
4. ✅ Starts all services in parallel
5. ✅ Logs everything to `.logs/` directory

**Then open http://localhost:5173 in your browser.**

All services running:
- Ollama (port 11434) - LLM & embeddings
- Backend FastAPI (port 8000) - API server
- Frontend React (port 5173) - UI

Monitor logs:
```bash
tail -f .logs/backend.log
tail -f .logs/frontend.log
tail -f .logs/ollama.log
```

Stop all services: Press `Ctrl+C` in the terminal

### Manual Setup (No Docker)

- Backend setup & run (FastAPI):
  - Create venv: `python -m venv backend/venv`
  - Activate: `source backend/venv/bin/activate` (Linux/Mac) or `backend\venv\Scripts\activate` (Windows)
  - Install: `pip install -r backend/requirements.txt`
  - Run: `cd backend && uvicorn app:app --reload --host 0.0.0.0 --port 8000`
  - Requires: Ollama running on localhost:11434, Milvus on localhost:19530

- Frontend setup & run (Vite + React):
  - Install: `cd frontend && npm install`
  - Dev server: `cd frontend && npm run dev` (opens http://localhost:5173)
  - Build: `cd frontend && npm run build`
  - Preview build: `cd frontend && npm run preview`
  - E2E tests: `cd frontend && npm install && npx playwright install && npm run test:e2e`

- Single-script usage (standalone pipeline scripts at repo root):
  - Download audio: `python yt-downloader.py`
  - Transcribe: `python transcript.py`
  - Summarize: `python summary.py`
  - RAG/ingest/query: `python rag_with_chatbotp.py`

---

## Where to look first

- **start** — Main unified startup script (Linux/Mac)
- **START_HERE.md** — User-friendly quick start guide
- **.logs/** — Real-time logs for all services
- README.md — high-level project overview
- frontend/src/App.jsx — React UI (YouTube URL → Insights → Q&A)
- backend/app.py — FastAPI entry point with YouTube processing endpoints
- backend/requirements.txt — Python dependencies

---

## High-level architecture

**Project Purpose: YouTube Educational Video Summarizer**
- Takes YouTube URLs
- Downloads & transcribes videos
- Generates summaries & key points
- Enables AI-powered Q&A about video content

**Overall Flow:**
1. User pastes YouTube URL in frontend (React)
2. Frontend calls `/youtube/process` endpoint
3. Backend: downloads video → extracts audio → transcribes with Whisper
4. Backend returns transcription + video metadata (title, duration, channel)
5. Frontend: Display transcription, then offer two options:
   - **Extract Insights**: Summarize + extract key points
   - **Ask Questions**: Index video content in Milvus, enable RAG Q&A

**Frontend Architecture:**
- React app at frontend/src/App.jsx with multi-step UI:
  - Menu → YouTube input → Insights/Q&A
- Uses axios to call backend endpoints
- Toast notifications for user feedback
- State managed via React hooks
- Responsive design with CSS Grid

**Backend Architecture:**
- FastAPI app at backend/app.py with 5 main endpoints:
  - **POST /youtube/process** — Download YouTube video, extract audio, transcribe (returns video_info + transcription)
  - **POST /extract-key-points** — Extract top 10 key points from text
  - **POST /summarize** — Generate summary from transcription
  - **POST /rag/ingest** — Index video content into Milvus for Q&A
  - **POST /rag/query** — Query with context retrieval + LLM response
- RAGSystem class manages embeddings, vector storage, and conversation history
- CORS enabled for frontend calls

**Data Flow (YouTube Processing):**
1. User enters YouTube URL → clicks "Process Video"
2. Frontend POST /youtube/process with URL
3. Backend: yt-dlp downloads video → ffmpeg extracts audio → Whisper transcribes
4. Backend returns {video_info: {title, duration, channel}, transcription: "..."}
5. Frontend displays video info and transcription preview

**Data Flow (Extract Insights):**
1. Frontend POST /summarize with transcription text
2. Backend calls Ollama llama3.2 with summarization prompt
3. Frontend POST /extract-key-points with transcription text
4. Backend calls Ollama with key-points-extraction prompt
5. Frontend displays summary + key points list

**Data Flow (RAG Q&A):**
1. Frontend POST /rag/ingest with transcription
2. Backend chunks text (512 chars), generates embeddings, stores in Milvus
3. User asks question → POST /rag/query
4. Backend retrieves top-3 relevant chunks, prepends to LLM prompt
5. Ollama generates contextual answer; cached in ConversationBufferMemory
6. Frontend displays answer + context

---

## Key repository conventions and gotchas

- **YouTube URL validation:**
  - Backend checks for "youtube.com" or "youtu.be" in URL
  - Requires internet connection to download video

- **Backend API contracts (new YouTube endpoints):**
  - POST /youtube/process requires {url: "https://www.youtube.com/watch?v=..."}
  - Returns {video_info: {title, duration, channel, upload_date}, transcription: "full text"}
  - POST /extract-key-points requires {text: "..."}
  - Returns {key_points: ["point1", "point2", ...]}

- **External dependencies:**
  - yt-dlp for YouTube download (auto-installed if missing)
  - ffmpeg for audio extraction (must be installed system-wide: `sudo apt install ffmpeg`)
  - Whisper for transcription (from backend/requirements.txt)
  - Ollama for LLM (runs on port 11434)

- **Model & embedding names (hard-coded):**
  - Whisper model: "base" (smallest, fastest)
  - Ollama embedding model: "mxbai-embed-large" (1.3GB, pre-pulled)
  - Ollama chat model: "llama3.2" (1.5GB, pre-pulled)

- **Chunking for RAG:**
  - backend/app.py RAGSystem._text_to_chunks uses 512-char chunks
  - Chunks are individually embedded and stored in Milvus

- **GPU support:**
  - Backend detects CUDA via torch.cuda.is_available()
  - Whisper uses GPU for transcription if available
  - Falls back to CPU gracefully

- **Local-host endpoints & ports:**
  - Ollama: http://localhost:11434 (LLM & embeddings)
  - Milvus: localhost:19530 (vector database)
  - Frontend dev server: http://localhost:5173 (Vite)
  - Backend API: http://localhost:8000 (FastAPI)

- **Avoid scanning backend/venv when searching the codebase** — contains many third-party packages and will dominate searches. Focus on backend/app.py, frontend/src/, and root scripts.

- **Playwright E2E tests:**
  - Located in frontend/tests/
  - Run with `npm run test:e2e` (requires frontend dev server running or built app)
  - Configure baseURL in playwright.config.ts (default: http://localhost:5173)

---

## Tests & linting

- This repository does not include a test suite or lint scripts in package.json/requirements.
- Single-test guidance: there are no unit tests present. To validate behavior run a single script (examples above) with relevant local services running.

---

## Important files to inspect for behavior & conventions

**Docker & Deployment:**
- docker-compose.yml — orchestrates Milvus, Ollama, backend, and frontend
- backend/Dockerfile — Python 3.12 image with FFmpeg and dependencies
- frontend/Dockerfile — multi-stage Node.js build, serves dist with http-server
- start.sh / start.bat — convenience scripts for single-command startup

**Backend:**
- backend/app.py — FastAPI entry point with all 4 endpoints (transcribe, summarize, rag/ingest, rag/query)
- backend/requirements.txt — Python dependencies (FastAPI, pymilvus, ollama, etc.)

**Frontend:**
- frontend/src/main.jsx — React entry point and DOM root
- frontend/src/App.jsx — Main app component with multi-step UI and axios API calls
- frontend/src/index.css — styling (gradients, responsive design)
- frontend/package.json — npm scripts (dev, build, test:e2e)
- frontend/.env — Vite env vars (VITE_API_URL)
- frontend/playwright.config.ts — E2E test configuration
- frontend/tests/example.spec.ts — sample Playwright test

**Shared:**
- README.md — original project overview and service setup notes
- .github/copilot-instructions.md — this file; guidance for Copilot sessions

---

## Notes for Copilot sessions

- When editing or searching code, ignore backend/venv to avoid irrelevant matches.
- If changing model names or endpoint URLs:
  - Update backend/app.py (Whisper model, Ollama endpoint, embedding model)
  - Update legacy scripts (transcript.py, summary.py, rag_with_chatbotp.py) for consistency
  - Test both new backend API and standalone scripts
- The frontend assumes backend is running at VITE_API_URL; update frontend/.env for different hosts
- Playwright tests expect frontend running at http://localhost:5173; update playwright.config.ts for production URLs
- Milvus collections are created on-demand; clear ./milvus_rag.db if schema changes
- RAG system is in-memory across requests (rag_systems dict); restart server to reset conversation history

---

## Quick Reference: Running the full stack

**With Docker (Recommended - 2 steps):**

```bash
# Step 1: Start services
./start.sh                  # Linux/Mac
# OR
start.bat                   # Windows
# OR
docker-compose up --build -d

# Step 2: Pull models (one-time, first run only)
./setup-ollama.sh           # Linux/Mac
# OR
setup-ollama.bat            # Windows
# OR
docker exec zeta_ollama ollama pull mxbai-embed-large
docker exec zeta_ollama ollama pull llama3.2

# Then open http://localhost:5173
```

**Troubleshooting:**
- If services don't start: `docker-compose down && docker-compose up --build -d`
- Check logs: `docker-compose logs -f`
- Check specific service: `docker-compose logs -f backend`
- Memory issues: Increase Docker resources in settings (recommend 4GB+ RAM allocated)

**Without Docker (Manual):**

1. **Terminal 1 (Milvus):**
   ```bash
   docker run -d --name milvus_cpu -p 19530:19530 -v /var/lib/milvus milvusdb/milvus:latest
   ```

2. **Terminal 2 (Ollama):**
   ```bash
   ollama serve
   # (models needed: mxbai-embed-large, llama3.2)
   ```

3. **Terminal 3 (Backend):**
   ```bash
   cd backend
   source venv/bin/activate  # or: python -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   uvicorn app:app --reload --port 8000
   ```

4. **Terminal 4 (Frontend):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

Then open http://localhost:5173 in browser.
