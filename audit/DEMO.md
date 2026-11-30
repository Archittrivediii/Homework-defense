# Demo script (3 minutes)

Goal: show that a student who wrote the work can explain it out loud, a student who didn't can't, and that voice through Wispr Flow is what makes that hard to fake.

## Setup (10 minutes before)

- [ ] **Live site:** open https://homework-defense.onrender.com and https://homework-defense-api.onrender.com/health a few minutes early, to wake the free backend (first request can take 30-60 s). Or run locally with the steps below.

- [ ] `backend/.env` has `GEMINI_API_KEY`, `GEMINI_MODEL`, `DATABASE_URL` and, once you have it, `WISPR_API_KEY`
- [ ] Backend: `cd backend && .venv/bin/uvicorn app.main:app --port 8000`
- [ ] Frontend: `cd frontend && npm run dev`, then open http://localhost:5173 in **Chrome**
- [ ] `curl localhost:8000/config` says `"transcriber": "wispr"` (it says `gemini` without the Wispr key; the app labels that honestly)
- [ ] Allow the microphone once (press Start defense on a throwaway run), then delete that session
- [ ] Sign in as your teacher account; the dashboard has the sample class (press **Load sample class** once) and a fresh assignment whose link you'll use live
- [ ] Browser zoom about 125% so the room can read it; close other tabs; notifications off
- [ ] Have the demo program (`backend/prompt_tests/submissions/honest_1_wordfreq.py`) open to copy, and `backend/prompt_tests/submissions/ai_1_palindrome.py` for the AI run

## Script

| Time | On screen | Say |
| --- | --- | --- |
| 0:00-0:20 | Submit page | "Teachers can't tell if homework is the student's own. AI detectors guess from writing style and wrongly flag honest kids. We ask the student to explain their own work, out loud, in about 3 minutes." |
| 0:20-0:35 | Open your assignment's student link, type a name, paste the demo program (`backend/prompt_tests/submissions/honest_1_wordfreq.py`), then **Start defense** | "Gemini reads this specific submission and writes 4 questions about it." |
| 0:35-1:45 | Defense screen. Answer 2-3 questions by holding the mic button | "Each question quotes the student's own code. 30 seconds, spoken. Wispr Flow turns my voice into text; even Hinglish works." Answer one in Hinglish. Point at "Transcribed by Wispr Flow in 0.4 s". |
| 1:45-2:00 | On the last question, paste a polished answer instead of speaking, then Finish | "What if I paste an answer from ChatGPT?" |
| 2:00-2:30 | Report opens | "The teacher sees each answer with evidence, and the voice line: 3 spoken, 1 typed or pasted. Pasting is visible, because the server only trusts text it transcribed from live audio itself. And it never says 'cheated'; it says who to talk to." |
| 2:30-2:55 | Dashboard, open the sample class, tick Aarav and Riya, **Compare side by side** | "Same assignment. Aarav explained every answer by voice. Riya couldn't, and typed one. The teacher talks to Riya, not to all 60 students." |
| 2:55-3:00 | | "Homework Defense: viva-style checks for a whole class, in 3 minutes, by voice." |

## If something breaks

| Problem | Do this |
| --- | --- |
| Wispr Flow fails or is slow | Press Retry (the recording is kept). If it keeps failing, remove `WISPR_API_KEY` and restart the backend: Gemini takes over and the app labels it as a stand-in |
| Gemini quota (429) or overload (503) | The backend switches to the fallback model on its own. If both fail, show the seeded comparison (Aarav and Riya); it needs no AI calls |
| Mic blocked | Click the mic icon in Chrome's address bar, allow it, reload |
| No internet | Show the seeded comparison and walk through one report |
| Question generation is slow | Keep talking about the problem; it usually takes 2-4 seconds |

## Rehearsal log

| Run | Date | Total time | What broke |
| --- | --- | --- | --- |
| Automated, desktop (fake mic) | 2026-11-29 | about 60 s for the defense | Voice label wrapped; fixed |
| Automated, phone width | 2026-11-29 | about 60 s for the defense | Code quote overflowed in Compare; fixed |
| Automated, live Render site | 2026-11-30 | about 66 s for the defense | Nothing |
| Human run 1 | | | |
| Human run 2 | | | |
