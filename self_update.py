#!/usr/bin/env python3
"""Propose a small improvement to agent_runner.py based on recorded mistakes.

The change is never applied to your main branch automatically: you review it.
"""
import ast
import os
import sys

import agent_runner as agent

TARGET = agent.ROOT / "agent_runner.py"
GUARDED = {"safe_path", "clean_env", "PROTECTED", "SKIP_DIRS", "MAX_RETRIES"}


def guarded_parts(code: str) -> dict:
    """AST fingerprints of the safety code that an update may not touch."""
    parts = {}
    for node in ast.parse(code).body:
        names = [getattr(node, "name", "")]
        if isinstance(node, (ast.Assign, ast.AnnAssign)):
            targets = node.targets if isinstance(node, ast.Assign) else [node.target]
            names = [getattr(t, "id", "") for t in targets]
        for name in names:
            if name in GUARDED:
                parts.setdefault(name, []).append(ast.dump(node))
    return parts


def apply_edits(code: str, edits: list) -> str:
    if not 1 <= len(edits) <= 8:
        raise ValueError("expected 1 to 8 edits")
    for edit in edits:
        old, new = str(edit["old"]), str(edit["new"])
        if not old or code.count(old) != 1:
            raise ValueError(f"'old' text must occur exactly once: {old[:80]!r}")
        code = code.replace(old, new)
    return code


def main() -> int:
    key = os.getenv("GEMINI_API_KEY", "").strip()
    brain = agent.Brain(key)
    if not brain.providers:
        agent.log("ERROR: configure at least one supported AI provider secret")
        return 1
    lessons = agent.load_lessons()
    if not lessons:
        agent.log("No lessons yet, nothing to improve")
        return 0
    source = TARGET.read_text(encoding="utf-8")
    prompt = f"""Below is the source of a build agent and its record of past problems.
Make ONE focused improvement that would prevent a recurring problem in the agent
itself (a better check, prompt or error handling). If the problems are only in the
projects it built, return an empty edits list. Do not change {sorted(GUARDED)},
do not add dependencies, network calls or new subprocess commands.
LESSONS: {lessons}
RECENT LOG: {agent.read('agent_log.md', 6000)}
SOURCE:
{source}
JSON shape: {{"summary": "...", "edits": [{{"old": "exact unique text", "new": "..."}}]}}"""
    error = ""
    for attempt in range(agent.MAX_RETRIES):
        data = brain.ask_json(prompt + error, role="planner")
        if not data.get("edits"):
            agent.log("No agent change needed")
            return 0
        try:
            updated = apply_edits(source, data["edits"])
            compile(updated, "agent_runner.py", "exec")
            if guarded_parts(updated) != guarded_parts(source):
                raise ValueError("safety code was modified")
        except (ValueError, KeyError, TypeError, SyntaxError) as e:
            agent.log(f"Proposal rejected (try {attempt + 1}): {e}")
            error = f"\n\nYour last proposal was rejected: {e}"
            continue
        TARGET.write_text(updated, encoding="utf-8")
        agent.OUT_DIR.mkdir(exist_ok=True)
        (agent.OUT_DIR / "agent_runner.py").write_text(updated, encoding="utf-8")
        agent.log(f"Proposed: {data.get('summary', '')}")
        return 0
    agent.log("No safe proposal this time")
    return 0


if __name__ == "__main__":
    sys.exit(main())
