# Stage 2.10 — Docker Deployment Guide

## 1. Overview

The AI Business Command Center uses a hardened, multi-stage `Dockerfile` based on `node:22-alpine` that compiles both the React 19 + Vite 6 frontend (`dist/`) and the Node.js + Express production server (`dist/server.cjs`).

Key container properties:
- **Multi-stage build**: Separates build-time TypeScript/Vite/esbuild tooling (`builder` stage) from the minimal runtime image (`runner` stage).
- **Non-root execution**: Runs as `appuser` (`appgroup`) inside `/app`.
- **Zero baked secrets**: `.dockerignore` excludes `.env`, `.env.*`, `.git`, `node_modules`, and legacy Python/Streamlit files.
- **Single port exposure**: Exposes only port `3000`.
- **Built-in healthcheck**: Polls `GET http://127.0.0.1:3000/api/health` without consuming Gemini API quota.

---

## 2. Quickstart: Docker Build & Run

### Step 1: Prepare your `.env` file
Copy `.env.example` to `.env` and supply your `GEMINI_API_KEY` (or leave `REQUIRE_GEMINI_API_KEY_IN_PROD="false"` to test in deterministic fallback mode):

```bash
cp .env.example .env
```

### Step 2: Build the production Docker image
```bash
docker build -t ai-business-command-center .
```

### Step 3: Run the production container
```bash
docker run --env-file .env -p 3000:3000 ai-business-command-center
```

### Step 4: Verify Health & Readiness
```bash
curl -i http://localhost:3000/api/health
curl -i http://localhost:3000/api/ready
```

---

## 3. Running with Docker Compose

`docker-compose.yml` configures the service along with a named volume (`command_center_data`) mounted at `/app/.data` for persistent workspace snapshots:

```bash
docker compose up --build
```

To run in detached mode and inspect container health:
```bash
docker compose up --build -d
docker compose ps
docker compose logs -f ai-business-command-center
```

To stop cleanly (triggering `SIGTERM` graceful shutdown):
```bash
docker compose down
```

---

## 4. Environment Variables Reference

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` (in Docker) | Runtime mode (`development`, `production`, `test`) |
| `PORT` | `3000` | HTTP listen port |
| `HOST` | `0.0.0.0` | Bind address |
| `GEMINI_API_KEY` | *(unset)* | Server-side Gemini API key (never exposed to browser) |
| `REQUIRE_GEMINI_API_KEY_IN_PROD` | `false` | When `true`, startup fails if `GEMINI_API_KEY` is missing |
| `GEMINI_PRIMARY_MODEL` | `gemini-2.5-flash` | Primary Gemini model |
| `GEMINI_FALLBACK_MODELS` | `gemini-2.5-flash,gemini-flash-latest,gemini-3.8-flash` | Ordered model cascade |
| `API_REQUEST_TIMEOUT_MS` | `30000` | Per-request HTTP timeout in milliseconds |
| `SHUTDOWN_TIMEOUT_MS` | `10000` | Max drain window during `SIGTERM`/`SIGINT` shutdown |
| `JSON_BODY_LIMIT` | `2mb` | Maximum JSON request payload size |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated list of allowed browser origins |
| `STRICT_CORS_IN_PRODUCTION` | `true` | Rejects unlisted `Origin` headers with `403 CORS_ORIGIN_FORBIDDEN` |
| `PERSISTENCE_DIR` | `/app/.data` | Directory for workspace-isolated server persistence |

---

## 5. Cloud Platform Deployment Path (Cloud Run / ECS / Railway / Fly.io)

Because the container is stateless by default (with optional `/app/.data` volume) and listens on `0.0.0.0:$PORT`:
1. Push the built `ai-business-command-center` image to your container registry (Artifact Registry, ECR, or GHCR).
2. Configure `GEMINI_API_KEY` in the platform's Secret Manager.
3. Configure `APP_URL` and `CORS_ALLOWED_ORIGINS` to match your public HTTPS domain.
4. Set the liveness probe to `GET /api/health` and the readiness probe to `GET /api/ready`.
