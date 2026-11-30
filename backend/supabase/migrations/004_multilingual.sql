-- Students may answer in any language; the scoring call also detects the language and
-- translates the answer to English for the teacher. The original is kept as answered.
alter table public.answers
  add column answer_language text check (answer_language ~ '^[a-z]{2,3}$'),
  add column answer_text_en text check (char_length(answer_text_en) <= 4000),
  add column evidence_answer_en text;
