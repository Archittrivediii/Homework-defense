-- Teacher accounts (Supabase Auth) own assignments; students defend through an
-- assignment's share code, and only the owning teacher can read the reports.

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  teacher_name text not null default '' check (char_length(teacher_name) <= 120),
  title text not null check (char_length(title) between 1 and 120),
  code text not null unique check (code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);
create index assignments_teacher_id_idx on public.assignments(teacher_id);

alter table public.sessions
  add column assignment_id uuid references public.assignments(id) on delete cascade;
create index sessions_assignment_id_idx on public.sessions(assignment_id);

alter table public.assignments enable row level security;
revoke all on public.assignments from anon, authenticated;
