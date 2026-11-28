-- Voice capture: each recording made in the app is transcribed server-side (Wispr Flow API,
-- or Gemini as a stand-in) and its text kept here. Audio itself is never stored.
-- Answers record where their text came from, so the teacher can see spoken vs typed.

create table public.transcripts (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  engine text not null check (engine in ('wispr', 'gemini')),
  text text not null default '',
  detected_language text,
  audio_ms integer,
  created_at timestamptz not null default now()
);
create index transcripts_question_id_idx on public.transcripts(question_id);

alter table public.answers
  add column input_source text check (input_source in ('spoken', 'spoken_edited', 'typed')),
  add column transcriber text check (transcriber in ('wispr', 'gemini')),
  add column detected_language text;

alter table public.transcripts enable row level security;
revoke all on public.transcripts from anon, authenticated;
