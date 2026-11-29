# Homework Defense

A student submits an assignment, then defends it out loud: 4 questions generated from their own submission, 30 seconds each. The teacher gets a report saying who to follow up with. Spec: `PRD.md`, `Design.md`, `Architecture.md`, `Database.md`, `Security.md`, `Testing.md`.

## Backend (FastAPI + Supabase Postgres + Gemini)

```bash
cd backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
cp .env.example .env        # set GEMINI_API_KEY, GEMINI_MODEL and DATABASE_URL (Supabase)
.venv/bin/python seed.py    # two demo sessions (safe to re-run)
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
