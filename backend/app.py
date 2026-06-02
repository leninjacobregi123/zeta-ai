"""
Zeta AI — FastAPI Backend
=========================
Endpoints
---------
GET  /health                  Liveness + Ollama reachability probe
POST /youtube/transcript      Extract timestamped captions from a YouTube URL
POST /extract-key-points      Summarise transcript into top-10 bullet points
POST /extract-chapters        Divide transcript into semantic chapters (LLM)
POST /extract-flashcards      Generate Q&A flashcard deck from transcript (LLM)
POST /rag/ingest              Embed transcript segments into in-memory vector store
POST /rag/query               RAG-powered streaming chat response
"""

from __future__ import annotations

import json
import logging
import os
import re
import subprocess
import uuid
from typing import Any, Optional

import numpy as np
import requests
from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from tqdm import tqdm

import ollama

# ── Logging ────────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
log = logging.getLogger("zeta-ai")

# ── Runtime configuration from environment ────────────────────────────────────
OLLAMA_HOST: str = os.getenv("OLLAMA_HOST", "http://localhost:11434")
LLM_MODEL: str = os.getenv("LLM_MODEL", "llama3.2")
EMBED_MODEL: str = os.getenv("EMBED_MODEL", "mxbai-embed-large")

# Browsers tried in order for yt-dlp cookie extraction
BROWSER_LIST: list[str] = ["chrome", "firefox", "brave", "chromium", "opera"]

log.info("Ollama host  : %s", OLLAMA_HOST)
log.info("LLM model    : %s", LLM_MODEL)
log.info("Embed model  : %s", EMBED_MODEL)

# ── FastAPI app ────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Zeta AI API",
    version="1.0.0",
    description="YouTube-to-AI-tutor backend: transcript extraction, RAG, and LLM generation.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Request / Response models ──────────────────────────────────────────────────

class YouTubeRequest(BaseModel):
    url: str

class KeyPointsRequest(BaseModel):
    text: str

class ChaptersRequest(BaseModel):
    text: str

class FlashcardsRequest(BaseModel):
    text: str

class RAGIngestRequest(BaseModel):
    text: str
    collection_name: str = "rag_collection"
    segments: Optional[list[dict]] = None

class RAGQueryRequest(BaseModel):
    query: str
    collection_name: str = "rag_collection"
    top_k: int = 5

# ── In-memory state ────────────────────────────────────────────────────────────
rag_systems: dict[str, "RAGSystem"] = {}
processing_jobs: dict[str, "ProcessingJob"] = {}


# ╔══════════════════════════════════════════════════════════════════════════════╗
# ║  In-Memory RAG System                                                       ║
# ╚══════════════════════════════════════════════════════════════════════════════╝

