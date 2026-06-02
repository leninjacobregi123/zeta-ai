<div align="center">
  <img src="frontend/public/logo.png" alt="Zeta AI Logo" width="120" />
  <h1>Zeta AI</h1>
  <p><strong>Turn any YouTube lecture into an interactive study session — 100% locally, 100% privately.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white" />
    <img src="https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white" />
    <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
    <img src="https://img.shields.io/badge/Vite-5-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
    <img src="https://img.shields.io/badge/Ollama-local-black?style=for-the-badge&logo=ollama&logoColor=white" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" />
  </p>
</div>

---

## ✨ What is Zeta AI?

Zeta AI is a **self-hosted, fully private AI learning assistant** for educational YouTube videos. Paste any YouTube link and Zeta instantly:

- 📜 Extracts a **real-time synchronised transcript** — click any line to seek the video
- 📑 Generates **semantic video chapters** — AI-authored topic cards with nested transcript paragraphs
- 🤖 Powers an **AI Chat Tutor** — ask anything about the video; answers stream word-by-word with clickable timestamp citations
- 🃏 Builds a **Study Flashcard Deck** — auto-generated Q&A cards with 3-D flip animations
- 🔒 **All AI inference runs 100% locally** — no data ever leaves your machine

---

## 🔒 Local Privacy Architecture

> **Your data never leaves your machine.**

Zeta AI is designed from the ground up for complete data sovereignty:

| Component | Where it runs | Sends data externally? |
|-----------|--------------|------------------------|
| **LLM (llama3.2)** | Your GPU via Ollama | ❌ Never |
| **Embeddings (mxbai-embed-large)** | Your GPU via Ollama | ❌ Never |
| **In-memory RAG vector store** | Process RAM | ❌ Never |
| **YouTube transcript extraction** | yt-dlp, local | Only fetches public captions from YouTube |
| **FastAPI backend** | Localhost / Docker | ❌ No external calls |
| **React frontend** | Your browser | ❌ No telemetry |

The only network call made by Zeta is fetching the **public closed-caption track** from YouTube's CDN — the same data visible on any browser. No user queries, no transcript text, and no personal data are ever transmitted to a third party.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         User's Browser                              │
│                                                                     │
│   ┌─────────────────────────────────────────────────────────────┐   │
│   │               React + Vite SPA (nginx :3000)                │   │
│   │  ┌──────────┐  ┌──────────────┐  ┌───────────────────────┐ │   │
│   │  │ Chapters │  │  AI Tutor    │  │  Flashcard Study Deck │ │   │
│   │  │ + Transcript│  │  (RAG Chat) │  │  (Flip Cards)        │ │   │
│   │  └──────────┘  └──────────────┘  └───────────────────────┘ │   │
│   └─────────────────────────────────────────────────────────────┘   │
└────────────────────────────┬────────────────────────────────────────┘
                             │ HTTP / SSE (localhost:9000)
┌────────────────────────────▼────────────────────────────────────────┐
│                  FastAPI Backend (:9000)                             │
│                                                                     │
│  ┌──────────────────┐  ┌────────────────────┐  ┌────────────────┐  │
│  │  YouTube Captions│  │  LLM Inference     │  │  In-Memory RAG │  │
│  │  (yt-dlp, 3-tier │  │  /extract-chapters │  │  numpy cosine  │  │
│  │   bot bypass)    │  │  /extract-flashcard│  │  similarity    │  │
│  └──────────────────┘  └────────────────────┘  └────────────────┘  │
└────────────────────────────┬────────────────────────────────────────┘
                             │ Ollama SDK / HTTP (:11434)
┌────────────────────────────▼────────────────────────────────────────┐
│                     Ollama Engine (:11434)                           │
│                                                                     │
│   ┌───────────────────────┐    ┌───────────────────────────────┐   │
│   │  llama3.2 (3B params) │    │  mxbai-embed-large (670MB)   │   │
│   │  LLM — text gen       │    │  Embedding model — RAG        │   │
│   │  2.8 GB VRAM          │    │  769 MB VRAM                  │   │
│   └───────────────────────┘    └───────────────────────────────┘   │
│                                                                     │
│   GPU: NVIDIA GTX 1650 4GB  —  100% GPU, zero CPU offloading       │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

