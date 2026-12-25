# AutoMind Studio setup

## 1. Repository and dashboard

1. Clone `automind786/automind-gb` or your own fork.
2. Keep the original `index.html`, `app.js`, `style.css`, `dashboard.html` and `app_config.json` in the repository.
3. In GitHub **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**.
4. Open the dashboard at `https://automind786.github.io/automind-gb/dashboard.html` (adjust owner/repository if you forked it).

The dashboard's API vault is encrypted locally in that browser using the PIN you set. Its keys are not automatically uploaded to GitHub Actions.

## 2. Configure multiple AI providers

Open **Settings → Secrets and variables → Actions** in the GitHub repository. Add any API keys you own as repository secrets:

- `GEMINI_API_KEY`
- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `DEEPSEEK_API_KEY`
- `OPENROUTER_API_KEY`
- optional: `GROQ_API_KEY` and `CUSTOM_AI_API_KEY`

One key is enough for single-provider operation. For parallel planning and independent code review, configure at least two. The default team uses up to three providers for planning and up to two different providers for review. One selected provider writes each file; reviewers never write over the same file.

For model IDs, provider URLs, optional model overrides, and a lower-cost configuration, follow [`AI_PROVIDERS.md`](AI_PROVIDERS.md).

## 3. Build flow

1. Update `master_prompt.txt` with the app request.
2. Commit and push it to the configured branch, or open **Actions → Agent Build → Run workflow**.
3. Check the `Agent Build` run summary and `agent_log.md` for provider usage, task status and errors.
4. Completed changes are committed to the branch. Incomplete work is saved to an `agent/wip-*` branch.
5. The Pages workflow deploys web files. The APK workflow runs after a successful Agent Build when the app target is not web-only.

## 4. Android APK and Play Store AAB

The APK workflow uses pinned Capacitor `9.2.1`, Node 24 and Java 21. It always produces a debug APK. For a signed Play Store AAB, create one release keystore and configure these repository secrets:

- `ANDROID_RELEASE_KEYSTORE_B64`
- `ANDROID_RELEASE_STORE_PASSWORD`
- `ANDROID_RELEASE_KEY_ALIAS`
- `ANDROID_RELEASE_KEY_PASSWORD`

Create the keystore once and save it securely offline:

```bash
keytool -genkeypair -v -keystore automind-release.jks \
  -alias automind-release -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 automind-release.jks
```

Paste the Base64 output into `ANDROID_RELEASE_KEYSTORE_B64`. Never commit the `.jks` file or passwords. Keep the same keystore for every subsequent Play Store update. If these release secrets are absent, the APK workflow still makes a debug APK and skips the AAB.

An optional `DEBUG_KEYSTORE_B64` secret can preserve the debug APK signing identity across builds. It is not a Play Store release key.

## 5. Tests

Run these commands locally before pushing workflow changes:

```bash
python -m pip install -r requirements.txt
python selftest.py
python -m compileall -q .
node --check app.js
python web_check.py
```

The browser test requires Chromium. It deliberately fails if Chromium is missing rather than reporting a false green result. It does not blindly click buttons that may delete data or launch external actions.

## Security notes

- Never place API keys in source files or prompts.
- Keep GitHub repository secrets separate from dashboard-local keys.
- Use repository-scoped, short-lived GitHub access tokens when setting up the dashboard.
- Protect the `main` branch and review `agent/self-update-*` branches before merging.
- Do not run generated code from untrusted pull requests while production secrets or write permissions are available.