class RAGSystem:
    """
    Zero-dependency in-memory vector store.

    Uses Ollama embeddings + numpy cosine similarity — no external DB required.
    All data lives in process memory; nothing is written to disk.
    """

    def __init__(self, collection_name: str = "rag_collection") -> None:
        self.collection_name = collection_name
        self.chat_history: list[str] = []
        self.chunks: list[str] = []
        self.chunk_starts: list[float] = []
        self.vectors: Optional[np.ndarray] = None  # shape (N, embedding_dim)

    # ── Embedding ──────────────────────────────────────────────────────────────

    def _embed(self, text: str) -> list[float]:
        response = ollama.embeddings(model=EMBED_MODEL, prompt=text)
        return response["embedding"]

    # ── Chunking ───────────────────────────────────────────────────────────────

    @staticmethod
    def _sliding_chunks(text: str, size: int = 1000, overlap: int = 200) -> list[str]:
        chunks, start = [], 0
        while start < len(text):
            chunks.append(text[start : start + size])
            start += size - overlap
        return chunks

    # ── Ingest ─────────────────────────────────────────────────────────────────

    def ingest(self, text: str, segments: Optional[list[dict]] = None) -> None:
        if segments:
            new_chunks, chunk_starts = self._segment_chunks(segments)
        else:
            new_chunks = self._sliding_chunks(text)
            chunk_starts = [0.0] * len(new_chunks)

        raw = np.array([self._embed(c) for c in new_chunks], dtype=np.float32)
        norms = np.linalg.norm(raw, axis=1, keepdims=True)
        norms[norms == 0] = 1
        normed = raw / norms

        if self.vectors is None:
            self.vectors = normed
            self.chunks = new_chunks
            self.chunk_starts = chunk_starts
        else:
            self.vectors = np.vstack([self.vectors, normed])
            self.chunks.extend(new_chunks)
            self.chunk_starts.extend(chunk_starts)

        log.info("[RAG:%s] ingested %d chunks (%d total)", self.collection_name, len(new_chunks), len(self.chunks))

    @staticmethod
    def _segment_chunks(segments: list[dict], target_size: int = 800) -> tuple[list[str], list[float]]:
        chunks, starts = [], []
        buf, buf_start, buf_len = [], None, 0
        for seg in segments:
            if buf_start is None:
                buf_start = seg.get("start", 0.0)
            buf.append(seg.get("text", ""))
            buf_len += len(seg.get("text", ""))
            if buf_len >= target_size:
                chunks.append(" ".join(buf))
                starts.append(buf_start)
                buf, buf_start, buf_len = [], None, 0
        if buf:
            chunks.append(" ".join(buf))
            starts.append(buf_start or 0.0)
        return chunks, starts

    # ── Retrieval ──────────────────────────────────────────────────────────────

    def retrieve(self, query: str, top_k: int = 5) -> tuple[str, list[dict]]:
        if self.vectors is None or not self.chunks:
            return "", []
        q = np.array(self._embed(query), dtype=np.float32)
        norm = np.linalg.norm(q)
        if norm > 0:
            q = q / norm
        scores = self.vectors @ q
        top_idx = np.argsort(scores)[::-1][:top_k]

        context_str = ""
        sources = []
        for rank, idx in enumerate(top_idx):
            text = self.chunks[idx]
            context_str += f"[Source {rank + 1}]: {text}\n\n"
            sources.append(
                {
                    "id": rank + 1,
                    "start_time": self.chunk_starts[idx] if idx < len(self.chunk_starts) else 0.0,
                    "text": text,
                }
            )
        return context_str, sources

    # ── Streaming response ─────────────────────────────────────────────────────

    def stream_response(self, query: str, context: str, sources: list[dict]):
        """Yields JSON-lines: first sources, then text tokens."""
        history_block = "\n".join(self.chat_history[-10:])

        system_prompt = (
            f"You are Zeta AI, an intelligent and enthusiastic AI tutor.\n"
            f"You help students learn from YouTube video transcripts.\n\n"
            f"Retrieved context (numbered sources):\n"
            f"---------------------\n{context}\n---------------------\n\n"
            f"Guidelines:\n"
            f"1. Answer clearly and precisely using the context above.\n"
            f"2. Use Perplexity-style structured formatting:\n"
            f"   - **Direct Answer** paragraph first.\n"
            f"   - **Core Details** with sub-sections and bullet points.\n"
            f"   - Inline citations like [1], [2] when referencing sources.\n"
            f"3. Use markdown: **bold**, headings, bullets for visual clarity.\n"
            f"4. If the video does not cover the topic, say so before adding external knowledge."
        )

        messages = [{"role": "system", "content": system_prompt}]
        if history_block:
            messages.append({"role": "system", "content": f"Recent conversation:\n{history_block}"})
        messages.append({"role": "user", "content": query})

        yield json.dumps({"type": "sources", "sources": sources}) + "\n"

        full_text = ""
        for chunk in ollama.chat(model=LLM_MODEL, messages=messages, stream=True):
            token = chunk["message"]["content"]
            full_text += token
            yield json.dumps({"type": "text", "content": token}) + "\n"

        self.chat_history.append(f"Human: {query}")
        self.chat_history.append(f"AI: {full_text}")


