# Homework Defense

**Live demo:** https://homework-defense.onrender.com (backend on Render's free plan: the first request after 15 idle minutes takes about 30-60 s to wake it up).

A student submits an assignment, then defends it out loud: 4 questions generated from their own submission, 30 seconds each. The teacher gets a report saying who to follow up with. Spec: `PRD.md`, `Design.md`, `Architecture.md`, `Database.md`, `Security.md`, `Testing.md`.

## Run with Docker (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000**. No keys and no `.env` file are needed to start.

- **Works without keys:** the landing page, teacher sign-up and sign-in (email and password), the dashboard, creating assignments and student links, **Load sample class**, and the reports and comparison for the sample class.
- **Needs `GEMINI_API_KEY`:** starting a new defense (question writing), scoring and voice transcription. Without the key the app shows "AI key not set". To turn AI on: `cp .env.example .env`, put your key in `GEMINI_API_KEY`, and run `docker compose up --build` again.
- Data is stored in SQLite on the `api-data` Docker volume. The web container (nginx, port 3000) serves the app and forwards `/api` to the backend container.
- The microphone works on `http://localhost` in Chrome or Edge.

## Backend (FastAPI + Supabase Postgres + Gemini)

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env        # set GEMINI_API_KEY, GEMINI_MODEL and DATABASE_URL (Supabase)
.venv/bin/uvicorn app.main:app --reload --port 8000
```

The database is the Supabase project `homework-defense`; its schema is `backend/supabase/migrations/001_init.sql` (already applied). Without `DATABASE_URL` the backend falls back to a local SQLite file.

Voice: students hold a mic button and speak; the backend transcribes with the Wispr Flow API (`WISPR_API_KEY` in `.env`). Until that key is set, Gemini transcribes as a labelled stand-in. Use Chrome or Edge on `localhost` (the mic needs a secure origin).

Tests (Gemini and Wispr mocked, in-memory SQLite): `DATABASE_URL=sqlite:// .venv/bin/python -m pytest -q`

### Prompt tests (run these first; need a real key)

```bash
.venv/bin/python -m prompt_tests.run_questions   # case 1: 6 submissions, specificity check
.venv/bin/python -m prompt_tests.run_scoring     # cases 2-8: verdicts, Hinglish, injection
```

Submissions live in `backend/prompt_tests/submissions/` (3 honest, 3 AI-style). Results are saved to `prompt_tests/results/` (git-ignored). Prompts are in `backend/app/prompts.py`; status thresholds in `backend/app/status.py`.

## Frontend (Vite + React + TypeScript + Tailwind)

```bash
cd frontend
npm install
npm run dev     # http://localhost:5173, talks to VITE_API_URL (default http://localhost:8000)
npm test
```

Vite is pinned to v6 so it runs on Node 18+ (Vite 7/8 need Node >= 20.19).

## Accounts

Teachers sign in (Supabase Auth, email and password), create assignments and share a link like `/a/K7P2QX`. Students need no account. A new teacher can press **Load sample class** on the dashboard to get two finished demo reports.

## Deployment (Render)

`render.yaml` defines both services (Blueprint, branch `feature/core-defense`, auto-deploys on push):

| Service | URL | Settings on its Environment page |
| --- | --- | --- |
| `homework-defense-api` (FastAPI, Singapore, free) | https://homework-defense-api.onrender.com | `GEMINI_API_KEY`, `DATABASE_URL` (Supabase pooler string), `FRONTEND_ORIGIN`, optional `WISPR_API_KEY` |
| `homework-defense` (static site) | https://homework-defense.onrender.com | `VITE_API_URL` (rebuild after changing) |

The deployed app uses the same Supabase database as local development, and the session list is public: keep real student data out of it.
