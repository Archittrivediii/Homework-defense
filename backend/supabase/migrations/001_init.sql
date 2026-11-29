-- Homework Defense schema (Database tab). Applied to Supabase project "homework-defense".
-- Only the FastAPI backend touches these tables, connecting as the postgres role.
-- RLS is on with no policies, and anon/authenticated have no grants, so the public
-- Supabase Data API (anon key) cannot read or write student data.

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  student_name text not null check (char_length(student_name) between 1 and 80),
  submission_text text not null check (char_length(submission_text) <= 8000),
  overall_status text check (overall_status in ('needs_conversation', 'recommend_follow_up', 'looks_consistent')),
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  position integer not null check (position between 1 and 4),
  type text not null check (type in ('why_this_choice', 'counterfactual', 'modify', 'other')),
  text text not null,
  unique (session_id, position)
);
create index questions_session_id_idx on public.questions(session_id);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.questions(id) on delete cascade,
  answer_text text not null default '' check (char_length(answer_text) <= 1500),
  first_word_ms integer,
  total_ms integer,
  verdict text check (verdict in ('consistent', 'partial', 'cant_explain')),
  evidence_answer text,
  evidence_submission text,
  follow_up text,
  needs_review boolean not null default false,
  created_at timestamptz not null default now()
);
-- answers.question_id is already indexed by its unique constraint.

create index sessions_created_at_idx on public.sessions(created_at desc);

alter table public.sessions enable row level security;
alter table public.questions enable row level security;
alter table public.answers enable row level security;

revoke all on public.sessions, public.questions, public.answers from anon, authenticated;
