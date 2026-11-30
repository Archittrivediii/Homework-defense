# Pitch script (3 minutes)

Two speakers: **A** talks, **B** drives the demo. Times are cumulative. Slide numbers match `pitch-deck.md`.
Speak slowly; this script runs about 2:50 at a calm pace, leaving room for a slow page load.

> Before you go on: open https://homework-defense.onrender.com and https://homework-defense-api.onrender.com/health 5 minutes early (the free server sleeps). Sign in, have your assignment's student link open in a second tab, and the demo program (`backend/prompt_tests/submissions/honest_1_wordfreq.py`) open to copy. Full checklist: `DEMO.md`.

---

## 0:00–0:20 · Hook (slide 1)

**A:** Every week, a teacher with 60 students gets 60 typed assignments, and no way to know which students actually understand their own work.

A chatbot writes a perfect answer in seconds. AI detectors guess from writing style, and they accuse honest kids.

We're **Homework Defense**: if they wrote it, they can explain it.

## 0:20–0:45 · Problem → idea (slides 2–3)

**A:** The brief asked us to take something people in India do by typing and make it work by voice. In classrooms, students prove understanding by typing answers, and that's exactly what's easy to fake.

So we replaced the typed answer with a spoken defense. A student pastes their homework, gets four questions about *their own* submission, and answers each one **out loud** in 30 seconds. Voice isn't just easier here. Voice is the proof.

## 0:45–1:55 · Live demo (slide 5) — B drives, A narrates

**B:** *(student tab)* Here's a student opening the teacher's link. No account, just a name and the homework. This is a short Python word-counter. *(Paste the program, Start defense.)*

**A:** Gemini read this exact code. Look, the question quotes it: *"Why did you use counts.get(w, 0)?"*

**B:** *(holds the mic and answers in English)* "Because a dictionary lets me find each word fast, and get gives zero for a new word, so there's no KeyError."

**A:** That goes to **Wispr Flow**, and back comes text, in about two seconds. The student can fix a word if needed.

**B:** *(next question, answers in Hindi or Tamil)* "Agar woh line hata de toh chhote words bhi count honge…"

**A:** Students can answer in **any Indian language**. Now watch what happens if someone pastes a ChatGPT answer…

**B:** *(pastes a polished answer into question 3, answers question 4 by voice, Finish)*

**A:** *(teacher report)* The teacher sees each answer with evidence and a follow-up question. The Hindi answer is translated to English, with the original one click away. And here: **"3 of 4 answers spoken, 1 typed or pasted."** Our server only trusts text it transcribed from live audio itself, so pasting shows up without anyone being accused.

**B:** *(Dashboard → sample class → tick two students → Compare)*

**A:** Same assignment, two students. One explained everything by voice. One couldn't, and typed an answer. The teacher talks to that one, not to all sixty.

## 1:55–2:25 · Why it's fair and why it works (slides 6–8)

**A:** Three things make this trustworthy.

One, **voice is verified**: the browser records, our server sends the audio to Wispr Flow, and it checks every answer against its own transcripts. Names from the student's code go to Wispr as vocabulary, so code terms come out right.

Two, **it's built for India**: twelve Indian languages plus English, and scoring judges meaning, never accent or grammar.

Three, **it's fair**: the report never says "cheated". It says who to talk to, and the teacher decides. No audio is stored.

## 2:25–2:45 · Proof and impact (slides 9–10)

**A:** It works today. Questions quoted the student's own work 28 times out of 28. Our scoring cases, including Tamil, Bengali, Marathi and prompt-injection attacks, passed 13 of 13. A whole defense takes about three minutes.

For a teacher, that turns sixty essays into six conversations.

## 2:45–3:00 · Close (slide 12)

**A:** Typing made homework easy to fake. Speaking makes understanding easy to see.

Homework Defense. Try it at homework-defense.onrender.com. Thank you!

---

## If something breaks

| Problem | Say this, then do this |
| --- | --- |
| Page is slow to load | "Free hosting is waking up." Keep talking through slide 4 |
| Transcription fails | "Let me retry; the recording is kept." Press **Retry** |
| No internet | "Let me show a finished class." Open the **sample class** and walk through a report |

## Likely judge questions

**Can't a student read an AI answer off a second screen?**
Partly, and we say so. The 30-second timer, questions about *their own* code ("what if you changed this line?"), and the timing in the report make it hard. And the report only suggests a conversation; the teacher's follow-up question is the real check.

**What about nervous students?**
That's why the report never says "cheated". "Needs conversation" means "talk to them", and nervousness is exactly what a short chat clears up.

**Why not just use an AI detector?**
Detectors guess from writing style and flag honest students. We don't guess who wrote it; we check whether the student can explain it.

**How do you use Wispr Flow?**
The student's recording goes from our server to Wispr Flow's API, with the key kept on the server. We send names from the student's work as Wispr vocabulary so code terms are spelled right. *(If the Wispr key isn't active at demo time, say: "Right now a Gemini stand-in transcribes; the Wispr integration is built to Wispr's API spec and switches on with our key.")*

**Is student data safe?**
No audio is stored. Each teacher sees only their own students (enforced on the server and in the database). AI keys never reach the browser.

**What's next?**
A live transcript while the student speaks (Wispr's streaming API), teacher notes and overrides, adaptive follow-up questions, and a pilot with 2–3 schools.