### Frontend
| Tool | Version | Role |
|------|---------|------|
| **React** | 18 | UI framework |
| **Vite** | 5 | Build tool & dev server |
| **Tailwind CSS** | 3 | Utility-first styling |
| **Lucide React** | latest | Icon system |
| **YouTube IFrame API** | — | Embedded player + seekTo control |
| **nginx** | 1.27-alpine | Production static file serving (Docker) |

### Backend
| Tool | Version | Role |
|------|---------|------|
| **Python** | 3.12 | Runtime |
| **FastAPI** | 0.115 | REST API framework |
| **Uvicorn** | 0.32 | ASGI server |
| **Pydantic** | 2 | Request/response validation |
| **yt-dlp** | 2024.11 | YouTube caption extraction with bot-bypass |
| **numpy** | 2.2 | In-memory vector store (cosine similarity RAG) |
| **Ollama Python SDK** | 0.4 | LLM + embedding model client |
| **secretstorage** | 3.3 | Linux keyring access for yt-dlp cookie decryption |
| **requests** | 2.32 | HTTP client (Ollama REST + caption fallback) |

### AI / Models
| Model | Size | VRAM | Role |
|-------|------|------|------|
| **llama3.2** (Meta) | 3B params | ~2.8 GB | Chat, chapter gen, flashcard gen, summarisation |
| **mxbai-embed-large** | 335M params | ~769 MB | Semantic embeddings for RAG retrieval |

### Infrastructure
| Tool | Role |
|------|------|
| **Docker** | Containerisation |
| **Docker Compose** | Multi-service orchestration |
| **NVIDIA Container Toolkit** | GPU passthrough to Ollama container |

---

## 🚀 Quick Start — Docker (Recommended)

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) ≥ 24 or Docker Engine + Compose plugin
- NVIDIA GPU + [nvidia-container-toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/install-guide.html) *(optional but recommended)*
- 6 GB free disk space for model weights

### 1. Clone & configure

```bash
git clone https://github.com/your-org/zeta-ai.git
cd zeta-ai
cp .env.example .env          # review and adjust if needed
```

### 2. Start the stack

```bash
docker compose up -d
```

This starts three services:
- `zeta_ollama` — Ollama engine on port **11434**
- `zeta_backend` — FastAPI API on port **9000**
- `zeta_frontend` — nginx SPA on port **3000**

### 3. Pull AI models (first run only)

```bash
docker exec zeta_ollama ollama pull llama3.2
docker exec zeta_ollama ollama pull mxbai-embed-large
```

> Model weights are stored in the `ollama_models` Docker volume and persist across restarts.

### 4. Open the app

