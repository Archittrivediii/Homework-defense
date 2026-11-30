# Architecture

A React + TypeScript + Tailwind frontend talks to a Python FastAPI backend, which is the only part that calls the Gemini API and the Supabase Postgres database.

## At a glance

&#91;embedded content: system architecture · 3 tiers\]

The browser sends JSON to FastAPI. FastAPI validates it, calls Gemini and reads or writes Supabase Postgres, so the Gemini key, the database password and the data never reach the client. The frontend does not use the Supabase client or anon key.

## Frontend

Vite, React, TypeScript and Tailwind CSS. State lives in React hooks (a `useDefense` hook holds the current question, timer and answer); there is no global store.

| Component | Responsibility |
| --- | --- |
| `SubmitPage` | Name, assignment text, demo loader, starts a session |
| `DefensePage` | Shows one question, runs the timer, collects and sends the answer |
| `ReportPage` | Overall status and one card per question |
| `SessionList` | Past sessions for side-by-side comparison |
| `Timer` | 30-second countdown ring |
| `AnswerBox` | Editable textarea plus mic button |
| `VerdictBadge` | Coloured badge with a text label |
| `api.ts` | Typed calls to the backend with retry |

Voice handling: the browser `speechSynthesis` reads each question. The student answers by holding a mic button (or tapping to start and stop). The browser records 16 kHz mono 16-bit WAV, the format the Wispr Flow API takes, and posts it to the backend. The backend sends it to the Wispr Flow REST API with the Wispr key kept server-side, and with the submission's identifiers and names (`counts.get`, `top_words`, `Kabir`) as Wispr's `dictionary_context`, so code terms are transcribed correctly. The transcript is appended to an editable answer box. Without `WISPR_API_KEY`, Gemini transcribes as a stand-in and the UI and report say so. Wispr is warmed up (its `warmup_dash` endpoint) while Gemini writes the questions.

Languages: students may answer in any language (the picker lists 13 Indian languages plus auto-detect). The transcript stays in the student's language and script. The scoring call also returns the answer's language, a faithful English translation, and the evidence quote in both the original (checked against the real answer) and English. The teacher's report shows English first, with the original one click away.

Spoken vs typed: the backend keeps the text of every recording it transcribed for a question. When the answer arrives, it compares the answer with those transcripts and labels it `spoken`, `spoken_edited` or `typed`; the client cannot claim this. A ChatGPT answer pasted into the box is labelled typed, which is what makes voice the anti-cheating mechanism.

Timing: `first_word_ms` is when the student pressed the mic (a real start time), or for typed answers when text first appeared; total time is the gap to Next.

## Backend API

Python FastAPI with Pydantic models. Layout: `main.py`, `routers/`, `services/gemini.py`, `models.py`, `schemas.py`, `prompts.py`.

| Method and path | Request | Response |
| --- | --- | --- |
| `POST /sessions` | `student_name`, `submission_text` | `session_id`, 4 questions (`id`, `position`, `type`, `text`) |
| `POST /sessions/{id}/questions/{qid}/transcribe?lang=auto\|en\|hi` | Raw WAV body (16 kHz mono 16-bit, at most 45 s) | `text`, `engine` (`wispr` or `gemini`), `detected_language`, `audio_ms`, `transcribe_ms` |
| `GET /config` | none | `transcriber`: which engine is active (no secrets) |
| `POST /sessions/{id}/answers` | `question_id`, `answer_text`, `first_word_ms`, `total_ms` | `verdict`, `evidence_from_answer`, `evidence_from_submission`, `follow_up_question` |
| `GET /sessions/{id}/report` | none | Session, `overall_status`, all answers |
| `GET /sessions` | none | Name, date and `overall_status` per session |
| `DELETE /sessions/{id}` | none | 204, removes the session and its rows |

## Gemini integration

The backend calls Gemini through the `google-genai` SDK. A defense makes 5 calls: one to generate the questions and one to score each of the 4 answers.

- Output is requested as JSON that matches a Pydantic schema, then validated again on arrival.
- The model name comes from the `GEMINI_MODEL` environment variable, so it can change without a code edit. Current choice: `gemini-3.5-flash-lite` (about 1.5 s per call, and it passed every prompt test). If it returns 429 (quota) or 503 (overloaded), the call is retried once on `GEMINI_FALLBACK_MODEL` (`gemini-3.1-flash-lite`), which has its own quota.
- Scoring uses a low temperature for steady verdicts; question generation uses a moderate one.
- Prompts live in `prompts.py`. The question prompt requires each question to quote a line, variable or sentence from the submission; a cheap check regenerates once if a question shares no words with the submission.
- The scoring prompt forbids penalizing grammar, accent or Hindi-English mixing, and forbids the words "cheated" and "plagiarized".

## Failure handling

| Failure | Response |
| --- | --- |
| Gemini call times out (20 s) | Retry once, then return an error; the frontend shows a Retry button |
| Gemini returns malformed JSON | Retry once with a stricter instruction, then return an error |
| Rate limit exceeded | Return 429; the frontend asks the student to wait |
| Backend unreachable | Banner in the app; the answer stays in local state until it can be sent |
| Empty or no answer | Saved as no answer and scored `cant_explain` without calling Gemini |
