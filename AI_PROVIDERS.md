# AutoMind Studio — Multi-Provider AI Team

AutoMind can use multiple AI providers in one build. Configure any one provider for a single-provider fallback, or configure two or more to enable the full team workflow.

## How the team works

There are two cooperating layers:

- **Dashboard API Team:** when Chat mode is set to `API team`, up to three configured browser APIs plan independently in parallel, one different API synthesizes a final specification, then up to two independent reviewers cross-check it in parallel. The Dashboard keeps its existing encrypted local vault. Browser APIs must permit direct browser requests (CORS); otherwise the dashboard records the failure and uses the available fallback.
- **GitHub Actions Repo Agent:** it uses repository Secrets and applies the provider routing below to actual source-code changes.

1. **Parallel planning:** up to three configured providers independently inspect the request, repository file list and selected key files. A lead model merges their proposals into one ordered plan.
2. **Single-writer coding:** one provider is selected for each file according to the task type. Only that provider writes the file; the system does not let two models overwrite the same file concurrently.
3. **Independent review:** up to two different providers inspect the generated file in parallel. They return actionable findings, not competing file rewrites.
4. **Targeted revision:** only critical/high findings are sent back to the coding provider. Then local syntax/build/browser checks decide whether the file is accepted.
5. **Fallback:** a failed, unavailable, rate-limited or inaccessible provider is skipped and the next configured provider is tried. Gemini also has a configurable fallback model.

API calls happen concurrently only for independent planning and review work. File creation and edits remain sequential to avoid race conditions and lost changes.

## GitHub Actions secrets

Open **Repository → Settings → Secrets and variables → Actions → New repository secret**. Add the keys for the providers you actually use:

| Secret name | Provider | Required? |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini | Optional; one provider key is enough |
| `OPENAI_API_KEY` | OpenAI | Optional |
| `ANTHROPIC_API_KEY` | Anthropic Claude | Optional |
| `DEEPSEEK_API_KEY` | DeepSeek | Optional |
| `OPENROUTER_API_KEY` | OpenRouter | Optional |
| `GROQ_API_KEY` | Groq | Optional |
| `CUSTOM_AI_API_KEY` | Custom OpenAI-compatible endpoint | Optional |

For the real team experience, configure at least two providers. Keys are read from GitHub Secrets at run time and are not written to the repository or agent logs. Never put API keys in `master_prompt.txt`, `app_config.json`, or source code. Dashboard vault keys and GitHub Secrets are separate stores; saving an API in the browser vault does not upload it to GitHub.

The browser dashboard's encrypted API vault is local to that browser. It does **not** automatically copy keys into GitHub Actions. Add backend keys separately as repository secrets.

## Optional GitHub Actions variables

Add variables under the **Variables** tab only when you want to override defaults. Do not put secrets in Variables.

| Variable | Default | Purpose |
|---|---|---|
| `AI_TEAM_SIZE` | `3` | Number of parallel planning providers; max 3 |
| `AI_REVIEWERS` | `2` | Number of independent reviewers; max 2 |
| `MAX_API_CALLS` | `120` | Per-run API call ceiling |
| `AI_REQUEST_TIMEOUT` | `150` | Per-request timeout in seconds |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Gemini coding/default model |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.5-flash-lite` | Gemini fallback model |
| `OPENAI_MODEL` | `gpt-6.2-sol` | OpenAI coding/default model |
| `OPENAI_PLANNER_MODEL` | `gpt-6.2-sol` | OpenAI planning model |
| `OPENAI_REVIEW_MODEL` | `gpt-6.3-astra` | OpenAI review model |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-6` | Claude coding/default model |
| `ANTHROPIC_PLANNER_MODEL` | `claude-opus-5-6` | Claude planning model |
| `ANTHROPIC_REVIEW_MODEL` | `claude-opus-5-6` | Claude review model |
| `DEEPSEEK_MODEL` | `deepseek-flash` | DeepSeek coding/default model |
| `DEEPSEEK_REVIEW_MODEL` | `deepseek-v4-pro` | DeepSeek review model |
| `OPENROUTER_MODEL` | `openrouter/auto` | OpenRouter routing model/alias |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Groq coding/default model |
| `CUSTOM_AI_BASE_URL` | empty | Custom OpenAI-compatible API base URL |
| `CUSTOM_AI_MODEL` | empty | Model ID at the custom endpoint |

Role-specific model variables are also supported: `<PROVIDER>_PLANNER_MODEL`, `<PROVIDER>_CODER_MODEL`, `<PROVIDER>_REVIEW_MODEL`, and `<PROVIDER>_FAST_MODEL` (for the custom endpoint, use `CUSTOM_AI_REVIEW_MODEL`; `CUSTOM_AI_REVIEWER_MODEL` is also accepted for compatibility). A provider-wide `<PROVIDER>_MODEL` override is used across roles unless a role-specific override is supplied. For provider base URLs, use `OPENAI_BASE_URL`, `ANTHROPIC_BASE_URL`, `DEEPSEEK_BASE_URL`, `OPENROUTER_BASE_URL`, or `GROQ_BASE_URL`.

Model IDs change over time and availability can depend on the API account, region and billing tier. Defaults are a starting configuration, not a promise that every account has access to every model. Override them with model IDs available to your own provider account.

## Suggested setup

- **Balanced multi-provider setup:** Gemini + Claude + OpenAI. Use the default task routing and let independent models compare plans and code reviews.
- **Lower-cost setup:** Gemini + DeepSeek Flash. Set `AI_REVIEWERS=1` and `AI_TEAM_SIZE=2` to reduce the number of simultaneous calls.
- **Single-provider setup:** configure just one valid provider key. AutoMind will work without parallel consensus/review and will use that provider for all roles.

The agent will not call an unconfigured provider. Failed providers are logged by name and a short error; the API key itself is never logged.

## Android signing

The APK workflow always creates a debug APK. To additionally create a signed Play Store AAB, create a release keystore **once** and keep a secure offline backup:

```bash
keytool -genkeypair -v -keystore automind-release.jks \
  -alias automind-release -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 automind-release.jks
```

Save the Base64 output in these GitHub repository secrets:

- `ANDROID_RELEASE_KEYSTORE_B64`
- `ANDROID_RELEASE_STORE_PASSWORD`
- `ANDROID_RELEASE_KEY_ALIAS`
- `ANDROID_RELEASE_KEY_PASSWORD`

Do not commit the keystore or passwords. A signed AAB is generated only when the release keystore secret is configured; without it, the debug APK build still works. Do not regenerate or replace the signing keystore for app updates.
