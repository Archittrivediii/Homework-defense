"""
Palindrome Checker Module

This module provides a robust utility for determining whether a given
string is a palindrome, ignoring case, whitespace, and punctuation.
"""

from typing import Final

_ALLOWED: Final[str] = "abcdefghijklmnopqrstuvwxyz0123456789"


def normalize_text(text: str) -> str:
    """Return a lowercase version of ``text`` containing only alphanumerics."""
    return "".join(ch for ch in text.lower() if ch in _ALLOWED)


def is_palindrome(text: str) -> bool:
    """
    Determine whether ``text`` is a palindrome.

    Uses a two-pointer approach for O(n) time and O(1) extra space
    beyond normalization.
    """
    cleaned = normalize_text(text)
    left, right = 0, len(cleaned) - 1
    while left < right:
        if cleaned[left] != cleaned[right]:
            return False
        left += 1
        right -= 1
    return True


if __name__ == "__main__":
    samples = ["A man, a plan, a canal: Panama", "Hello, World!", "Was it a car or a cat I saw?"]
    for s in samples:
        print(f"{s!r}: {is_palindrome(s)}")
