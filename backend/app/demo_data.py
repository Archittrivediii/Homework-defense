"""Sample sessions a teacher can load into their dashboard ("Load demo data"): one student who
explains their work by voice, one who can't. Same demo assignment as the "Load demo assignment" button."""

from sqlalchemy.orm import Session

from .demo import DEMO_ASSIGNMENT
from .models import Answer, Assignment, DefenseSession, Question
from .status import overall_status

QUESTIONS = [
    ("why_this_choice", "Why did you use a dictionary called counts with counts.get(w, 0) instead of a list to store the words?"),
    ("counterfactual", "What would change in your output if you removed the line that skips words where len(w) < 3?"),
    ("modify", "How would you change top_words so that it returns the 5 least common words instead?"),
    ("other", "What does the clean function do to a word like \"Hello,\" and why do you need it?"),
]

HONEST = [
    ("I used a dictionary because I need to look up each word fast and add one to it. counts.get(w, 0) gives zero the first time so I don't get a KeyError.",
     900, 14000, "consistent", "counts.get(w, 0) gives zero the first time so I don't get a KeyError",
     "counts[w] = counts.get(w, 0) + 1", "What would happen if you wrote counts[w] += 1 without the get?"),
    ("Phir chhote words jaise the, a, is bhi count honge, actually 'the' sabse top pe aayega because it's in every line.",
     1400, 12000, "consistent", "chhote words jaise the, a, is bhi count honge",
     "if w == \"\" or len(w) < 3:", "Is skipping short words a good way to remove common words? What else could you do?"),
    ("I would change reverse=True to reverse=False in the sorted so it goes smallest first, and then ranked[:n] gives the least ones.",
     1100, 15000, "consistent", "change reverse=True to reverse=False",
     "sorted(counts.items(), key=lambda kv: kv[1], reverse=True)", "What happens to words that are tied on the same count?"),
    ("It makes it lowercase and removes the comma, so hello and Hello are same word. Strip only removes from the ends I think.",
     1700, 16000, "partial", "removes the comma, so hello and Hello are same word",
     "return word.strip(string.punctuation).lower()", "What would clean do with a word like \"don't\" or \"e-mail\"?"),
]

WEAK = [
    ("A dictionary is a data structure that stores key value pairs and is efficient.",
     6200, 29000, "cant_explain", "A dictionary is a data structure that stores key value pairs",
     "counts[w] = counts.get(w, 0) + 1", "Can you show what counts looks like after reading the line \"the cat saw the dog\"?"),
    ("It would make the program less accurate I think, it would not work properly.",
     8400, 30000, "cant_explain", "it would not work properly",
     "if w == \"\" or len(w) < 3:", "Which words would you expect at the top of the output without that line?"),
    ("I would sort it differently, maybe use a different function.",
     7100, 27000, "partial", "I would sort it differently",
     "sorted(counts.items(), key=lambda kv: kv[1], reverse=True)", "Which exact argument in the sorted call would you change?"),
    ("", None, 30000, "cant_explain", "", "", "The student gave no answer. Ask this question again in person."),
]


# How each answer was given: (input_source, transcriber, detected_language)
HONEST_VOICE = [("spoken", "wispr", "en"), ("spoken", "wispr", "hi"), ("spoken", "wispr", "en"), ("spoken_edited", "wispr", "en")]
WEAK_VOICE = [("typed", None, None), ("spoken", "wispr", "en"), ("spoken", "wispr", "en"), (None, None, None)]


# English translations shown to the teacher for non-English sample answers.
TRANSLATIONS = {
    HONEST[1][0]: (
        "Then small words like the, a, is would also be counted; actually 'the' would come out on top because it's in every line.",
        "small words like the, a, is would also be counted",
    ),
}


def add_demo_sessions(db: Session, assignment: Assignment) -> list[DefenseSession]:
    made = []
    for name, answers, voice in (
        ("Aarav Sharma (sample)", HONEST, HONEST_VOICE),
        ("Riya Verma (sample)", WEAK, WEAK_VOICE),
    ):
        s = DefenseSession(student_name=name, submission_text=DEMO_ASSIGNMENT, assignment=assignment)
        for i, ((qtype, qtext), a, (src, engine, lang)) in enumerate(zip(QUESTIONS, answers, voice), start=1):
            text, fw, total, verdict, ev_a, ev_s, fu = a
            q = Question(position=i, type=qtype, text=qtext)
            text_en, ev_en = TRANSLATIONS.get(text, (text, ev_a))
            q.answer = Answer(
                answer_text=text, first_word_ms=fw, total_ms=total, verdict=verdict,
                evidence_answer=ev_a, evidence_submission=ev_s, follow_up=fu,
                input_source=src, transcriber=engine, detected_language=lang,
                answer_language=lang or ("en" if text else None),
                answer_text_en=text_en if text else None, evidence_answer_en=ev_en if text else None,
            )
            s.questions.append(q)
        s.overall_status = overall_status([a[3] for a in answers])
        db.add(s)
        made.append(s)
    return made
