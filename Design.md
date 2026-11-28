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
| Defense | Capture a spoken answer | Question number (1 of 4), question text, circular countdown, large Hold-to-speak button with live level meter and "transcribed by Wispr Flow" label, language choice (Auto/Hinglish, English, Hindi), editable answer box, Next button |
| Report | Show the teacher where to talk | Student name, overall status, one card per question, disclaimer, link to past sessions |

The report card for each question shows the question, the student's answer, a verdict badge, the two evidence snippets, response timing and the suggested follow-up question. The disclaimer is always visible: "This report suggests where to talk to the student. It is not proof of misconduct."

## Defense screen states

| State | Student sees | What happens |
| --- | --- | --- |
| Generating | Spinner: "Reading your assignment..." | Questions are requested from the backend |
| Question ready | Question text, timer at 30 s, not yet running | Question is read aloud with text-to-speech |
| Your turn | "Hold the mic button and answer out loud", ring counting down | Pressing the mic starts the timer if it was not running and records the start time |
| Recording | Red pulsing button, moving level meter, "let go when done" (or "Tap to stop") | Audio is captured in the browser only |
| Transcribing | Spinner: "Transcribing with Wispr Flow..." | WAV goes to the backend, then Wispr; text is appended to the box with "Transcribed by Wispr Flow in 0.4 s · Hindi" |
| Transcription failed | Message with a Retry button | The recording is kept in memory and re-sent on Retry |
| Short or empty transcript | "I didn't catch that, please say it again" | One retry allowed inside the timer |
| Mic blocked or unsupported | Message explaining how to allow the mic, typing enabled | Typed answers are labelled typed in the report |
| Time's up | "Time's up" spoken and shown | Answer is sent; empty answer is saved as no answer |
| Scoring or error | Small spinner, or an error with a Retry button | Next question can already be shown; the answer is never lost |

## Voice, language and accessibility

- Voice answers can be English, Hindi or Hinglish: Auto lets Wispr detect the language; English or Hindi forces it.
- The answer box stays editable so the student can fix a misheard word before Next.
- Every spoken question is also shown as text; every timer is also shown as a number.
- All controls work with keyboard and screen reader labels; colour is never the only signal, since each verdict badge also carries a word.
- Layout is single-column on phones, with the Next and mic buttons reachable by thumb.