# ╔══════════════════════════════════════════════════════════════════════════════╗
# ║  YouTube Caption Extraction                                                  ║
# ╚══════════════════════════════════════════════════════════════════════════════╝

def _parse_vtt_timestamp(ts: str) -> float:
    cleaned = ts.strip().replace(",", ".")
    parts = cleaned.split(":")
    if len(parts) == 3:
        h, m, s = parts
    elif len(parts) == 2:
        h, m, s = "0", *parts
    else:
        raise ValueError(f"Invalid VTT timestamp: {ts}")
    return int(h) * 3600 + int(m) * 60 + float(s)


def _parse_vtt(vtt: str) -> list[dict[str, Any]]:
    data: list[dict[str, Any]] = []
    lines = vtt.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if "-->" not in line:
            i += 1
            continue
        start_raw, end_raw = [p.strip() for p in line.split("-->", 1)]
        start = _parse_vtt_timestamp(start_raw)
        end = _parse_vtt_timestamp(end_raw.split(" ")[0])
        i += 1
        text_parts: list[str] = []
        while i < len(lines):
            cur = lines[i].strip()
            if not cur:
                break
            if "-->" in cur:
                i -= 1
                break
            text_parts.append(cur)
            i += 1
        text = " ".join(text_parts).strip()
        if text:
            data.append({"start": start, "end": end, "text": text})
        i += 1
    return data


def _parse_json3(raw: str) -> list[dict[str, Any]]:
    payload = json.loads(raw)
    data: list[dict[str, Any]] = []
    for event in payload.get("events", []):
        segs = event.get("segs") or []
        text = "".join(s.get("utf8", "") for s in segs).strip()
        if not text:
            continue
        start_ms = event.get("tStartMs")
        if start_ms is None:
            continue
        start = float(start_ms) / 1000.0
        end = start + float(event.get("dDurationMs", 0)) / 1000.0
        data.append({"start": start, "end": end, "text": text})
    return data


def _pick_caption_track(info: dict[str, Any]) -> Optional[dict[str, Any]]:
    lang_pref = ["en", "en-US", "en-GB"]
    ext_pref = ["json3", "vtt", "srv3", "ttml"]
    candidates: list[tuple[str, dict]] = []
    for source in (info.get("subtitles", {}), info.get("automatic_captions", {})):
        for lang, tracks in source.items():
            for track in tracks or []:
                candidates.append((lang, track))
    if not candidates:
        return None

    def _key(item: tuple[str, dict]) -> tuple[int, int]:
        lang, track = item
        return (
            lang_pref.index(lang) if lang in lang_pref else len(lang_pref),
            ext_pref.index(track.get("ext", "")) if track.get("ext") in ext_pref else len(ext_pref),
        )

    return sorted(candidates, key=_key)[0][1]


