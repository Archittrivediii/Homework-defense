"""The real google-genai wrapper: falls back to GEMINI_FALLBACK_MODEL on 429/503 only."""

import asyncio
from dataclasses import replace

import pytest
from google.genai import errors

from app.schemas import GeminiScore
from app.services import gemini as g


class FakeModels:
    def __init__(self, behaviour):
        self.behaviour = behaviour  # model name -> Exception or str
        self.calls: list[str] = []

    async def generate_content(self, model, contents, config):
        self.calls.append(model)
        b = self.behaviour[model]
        if isinstance(b, Exception):
            raise b

        class R:
            text = b

        return R()


@pytest.fixture
def fake(monkeypatch):
    holder = {}

    class FakeClient:
        def __init__(self, **_):
            self.aio = type("Aio", (), {"models": holder["models"]})()

    monkeypatch.setattr("google.genai.Client", FakeClient)
    monkeypatch.setattr(
        g,
        "settings",
        replace(g.settings, gemini_api_key="k", gemini_model="main", gemini_fallback_model="backup"),
    )

    def make(behaviour):
        holder["models"] = FakeModels(behaviour)
        return g.google_genai_llm(), holder["models"]

    return make


OK = '{"verdict":"partial","evidence_from_answer":"","evidence_from_submission":"","follow_up_question":""}'


def run(llm):
    return asyncio.run(llm("sys", "prompt", GeminiScore, 0.1))


@pytest.mark.parametrize("code", [429, 503])
def test_falls_back_on_quota_or_overload(fake, code):
    err = (errors.ClientError if code < 500 else errors.ServerError)(code, {"error": {"code": code}})
    llm, models = fake({"main": err, "backup": OK})
    assert run(llm) == OK
    assert models.calls == ["main", "backup"]


def test_other_errors_do_not_fall_back(fake):
    llm, models = fake({"main": errors.ClientError(400, {"error": {"code": 400}}), "backup": OK})
    with pytest.raises(errors.ClientError):
        run(llm)
    assert models.calls == ["main"]


def test_main_model_used_when_healthy(fake):
    llm, models = fake({"main": OK, "backup": OK})
    assert run(llm) == OK
    assert models.calls == ["main"]
