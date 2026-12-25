# AutoMind Studio setup

## Repositories

- `automind-gb` hosts the Studio dashboard only. GitHub Pages publishes `dashboard.html` as the root page.
- `automind-apps` is the default build repository. It contains `agent_runner.py`, requirements, prompts, generated app files, and the target workflows.

Enable GitHub Pages in `automind-gb` with **GitHub Actions** as the source. Dashboard URL:
`https://automind786.github.io/automind-gb/` (also available at `/dashboard.html`).

## GitHub token

In the dashboard Settings, use a GitHub token that can access both repositories. For `automind-apps`, the token needs repository contents read/write and Actions workflow dispatch permissions. Fine-grained token permissions should include **Contents: Read and write** and **Actions: Read and write**.

## AI provider setup

Add AI provider keys as repository secrets in `automind-apps` → Settings → Secrets and variables → Actions:

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `DEEPSEEK_API_KEY`
- `OPENROUTER_API_KEY`
- `GROQ_API_KEY`
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

For Cloudflare Workers AI, both Cloudflare secrets are required. Optional variable: `CLOUDFLARE_MODEL`. In Repo agent only mode, requests run in GitHub Actions, not the browser, so Cloudflare CORS is bypassed.

Dashboard API keys remain encrypted in the browser vault and are separate from GitHub repository secrets.

## Build flow

1. Select `Web only` or `APK only` in the dashboard; prompt wording can automatically select the target.
2. The dashboard writes the prompt/config to `automind-apps` and dispatches `agent_build.yml` with the exact `target` input.
3. The agent enforces a target-specific file allowlist.
4. After a successful agent commit, the workflow dispatches only `pages.yml` for Web or only `build_apk.yml` for APK.

The APK workflow expects a native Android Gradle project and runs `gradle assembleDebug`. It does not create a Capacitor wrapper around web files.

## Checks

The `automind-apps` CI workflow runs Python self-tests and JavaScript syntax checks. The `automind-gb` CI workflow checks the dashboard's inline JavaScript.
