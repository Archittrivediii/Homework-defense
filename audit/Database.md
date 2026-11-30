# Database

Supabase Postgres (project `homework-defense`, Mumbai) through SQLAlchemy, with three tables: sessions, questions and answers.

## Tables

Postgres on Supabase, reached only by the FastAPI backend. All ids are `uuid` and all timestamps are `timestamptz` (UTC). The backend tests use in-memory SQLite with the same models.

### assignments

Created by a teacher (a Supabase Auth user); students defend through its share code.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `teacher_id` | UUID | Foreign key to `auth.users.id`, delete cascades |
| `teacher_name` | TEXT | Shown to students on the share page |
| `title` | TEXT | 1 to 120 characters |
| `question` | TEXT | The task the teacher set, up to 4,000 characters; may be empty. Shown to students and given to Gemini as context when writing defense questions |
| `code` | TEXT | Unique 6-character share code (no 0, O, 1 or I) |
| `created_at` | TIMESTAMPTZ | Set on insert |

### sessions

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `assignment_id` | UUID | Foreign key to `assignments.id`, delete cascades |
| `student_name` | TEXT | Required, 80 characters at most |
| `submission_text` | TEXT | Required, 8,000 characters at most |
| `overall_status` | TEXT | `needs_conversation`, `recommend_follow_up`, `looks_consistent`; empty until all 4 answers are scored; see Rules |
| `created_at` | TIMESTAMPTZ | Set on insert |

### questions

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `session_id` | UUID | Foreign key to `sessions.id`, delete cascades |
| `position` | INTEGER | 1 to 4 |
| `type` | TEXT | `why_this_choice`, `counterfactual`, `modify`, `other` |
| `text` | TEXT | The question as spoken |

### answers

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `question_id` | UUID | Foreign key to `questions.id`, unique, delete cascades |
| `answer_text` | TEXT | May be empty; 1,500 characters at most |
| `first_word_ms` | INTEGER | Empty when nothing was said |
| `total_ms` | INTEGER | Time from timer start to Next |
| `verdict` | TEXT | `consistent`, `partial` or `cant_explain`; empty while saved but not yet scored |
| `evidence_answer` | TEXT | Short quote from the answer |
| `evidence_submission` | TEXT | Part of the submission it was compared with |
| `follow_up` | TEXT | Question the teacher could ask in person |
| `input_source` | TEXT | `spoken`, `spoken_edited` or `typed`; set by the server by comparing the answer with its own transcripts |
| `transcriber` | TEXT | `wispr` or `gemini`, for spoken answers |
| `detected_language` | TEXT | Language Wispr detected, e.g. `hi` |
| `answer_language` | TEXT | ISO 639-1 code of the language answered in, e.g. `ta` |
| `answer_text_en` | TEXT | English translation shown to the teacher; equals the answer when it was in English |
| `evidence_answer_en` | TEXT | English version of `evidence_answer` |
| `needs_review` | BOOLEAN | True when Gemini's evidence quote was not found in the answer (Security tab) |
| `created_at` | TIMESTAMPTZ | Set on insert |

### transcripts

One row per in-app recording. Audio is not stored.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID | Primary key |
| `question_id` | UUID | Foreign key to `questions.id`, delete cascades |
| `engine` | TEXT | `wispr` or `gemini` |
| `text` | TEXT | Transcript |
| `detected_language` | TEXT | From Wispr |
| `audio_ms` | INTEGER | Recording length |
| `created_at` | TIMESTAMPTZ | Set on insert |

## Rules

Overall status is stored on the session once the fourth answer is scored, and recomputed if any answer changes. The thresholds below are a starting point to tune on the prompt tests.

| Overall status | When |
| --- | --- |
| Needs conversation | 2 or more `cant_explain` answers |
| Recommend follow-up | 1 `cant_explain` answer, or fewer than 3 `consistent` answers |
| Looks consistent | 3 or more `consistent` answers and no `cant_explain` |

Other rules: foreign keys cascade on delete (on SQLite, the tests turn on `PRAGMA foreign_keys`); allowed values are enforced with check constraints; one answer per question; index `questions.session_id` and `answers.question_id`; deleting a session removes its questions and answers.

## Seed data and migrations

A `seed.py` script creates two sessions on the demo assignment (the Python word-frequency program), so the comparison view works before anyone has used the app.

| Session | Answers | Resulting status |
| --- | --- | --- |
| Honest student | 3 `consistent`, 1 `partial` | Looks consistent |
| Weak student | 3 `cant_explain`, 1 `partial` | Needs conversation |

The script is safe to run twice: it skips sessions that already exist. The schema lives in `backend/supabase/migrations/001_init.sql` and is applied to Supabase as a migration. It turns on row level security with no policies and revokes access from the `anon` and `authenticated` roles, so the public Supabase API cannot read student data; the backend connects as `postgres`, which bypasses RLS. A schema change means a new migration file. On SQLite (tests, offline fallback) tables are created at startup with `Base.metadata.create_all`.