def extract_youtube_captions(url: str) -> tuple[str, list[dict[str, Any]], dict[str, Any]]:
    """
    Three-tier caption download strategy to bypass YouTube bot detection:
      1. yt-dlp with browser session cookies  →  ydl.urlopen (inherits session)
      2. yt-dlp without cookies               →  ydl.urlopen
      3. requests.get with browser-mimicking headers  (ultimate fallback)
    """
    try:
        import yt_dlp
    except ImportError:
        subprocess.check_call(["pip", "install", "yt-dlp"])
        import yt_dlp

    info: Optional[dict] = None
    track: Optional[dict] = None
    raw_captions: Optional[str] = None
    last_err: Optional[Exception] = None

    # ── Tier 1: browser cookies ────────────────────────────────────────────────
    for browser in BROWSER_LIST:
        try:
            opts = {
                "quiet": True,
                "no_warnings": True,
                "skip_download": True,
                "cookiesfrombrowser": (browser,),
                "ignore_no_formats_error": True,
            }
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=False)
                if info:
                    log.info("yt-dlp: bot bypass via %s cookies", browser)
                    track = _pick_caption_track(info)
                    if track and track.get("url"):
                        try:
                            raw_captions = ydl.urlopen(track["url"]).read().decode("utf-8")
                            log.info("Captions fetched via ydl.urlopen (%s)", browser)
                        except Exception as ce:
                            log.warning("ydl.urlopen failed (%s): %s", browser, ce)
                    break
        except Exception as e:
            last_err = e

    # ── Tier 2: cookie-less ydl session ───────────────────────────────────────
    if not info or not raw_captions:
        try:
            opts = {"quiet": True, "no_warnings": True, "skip_download": True, "ignore_no_formats_error": True}
            with yt_dlp.YoutubeDL(opts) as ydl:
                if not info:
                    info = ydl.extract_info(url, download=False)
                if info and not raw_captions:
                    track = _pick_caption_track(info)
                    if track and track.get("url"):
                        try:
                            raw_captions = ydl.urlopen(track["url"]).read().decode("utf-8")
                            log.info("Captions fetched via cookie-less ydl.urlopen")
                        except Exception as ce:
                            log.warning("Cookie-less ydl.urlopen failed: %s", ce)
        except Exception as e:
            last_err = e

    if not info:
        raise ValueError(
            "YouTube bot detection blocked the request. "
            "Open YouTube in Chrome/Firefox/Brave first to authenticate, then retry. "
            f"Details: {last_err}"
        )

    video_info = {
        "title": info.get("title", "Unknown"),
        "duration": info.get("duration", 0),
        "channel": info.get("uploader", "Unknown"),
        "upload_date": info.get("upload_date", "Unknown"),
        "chapters": info.get("chapters") or [],
    }

    if not track or not track.get("url"):
        raise ValueError("No captions available for this video.")

    # ── Tier 3: requests with browser headers ──────────────────────────────────
    if not raw_captions:
        log.warning("Falling back to requests.get with browser headers")
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/120.0.0.0 Safari/537.36"
            ),
            "Accept": "*/*",
            "Accept-Language": "en-US,en;q=0.9",
            "Origin": "https://www.youtube.com",
            "Referer": "https://www.youtube.com/",
        }
        r = requests.get(track["url"], headers=headers, timeout=60)
        r.raise_for_status()
        raw_captions = r.text
        log.info("Captions fetched via requests.get with browser headers")

    ext = track.get("ext", "")
    transcript_data = _parse_json3(raw_captions) if ext == "json3" else _parse_vtt(raw_captions)

    if not transcript_data:
        raise ValueError("Captions are empty or could not be parsed.")

    transcription_text = " ".join(item["text"] for item in transcript_data).strip()
    return transcription_text, transcript_data, video_info


# ╔══════════════════════════════════════════════════════════════════════════════╗
# ║  Background Processing Job                                                   ║
# ╚══════════════════════════════════════════════════════════════════════════════╝

class ProcessingJob:
    def __init__(self, job_id: str, url: str) -> None:
        self.job_id = job_id
        self.url = url
        self.status = "queued"
        self.progress = 0
        self.result: Optional[dict] = None
        self.error: Optional[str] = None


def _ollama_generate(prompt: str) -> str:
    """Blocking Ollama /api/generate call, returns the full concatenated response."""
    full = ""
    with requests.post(
        f"{OLLAMA_HOST}/api/generate",
        headers={"Content-Type": "application/json"},
        json={"model": LLM_MODEL, "prompt": prompt},
        stream=True,
        timeout=120,
    ) as resp:
        for line in resp.iter_lines(decode_unicode=True):
            if line:
                full += json.loads(line).get("response", "")
    return full


def _strip_md_fence(text: str) -> str:
    text = text.strip()
    if text.startswith("```json"):
        text = text[7:]
    if text.startswith("```"):
        text = text[3:]
    if text.endswith("```"):
        text = text[:-3]
    return text.strip()


