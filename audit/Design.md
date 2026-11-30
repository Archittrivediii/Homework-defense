# Design

Three screens, one calm blue-and-white look, and a defense screen that handles every voice failure without losing the student's answer.

## Principles and visual tokens

Calm, high-contrast and mobile-first: large tap targets, one task per screen, and colour only where it carries meaning (verdicts).

| Token | Value | Use |
| --- | --- | --- |
| Ink (primary) | `ink-950` #0a1530, hover `ink-800` | Pill buttons, headings, mic button |
| Sky | gradient #bcd6f1 → white, soft CSS clouds | Hero, header band, final call to action |
| Sheet | white, `rounded-[28px]`, on `mist` #eef2f7 | Every page sits on one rounded sheet |
| Card | white, `rounded-2xl`, hairline border, soft shadow | Assignments, report cards, FAQ |
| Eyebrow | small uppercase pill with dashes | Section and page labels |
| Text | `ink-950` headings (medium weight, tight tracking), `ink-600` secondary | All copy |
| Consistent / Partial / Can't explain | `green-600` / `amber-500` / `red-600` | Verdict badges, always with a word |
| Buttons | Pills, minimum 48 px tall | All actions |
| Type | Inter (self-hosted), 16 px body, 28 px question text | Defense screen reads from a distance |

## Screens

| Screen | Purpose | Contents |
| --- | --- | --- |
| Student start (`/a/CODE`) | Get the work in | Teacher's name and assignment title, how-it-works steps, name field, large text area, Start defense button, privacy note |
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

- Voice answers can be in any language or a mix: the picker offers auto-detect and 13 Indian languages. Teachers read every answer in English, with the original available.
- The answer box stays editable so the student can fix a misheard word before Next.
- Every spoken question is also shown as text; every timer is also shown as a number.
- All controls work with keyboard and screen reader labels; colour is never the only signal, since each verdict badge also carries a word.
- Layout is single-column on phones, with the Next and mic buttons reachable by thumb.
