# ── Stage 1: build ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

LABEL stage="builder"

WORKDIR /app

# Install dependencies first (layer cache-friendly)
COPY package.json package-lock.json ./
RUN npm ci --prefer-offline

# Copy source and build
COPY . .

# VITE_API_URL is injected at build time via docker-compose ARG
ARG VITE_API_URL=http://localhost:9000
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build


# ── Stage 2: runtime (nginx) ───────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runtime

LABEL org.opencontainers.image.title="Zeta AI Frontend" \
      org.opencontainers.image.description="React + Vite SPA served by nginx" \
      org.opencontainers.image.version="1.0.0"

# Remove default nginx site, copy our config and built assets
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/app.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
    CMD wget -qO- http://localhost:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