def _run_processing_job(job_id: str) -> None:
    job = processing_jobs[job_id]
    try:
        job.status = "fetching_captions"
        job.progress = 10
        transcription_text, transcript_data, video_info = extract_youtube_captions(job.url)
        job.progress = 60

        job.status = "extracting_points"
        key_points: list[str] = []
        try:
            raw = _ollama_generate(
                f"Extract the top 10 key points from the following educational content.\n"
                f"Return ONLY a JSON array of concise strings.\n\n"
                f"Content: {transcription_text[:3000]}"
            )
            key_points = json.loads(raw)
        except Exception:
            key_points = ["Caption extraction completed. Key-point extraction pending."]

        job.progress = 100
        job.status = "completed"
        job.result = {
            "video_info": video_info,
            "transcription": transcription_text,
            "transcript_data": transcript_data,
            "key_points": key_points,
            "source": "youtube_captions",
        }
    except Exception as exc:
        job.status = "failed"
        job.error = str(exc)
        log.exception("Job %s failed", job_id)


# ╔══════════════════════════════════════════════════════════════════════════════╗
# ║  API Endpoints                                                               ║
# ╚══════════════════════════════════════════════════════════════════════════════╝

@app.get("/health", tags=["system"])
async def health():
    """Liveness probe — also checks Ollama reachability."""
    ollama_ok = False
    try:
        r = requests.get(f"{OLLAMA_HOST}/api/tags", timeout=3)
        ollama_ok = r.status_code == 200
    except Exception:
        pass
    return {"status": "ok", "ollama_reachable": ollama_ok, "ollama_host": OLLAMA_HOST}