Navigate to **[http://localhost:3000](http://localhost:3000)** 🎉

### Verify services

```bash
docker compose ps                       # all services should be "healthy"
curl http://localhost:9000/health       # {"status":"ok","ollama_reachable":true}
```

---

## 💻 Quick Start — Native Development

### Prerequisites
- Python 3.12+
- Node.js 20+
- [Ollama](https://ollama.com) installed and running natively

### 1. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env: set OLLAMA_HOST=http://localhost:11434

uvicorn app:app --host 0.0.0.0 --port 9000 --reload
```

### 2. Pull models (first run only)

```bash
ollama pull llama3.2
ollama pull mxbai-embed-large
```

### 3. Frontend

```bash
cd frontend
cp .env.example .env
# Edit .env: VITE_API_URL=http://localhost:9000

npm install
npm run dev
```

Open **[http://localhost:5173](http://localhost:5173)**

---

## ⚙️ Environment Variables

### Root `.env` (Docker Compose)

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_MODEL` | `llama3.2` | Ollama model for text generation |
| `EMBED_MODEL` | `mxbai-embed-large` | Ollama model for embeddings |
| `BACKEND_PORT` | `9000` | Host port for the FastAPI backend |
| `FRONTEND_PORT` | `3000` | Host port for the nginx frontend |
| `VITE_API_URL` | `http://localhost:9000` | Backend URL baked into the React bundle |

### Backend `.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `OLLAMA_HOST` | `http://localhost:11434` | Ollama base URL (`http://ollama:11434` in Docker) |
| `LLM_MODEL` | `llama3.2` | Generation model |
| `EMBED_MODEL` | `mxbai-embed-large` | Embedding model |
| `PORT` | `9000` | Uvicorn listen port |

### Frontend `.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `http://localhost:9000` | Backend REST API base URL |

---

## 📡 API Reference

All endpoints accept and return `application/json` unless noted.

### System
| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Liveness probe; includes Ollama reachability |
| `GET` | `/` | Service info |
| `GET` | `/docs` | Interactive Swagger UI |

### YouTube
| Method | Path | Body | Description |
|--------|------|------|-------------|
| `POST` | `/youtube/transcript` | `{"url": "..."}` | Synchronously fetch captions & video metadata |
| `POST` | `/youtube/process` | `{"url": "..."}` | Queue async processing job |
| `GET` | `/youtube/status/{job_id}` | — | Poll async job status |

### AI Inference
| Method | Path | Body | Description |
|--------|------|------|-------------|
| `POST` | `/extract-key-points` | `{"text": "..."}` | Top-10 key points (JSON array) |
| `POST` | `/extract-chapters` | `{"text": "..."}` | 5-8 semantic chapters (JSON array) |
| `POST` | `/extract-flashcards` | `{"text": "..."}` | Q&A flashcard deck (JSON array) |

### RAG (Retrieval-Augmented Generation)
| Method | Path | Body | Description |
|--------|------|------|-------------|
| `POST` | `/rag/ingest` | `{"text":"...","collection_name":"...","segments":[...]}` | Embed transcript into vector store |
| `POST` | `/rag/query` | `{"query":"...","collection_name":"...","top_k":5}` | Stream LLM response with sources (`text/event-stream`) |

#### RAG Query response format (newline-delimited JSON)
```jsonl
{"type": "sources", "sources": [{"id": 1, "start_time": 42.5, "text": "..."}]}
{"type": "text", "content": "The "}
{"type": "text", "content": "answer "}
{"type": "text", "content": "is..."}
```

---

## 🐳 Docker Commands Reference

```bash
# Build images (force fresh)
docker compose build --no-cache

# Start all services in the background
docker compose up -d

# Watch logs for all services
docker compose logs -f

# Watch logs for a specific service
docker compose logs -f backend

# Stop services (keep volumes)
docker compose down

# Stop services and delete volumes (removes downloaded models!)
docker compose down -v

# Verify GPU usage inside Ollama
docker exec zeta_ollama ollama ps

# Open a shell in the backend container
docker exec -it zeta_backend bash
```

---

## 📁 Project Structure

```
zeta-ai/
├── backend/
│   ├── app.py                  # FastAPI application (single-file, ~400 LOC)
│   ├── requirements.txt        # Pinned Python dependencies
│   ├── Dockerfile              # Two-stage production Docker image
│   ├── .env.example            # Backend environment variable template
│   └── .dockerignore
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx             # Main React application
│   │   ├── index.css           # Global styles + Tailwind directives
│   │   └── main.jsx            # React entry point
│   ├── public/
│   │   └── logo.png            # Brand logo (transparent PNG)
│   ├── nginx.conf              # Production nginx SPA config
│   ├── Dockerfile              # Node build + nginx runtime
│   ├── .env.example            # Frontend environment variable template
│   ├── package.json
│   └── vite.config.js
│
├── docker-compose.yml          # Full stack orchestration
├── .env.example                # Root environment variable template
├── .dockerignore               # Root Docker build exclusions
└── README.md
```

---

## 🤝 Contributing

1. **Fork** the repository
2. Create a feature branch: `git checkout -b feat/your-feature`
3. Commit with conventional commits: `git commit -m "feat: add X"`
4. Push and open a Pull Request

Please ensure:
- Python code passes `ruff check` and `ruff format`
- No secrets or API keys are committed
- Docker build completes with `docker compose build --no-cache`

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
  <sub>Built with ❤️ — completely local, completely private.</sub>
</div>
