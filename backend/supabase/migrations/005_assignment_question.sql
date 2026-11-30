-- The teacher's question / instructions for an assignment, shown to students and used
-- as context when generating defense questions.
alter table public.assignments
  add column question text not null default '' check (char_length(question) <= 4000);
