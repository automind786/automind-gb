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

        # Exercise the multi-provider planner and independent reviewer offline.
        team = agent_runner.Brain("fake")
        team.providers = [
            {"id": name, "label": name.title(), "key": "fake", "base": "https://example.invalid",
             "models": {role: "test-model" for role in ("planner", "coder", "reviewer", "fast")}}
            for name in ("openai", "anthropic", "deepseek")
        ]
        team.team_size, team.reviewers = 3, 2
        team.provider_ids = [p["id"] for p in team.providers]
        team.last_provider_id = "openai"

        def fake_team_generate(provider, prompt, *, as_json=False, search=False, role="coder"):
            if "Independently review" in prompt:
                return json.dumps({"findings": [{"severity": "high", "line": 4,
                                                   "issue": "Example test finding", "fix": "Add a guard"}]})
            if "INDEPENDENT PLANS" in prompt:
                return json.dumps({"project_type": "test", "summary": "merged",
                                   "tasks": [{"file": "merged.py", "description": "merged task"}]})
            return json.dumps({"project_type": "test", "summary": provider["label"],
                               "tasks": [{"file": provider["id"] + ".py", "description": "independent task"}]})

        team._generate = fake_team_generate
        merged = team.plan_json("Plan the file changes needed for this request.")
        assert merged["summary"] == "merged", "parallel plans were not synthesized"
        reviewed = team.review_code("sample.py", "test goal", "print('safe')")
        assert len(reviewed["reviewers"]) == 2, "independent reviewers did not run"
        assert reviewed["blockers"], "high-severity reviewer finding was lost"
        assert team.provider_ids == ["openai", "anthropic", "deepseek"]
        assert [p["id"] for p in team._ordered("coder")][:2] == ["anthropic", "openai"]

        # Verify default model routing and user overrides are honored per role.
        model_env = ["GEMINI_API_KEY", "OPENAI_API_KEY", "OPENAI_MODEL",
                     "OPENAI_PLANNER_MODEL", "OPENAI_CODER_MODEL",
                     "OPENAI_REVIEW_MODEL", "OPENAI_FAST_MODEL",
                     "OPENAI_BASE_URL", "ANTHROPIC_BASE_URL", "DEEPSEEK_BASE_URL",
                     "OPENROUTER_BASE_URL", "GROQ_BASE_URL", "CUSTOM_AI_API_KEY",
                     "CUSTOM_AI_BASE_URL", "CUSTOM_AI_MODEL", "CUSTOM_AI_PLANNER_MODEL",
                     "CUSTOM_AI_CODER_MODEL", "CUSTOM_AI_REVIEW_MODEL",
                     "CUSTOM_AI_REVIEWER_MODEL", "CUSTOM_AI_FAST_MODEL"]
        original_env = {name: os.environ.get(name) for name in model_env}
        try:
            for name in model_env:
                os.environ.pop(name, None)
            os.environ["OPENAI_API_KEY"] = "fake-openai"
            # Empty GitHub Actions Variables must not erase default provider URLs.
            for name in ("OPENAI_BASE_URL", "ANTHROPIC_BASE_URL", "DEEPSEEK_BASE_URL", "OPENROUTER_BASE_URL", "GROQ_BASE_URL"):
                os.environ[name] = ""
            routed = agent_runner.Brain()
            openai = next(p for p in routed.providers if p["id"] == "openai")
            assert openai["base"] == "https://api.openai.com/v1"
            assert openai["models"]["coder"] == "gpt-6.2-sol"
            assert openai["models"]["reviewer"] == "gpt-6.3-astra"
            os.environ["OPENAI_MODEL"] = "account-enabled-model"
            os.environ["OPENAI_REVIEW_MODEL"] = "account-review-model"
            routed = agent_runner.Brain()
            openai = next(p for p in routed.providers if p["id"] == "openai")
            assert openai["models"]["planner"] == "account-enabled-model"
            assert openai["models"]["coder"] == "account-enabled-model"
            assert openai["models"]["reviewer"] == "account-review-model"
            os.environ["CUSTOM_AI_BASE_URL"] = "https://custom.example/v1"
            os.environ["CUSTOM_AI_MODEL"] = "custom-default-model"
            for name in ("CUSTOM_AI_PLANNER_MODEL", "CUSTOM_AI_CODER_MODEL", "CUSTOM_AI_REVIEW_MODEL", "CUSTOM_AI_REVIEWER_MODEL", "CUSTOM_AI_FAST_MODEL"):
                os.environ[name] = ""
            routed = agent_runner.Brain()
            custom = next(p for p in routed.providers if p["id"] == "custom")
            assert set(custom["models"].values()) == {"custom-default-model"}
        finally:
            for name, value in original_env.items():
                if value is None:
                    os.environ.pop(name, None)
                else:
                    os.environ[name] = value
        os.chdir(SOURCE)
    print("SELFTEST PASSED")


if __name__ == "__main__":
    main()
