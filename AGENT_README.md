# Self-Healing Builder Agent

## Setup (Termux)
1. Install tools: `pkg install git unzip`, then `termux-setup-storage`.
2. Clone your repo and `cd` into it. Back up your own `master_prompt.txt` / `requirements.txt` if present.
3. `unzip ~/storage/downloads/builder-agent.zip`
4. GitHub: Settings > Secrets and variables > Actions > add `GEMINI_API_KEY`.
5. **Edit `master_prompt.txt` first.** Pushing it starts the agent with whatever it says.
6. `git add -A && git commit -m "add builder agent" && git push`
   (Your GitHub token needs permission to write workflow files.)

## Use
- Edit `master_prompt.txt` and commit, or run **Agent Build** from the Actions tab.
- Unfinished work lands in an `agent/wip-*` branch. Run the workflow on that branch to continue.

## Learning
- `lessons.json` stores up to 30 rules learned from mistakes. They are added to later prompts.
- You can edit or delete any rule.

## Self-update
- **Agent Self Update** runs weekly (or manually). It proposes a change to `agent_runner.py`,
  tests it offline, and pushes it to `agent/self-update-*`.
- Nothing changes until you read the diff and merge it. Delete the branch to reject it.
- Delete the `schedule:` lines if you want manual runs only.
