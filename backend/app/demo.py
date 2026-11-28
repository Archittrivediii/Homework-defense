"""The demo assignment. Keep in sync with frontend/src/demo.ts."""

DEMO_ASSIGNMENT = '''# Assignment 3: count the 5 most common words in a text file
import string

def clean(word):
    return word.strip(string.punctuation).lower()

def top_words(path, n=5):
    counts = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            for raw in line.split():
                w = clean(raw)
                if w == "" or len(w) < 3:
                    continue
                counts[w] = counts.get(w, 0) + 1
    ranked = sorted(counts.items(), key=lambda kv: kv[1], reverse=True)
    return ranked[:n]

if __name__ == "__main__":
    for word, c in top_words("story.txt"):
        print(word, c)
'''
