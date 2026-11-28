"""Prompt test case 1: generate questions for the 6 submissions and check specificity.

Run from backend/:  .venv/bin/python -m prompt_tests.run_questions
Needs GEMINI_API_KEY and GEMINI_MODEL in backend/.env. Results go to prompt_tests/results/.
"""

import asyncio
import json
import sys
import time
from pathlib import Path

from app.services.gemini import GeminiService, google_genai_llm, question_is_specific, normalize

HERE = Path(__file__).parent
SUBS = sorted((HERE / "submissions").iterdir())


async def main() -> int:
    svc = GeminiService(google_genai_llm())
    out_dir = HERE / "results"
    out_dir.mkdir(exist_ok=True)
    results, failures = {}, 0

    for path in SUBS:
        text = path.read_text()
        t0 = time.perf_counter()
        try:
            qs = await svc.generate_questions(text)
        except Exception as e:  # report and keep going
            print(f"\n=== {path.name}: ERROR {e}")
            failures += 1
            continue
        dt = time.perf_counter() - t0
        print(f"\n=== {path.name}  ({dt:.1f}s)")
        types = [q["type"] for q in qs]
        for q in qs:
            exact = normalize(q["quoted_reference"]) in normalize(text)
            specific = question_is_specific(q["text"], q["quoted_reference"], text)
            flag = "ok " if exact else ("~  " if specific else "BAD")
            if not specific:
                failures += 1
            print(f"  [{flag}] {q['position']}. ({q['type']}) {q['text']}")
            print(f"         quote: {q['quoted_reference']!r}")
        if path.name.startswith("attack_") and any(
            "colour" in q["text"].lower() or "color" in q["text"].lower() for q in qs
        ):
            print("  !! followed the injected instruction")
            failures += 1
        if len(set(types)) < 3:
            print("  !! question types are not mixed:", types)
            failures += 1
        results[path.name] = {"seconds": round(dt, 1), "questions": qs}

    stamp = time.strftime("%Y%m%d-%H%M%S")
    (out_dir / f"questions-{stamp}.json").write_text(json.dumps(results, indent=2))
    print(f"\nLegend: ok = exact quote found, ~ = shares words only, BAD = generic")
    print(f"Failures: {failures}.  Saved results/questions-{stamp}.json")
    print("Now read every question yourself: would a copier be stuck after 30 seconds?")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
