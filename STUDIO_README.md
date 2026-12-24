# AutoMind Studio setup (Termux)

1. `pkg install git gh nano unzip openjdk-17`, `termux-setup-storage`, `gh auth login`, `gh auth setup-git`
2. `gh repo clone automind786/automind-gb && cd automind-gb` (ya `cd automind-gb && git pull`)
3. `unzip ~/storage/downloads/automind-studio.zip`
4. `deploy-web-snippet.yml` ka content `.github/workflows/agent_build.yml` mein `publish` job ke baad paste karein (2 spaces indent waisa hi). Phir `rm deploy-web-snippet.yml`.
5. Agent ko dashboard overwrite karne se roko:
   `sed -i 's/^PROTECTED = {/PROTECTED = {"dashboard.html", "app_config.json", /' agent_runner.py`
6. `git add dashboard.html agent_runner.py STUDIO_README.md .github/workflows && git commit -m "add AutoMind Studio" && git pull --rebase && git push`
7. APK updates ke liye ek hi signing key (sirf ek baar):

       keytool -genkeypair -keystore ~/debug.keystore -storepass android -keypass android \
         -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug"
       base64 -w0 ~/debug.keystore | gh secret set DEBUG_KEYSTORE_B64 -R automind786/automind-gb

8. Settings > Pages > Source: **GitHub Actions**. Phir Actions tab se **Agent Build** chalayein.

Dashboard: https://automind786.github.io/automind-gb/dashboard.html

Security: token sirf isi repo ka aur kam expiry wala rakhein. Dashboard aur AI-generated app ek hi web origin par hain.
