# ── Stage 1: dependencies ──────────────────────────────────────────────────────
FROM python:3.12-slim AS builder

WORKDIR /app

# System dependencies needed at build time
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt


# ── Stage 2: runtime ───────────────────────────────────────────────────────────
FROM python:3.12-slim

# Labels
LABEL org.opencontainers.image.title="Zeta AI Backend" \
      org.opencontainers.image.description="FastAPI backend — YouTube transcript extraction, in-memory RAG, Ollama LLM" \
      org.opencontainers.image.version="1.0.0"

WORKDIR /app

# Runtime system dependencies
# - curl          : health-check probe
# - libsecret-1-0 : yt-dlp browser cookie decryption on Linux
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libsecret-1-0 \
    && rm -rf /var/lib/apt/lists/*

# Copy installed packages from builder
COPY --from=builder /usr/local/lib/python3.12 /usr/local/lib/python3.12
COPY --from=builder /usr/local/bin /usr/local/bin

# Non-root user for security
RUN groupadd --gid 1001 app && useradd --uid 1001 --gid 1001 --no-create-home app

COPY --chown=app:app app.py .

USER app

EXPOSE 9000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:9000/health || exit 1

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "9000"]
