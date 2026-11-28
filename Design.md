# Design

Three screens, one calm blue-and-white look, and a defense screen that handles every voice failure without losing the student's answer.

## Principles and visual tokens

Calm, high-contrast and mobile-first: large tap targets, one task per screen, and colour only where it carries meaning (verdicts).

| Token | Tailwind value | Use |
| --- | --- | --- |
| Primary | `blue-700` | Main buttons, active timer ring |
| Background | `white`, panels `slate-50` | Page and cards |
| Text | `slate-900`, secondary `slate-600` | Body and hints |
| Consistent | `green-600` | Verdict badge |
| Partial | `amber-500` | Verdict badge |
| Can't explain | `red-600` | Verdict badge |
| Buttons | Minimum 48 px tall, `rounded-xl` | All actions |
| Type | System sans-serif, 18 px body, 28 px question text | Defense screen reads from a distance |

## Screens

| Screen | Purpose | Contents |
| --- | --- | --- |
| Submit | Get the work in | Student/Teacher switch, name field, large text area, "Load demo assignment" button, Start defense button |
| Defense | Capture a spoken answer | Question number (1 of 4), question text, circular countdown, answer box, mic button, Next button |
| Report | Show the teacher where to talk | Student name, overall status, one card per question, disclaimer, link to past sessions |

The report card for each question shows the question, the student's answer, a verdict badge, the two evidence snippets, response timing and the suggested follow-up question. The disclaimer is always visible: "This report suggests where to talk to the student. It is not proof of misconduct."

## Defense screen states

| State | Student sees | What happens |
| --- | --- | --- |
| Generating | Spinner: "Reading your assignment..." | Questions are requested from the backend |
| Question ready | Question text, timer at 30 s, not yet running | Question is read aloud with text-to-speech |
| Listening | Pulsing "Listening..." label, ring counting down, live text in the answer box | Dictation or mic fills the box; first-word time is recorded |
| Short or empty transcript | "I didn't catch that, please say it again" | One retry allowed inside the timer |
| Mic blocked or unsupported | Message explaining why, typing enabled | Student types or uses a dictation tool |
| Time's up | "Time's up" spoken and shown | Answer is sent; empty answer is saved as no answer |
| Scoring or error | Small spinner, or an error with a Retry button | Next question can already be shown; the answer is never lost |

## Voice, language and accessibility

- Speech recognition and dictation accept English, Hindi and Hinglish (locales `en-IN` and `hi-IN`).
- The answer box stays editable so the student can fix a misheard word before Next.
- Every spoken question is also shown as text; every timer is also shown as a number.
- All controls work with keyboard and screen reader labels; colour is never the only signal, since each verdict badge also carries a word.
- Layout is single-column on phones, with the Next and mic buttons reachable by thumb.