@app.get("/", tags=["system"])
async def root():
    return {
        "service": "Zeta AI API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }


# ── YouTube ────────────────────────────────────────────────────────────────────

@app.post("/youtube/transcript", tags=["youtube"])
async def youtube_transcript(request: YouTubeRequest):
    """Synchronously fetch timestamped captions and video metadata."""
    if "youtube.com" not in request.url and "youtu.be" not in request.url:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL.")
    try:
        text, segments, info = extract_youtube_captions(request.url)
        return {"video_info": info, "transcription": text, "transcript_data": segments, "source": "youtube_captions"}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        log.exception("Transcript extraction failed")
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/youtube/process", tags=["youtube"])
async def youtube_process(request: YouTubeRequest, background_tasks: BackgroundTasks):
    """Queue a full processing job (caption + key-points). Poll /youtube/status/{job_id}."""
    if "youtube.com" not in request.url and "youtu.be" not in request.url:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL.")
    job_id = str(uuid.uuid4())
    processing_jobs[job_id] = ProcessingJob(job_id, request.url)
    background_tasks.add_task(_run_processing_job, job_id)
    return {"job_id": job_id, "status": "queued"}


@app.get("/youtube/status/{job_id}", tags=["youtube"])
async def youtube_status(job_id: str):
    if job_id not in processing_jobs:
        raise HTTPException(status_code=404, detail="Job not found.")
    job = processing_jobs[job_id]
    resp: dict[str, Any] = {"job_id": job_id, "status": job.status, "progress": job.progress}
    if job.status == "completed":
        resp["result"] = job.result
    elif job.status == "failed":
        resp["error"] = job.error
    return resp


# ── LLM inference ──────────────────────────────────────────────────────────────

@app.post("/extract-key-points", tags=["inference"])
async def extract_key_points(request: KeyPointsRequest):
    """Return top-10 key points from text as a JSON array."""
    try:
        raw = _ollama_generate(
            f"Extract the top 10 key points from the following educational content.\n"
            f"Return ONLY a JSON array of concise strings.\n\n"
            f"Content: {request.text}"
        )
        try:
            points = json.loads(raw)
            if isinstance(points, list):
                return {"key_points": points}
        except Exception:
            pass
        lines = [p.strip() for p in raw.split("\n") if p.strip() and len(p.strip()) > 5]
        return {"key_points": lines[:10]}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/extract-chapters", tags=["inference"])
async def extract_chapters(request: ChaptersRequest):
    """Segment transcript into 5-8 semantic chapters with timestamps."""
    prompt = (
        "You are an expert educational content editor.\n"
        "Divide the following transcript into 5-8 logical chapters.\n"
        'Each chapter MUST have: "start_time" (float seconds), "title" (topic — NO numeric prefix like "Chapter 1"), "description" (brief summary).\n'
        'Return ONLY a raw JSON list. No markdown fences, no extra text.\n\n'
        f"Transcript:\n{request.text[:4500]}"
    )
    try:
        raw = _strip_md_fence(_ollama_generate(prompt))
        chapters = json.loads(raw)
        if isinstance(chapters, list):
            return {"chapters": chapters}
    except Exception:
        log.warning("Chapter JSON parse failed; returning fallback chapters")

    # Sensible fallback
    return {
        "chapters": [
            {"start_time": 0.0, "title": "Introduction", "description": "Overview and introductory themes."},
            {"start_time": 180.0, "title": "Core Concepts", "description": "Fundamental theory and building blocks."},
            {"start_time": 420.0, "title": "Examples & Applications", "description": "Worked examples and practical cases."},
            {"start_time": 720.0, "title": "Advanced Topics", "description": "Deep-dive and complex configurations."},
            {"start_time": 900.0, "title": "Summary", "description": "Key takeaways and wrap-up."},
        ]
    }


@app.post("/extract-flashcards", tags=["inference"])
async def extract_flashcards(request: FlashcardsRequest):
    """Generate a Q&A flashcard study deck from transcript."""
    prompt = (
        "You are an expert academic tutor.\n"
        "Analyse the following transcript and create 5-8 educational flashcards.\n"
        'Each card MUST have: "front" (concept name or question) and "back" (detailed explanation or answer).\n'
        'Return ONLY a raw JSON list. No markdown fences, no extra text.\n\n'
        f"Transcript:\n{request.text[:4500]}"
    )
    try:
        raw = _strip_md_fence(_ollama_generate(prompt))
        cards = json.loads(raw)
        if isinstance(cards, list):
            for idx, card in enumerate(cards):
                card["id"] = idx + 1
            return {"flashcards": cards}
    except Exception:
        log.warning("Flashcard JSON parse failed; returning fallback cards")

    return {
        "flashcards": [
            {"id": 1, "front": "Core Objective", "back": "The primary focus and key lessons of this session."},
            {"id": 2, "front": "Key Terminology", "back": "Crucial jargon, acronyms, and formulas explained."},
            {"id": 3, "front": "Key Demonstration", "back": "Worked examples and case walkthroughs."},
            {"id": 4, "front": "Theoretical Foundations", "back": "The conceptual backing and scientific rules described."},
            {"id": 5, "front": "Summary Takeaway", "back": "Consolidated conclusions of the video session."},
        ]
    }


# ── RAG ────────────────────────────────────────────────────────────────────────

@app.post("/rag/ingest", tags=["rag"])
async def rag_ingest(request: RAGIngestRequest):
    """Embed transcript segments into the named in-memory vector collection."""
    try:
        if request.collection_name not in rag_systems:
            rag_systems[request.collection_name] = RAGSystem(request.collection_name)
        rag_systems[request.collection_name].ingest(request.text, request.segments)
        return {"status": "ingested", "collection": request.collection_name}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/rag/query", tags=["rag"])
async def rag_query(request: RAGQueryRequest):
    """
    Retrieve top-k relevant segments and stream an LLM-generated answer.
    Response is newline-delimited JSON:
      {"type": "sources", "sources": [...]}
      {"type": "text",    "content": "..."}  (one per token)
    """
    if request.collection_name not in rag_systems:
        raise HTTPException(status_code=404, detail="Collection not found. Ingest data first.")
    try:
        rag = rag_systems[request.collection_name]
        context, sources = rag.retrieve(request.query, request.top_k)
        return StreamingResponse(
            rag.stream_response(request.query, context, sources),
            media_type="text/event-stream",
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
