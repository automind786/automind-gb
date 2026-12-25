# AutoMind Studio Agent

AutoMind Studio is a repository-based app builder that plans tasks, writes project files, validates them and attempts targeted repairs. It keeps a compact lessons file from previous failed runs.

## Main workflow

1. Edit `master_prompt.txt` or dispatch **Agent Build** manually.
2. GitHub Actions starts the agent and installs the required AI/browser tools.
3. Available AI providers independently plan the task; a lead provider combines their plans.
4. One selected provider writes each file; independent providers review the output.
5. Python/JSON/XML/JavaScript/HTML checks and project-specific builds validate the result.
6. A successful patch is pushed to the selected branch. An incomplete result is kept on a `agent/wip-*` branch for review.

## Multi-provider setup

See [`AI_PROVIDERS.md`](AI_PROVIDERS.md) for supported providers, exact secret names, model overrides, cost controls and Android signing. At least one API secret is required; two or more enable parallel planning and independent code review.

The agent reads keys only from environment variables. Subprocesses used to test generated code receive a filtered environment without provider keys, GitHub tokens or common secret variables. The code runner is not a complete security sandbox: do not run builds from untrusted pull requests with write credentials or production secrets.

## Important files

- `agent_runner.py` — provider routing, parallel planning/review, single-writer coding, validation and repair.
- `master_prompt.txt` — app/project request.
- `tasks.json` — resumable task plan and statuses.
- `lessons.json` — compact technical lessons from past failures.
- `agent_log.md` — recent execution summaries and provider usage counts.
- `web_check.py` — strict offline browser smoke test; missing Chromium is a failure, not a silent pass.
- `.github/workflows/agent_build.yml` — agent run and patch publishing.
- `.github/workflows/ci.yml` — offline tests, syntax checks and browser tests.
- `.github/workflows/build_apk.yml` — Capacitor APK and optional signed AAB build.

## Local checks

```bash
python -m pip install -r requirements.txt
python selftest.py
python -m compileall -q .
node --check app.js
python web_check.py
```

`python selftest.py` uses a fake Gemini response and local mock providers. It does not spend API credits or contact live providers.
