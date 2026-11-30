# Homework Defense: Project Plan

Homework Defense lets a student defend a submitted assignment by voice in about 3 minutes, so a teacher can see who understands their own work without accusing anyone. This tab is the PRD; the next five tabs cover design, architecture, database, security and testing.

## Problem and users

Teachers in India cannot tell whether take-home work is the student's own. AI detectors guess from writing style, wrongly flag honest students and miss careful cheaters, and a viva for every student does not fit a class of 60 or more. It hurts on nearly every take-home assignment, every week.

| User | What they do | Languages |
| --- | --- | --- |
| Student (school or college) | Submits an assignment, then defends it by voice | English, Hindi, Hinglish, Indian accents |
| Teacher (programming, math, written work) | Reads a report and talks only to the students who need it | English |

## Scope

| Feature | Priority | Note |
| --- | --- | --- |
| Paste assignment | Must | Demo program for presentations: `backend/prompt_tests/submissions/honest_1_wordfreq.py` (the in-app demo button was removed) |
| Gemini generates 4 questions specific to the submission | Must | Each quotes a line, variable or sentence |
| Voice defense: spoken question, 30-second timer, dictation or mic | Must | Works with Wispr Flow typing into the box |
| Per-answer scoring with evidence | Must | consistent, partial, cant\_explain |
| Teacher report with overall status | Must | Never says "cheated" |
| Seed data: one honest and one weak session | Must | Makes the comparison view instant |
| Session list for side-by-side comparison | Should |  |
| Retry on Gemini failure | Should | Never lose the student's answer |
| PDF or DOCX upload | Out | Paste only |
| Login, multiple classes, charts | Out | One-day build |

## User flow

1. The student opens the teacher's assignment link, pastes their assignment, enters a name and taps Start defense.
2. The backend sends the submission to Gemini, which returns 4 questions: why-this-choice, counterfactual, modify-on-the-spot, plus one more.
3. The Defense screen shows one question at a time, reads it aloud, then starts a 30-second countdown.
4. The student answers by voice, through a dictation tool such as Wispr Flow or the mic button. The app records time-to-first-word and total answer time.
5. Each answer is scored by Gemini: a verdict, evidence from the answer, evidence from the submission and a follow-up question for the teacher.
6. After question 4, the teacher report opens with an overall status and one card per question.
7. The teacher opens the session list to compare an honest report with a weak one.

## Success metrics

| Metric | Target | How measured |
| --- | --- | --- |
| Full flow, paste to report | Under 3 minutes | Timed demo run, twice |
| Questions that cite specific content | All questions on 6 test submissions | Prompt tests (see Testing tab) |
| Flagged students confirmed by the teacher | 70% or more | Pilot: 2-3 teachers, about 100 students |
| Students rated consistent who did not understand | Under 10% | Same pilot |
| Verdict gap, Hindi or Hinglish vs English | No meaningful gap | Same pilot |
| Teacher time to review a class | Under 10 minutes | Same pilot |

## Build workflow

Two people, one day. Order matters more than hours: prompts are tested before any UI exists, because generic questions sink the whole idea.

| Phase | Person A: backend and prompts | Person B: frontend | Done when |
| --- | --- | --- | --- |
| 1. Setup and prompts | FastAPI skeleton, Supabase Postgres models, question prompt tested on 6 submissions | Vite + React + TypeScript + Tailwind skeleton, routing, SubmitPage | Questions are specific; app runs locally |
| 2. Core loop | `POST /sessions`, answers endpoint, scoring prompt | DefensePage: speech, timer, AnswerBox, mic fallback | One question answered end to end |
| 3. Report | Report and list endpoints, status rule, seed data | ReportPage, VerdictBadge, session list | Two seeded reports compare side by side |
| 4. Hardening | Validation, retries, rate limit, injection tests | Loading and error states, mobile polish | Testing tab checklist passes |
| 5. Rehearsal | Demo run, fix what breaks | Demo run, fix what breaks | Two runs under 3 minutes |

## Risks

| Risk | Fallback |
| --- | --- |
| Questions come out generic | Stricter prompt: each question must quote a line or variable; regenerate once if it does not |
| A student reads an AI answer off a second screen | Short timer, counterfactual and modify-on-the-spot questions, report worded as "recommended for follow-up" |
| Hinglish transcription errors | Editable answer box, one retry inside the timer, scoring judges meaning only |
| Dictation gives text, not audio | Measure time-to-first-word and total time only; make no emotion or stress claims |
| Gemini is slow or fails | Retry once, then show a retry button and keep the answer |
| Nervous students look unsure | The report never says "cheated"; the teacher decides |
