#!/usr/bin/env python3
"""Offline test of agent_runner.py with a fake Gemini. No API key or internet."""
import json
import os
import sys
import tempfile
import types as pytypes
from pathlib import Path

SOURCE = Path(__file__).resolve().parent


def fake_generate(model, contents, config):
    if "Plan the file changes" in contents:
        text = json.dumps({"tasks": [{"file": "app.py", "description": "print hi"},
                                     {"file": "../escape.py", "description": "bad"}]})
    elif '{"lessons"' in contents:
        text = json.dumps({"lessons": ["Close every bracket."]})
    elif "Fix the error below" in contents:
        text = "<<<FILE>>>\nprint('hi')\n<<<END>>>"
    else:
        text = "<<<FILE>>>\nprint(\n<<<END>>>"
    return pytypes.SimpleNamespace(text=text, candidates=[])


class FakeClient:
    def __init__(self, api_key):
        self.models = pytypes.SimpleNamespace(generate_content=fake_generate)


class APIError(Exception):
    code = 0


def main() -> None:
    google, genai = pytypes.ModuleType("google"), pytypes.ModuleType("google.genai")
    genai.Client = FakeClient
    genai.errors = pytypes.SimpleNamespace(APIError=APIError)
    genai.types = pytypes.SimpleNamespace(GenerateContentConfig=lambda **k: k)
    google.genai = genai
    sys.modules.update({"google": google, "google.genai": genai})
    for name in ("GITHUB_OUTPUT", "GITHUB_STEP_SUMMARY", "BUILD_COMMAND", "ENABLE_SEARCH"):
        os.environ.pop(name, None)
    os.environ["GEMINI_API_KEY"] = "fake"
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp, "repo")
        work.mkdir()
        (work / "master_prompt.txt").write_text("Make a hello script", encoding="utf-8")
        os.chdir(work)
        sys.path.insert(0, str(SOURCE))
        import agent_runner

        assert agent_runner.main() == 0, "agent exited with an error"
        state = json.loads((work / "tasks.json").read_text(encoding="utf-8"))
        assert state["last_run"]["status"] == "success", state["last_run"]
        assert (work / "app.py").read_text() == "print('hi')\n", "healing failed"
        assert not Path(tmp, "escape.py").exists(), "path escape was allowed"
        assert "Close every bracket." in (work / "lessons.json").read_text(), "no lesson"
        for bad in ("agent_runner.py", ".github/x.yml", "lessons.json", "../x"):
            try:
                agent_runner.safe_path(bad)
            except ValueError:
                continue
            raise AssertionError(f"protected path accepted: {bad}")
        os.chdir(SOURCE)
    print("SELFTEST PASSED")


if __name__ == "__main__":
    main()
