# Cross-model skill eval

Checks whether models other than Claude follow `agent/skills/*/SKILL.md`. Each
scenario gives the skill as the system prompt and one owner request or tool
result as the user message, then grades the answer with deterministic regex
checks (`scenarios.mjs`). A failed check marked critical (money and secrets
rules) fails the scenario. Not part of the npm package.

```bash
npm run eval -- --models ollama:llama3.2:latest,openrouter:openai/gpt-oss-20b:free
npm run eval -- --models copilot:gpt-4.1 --only merchant-
```

Answers and grades: `evals/results/<timestamp>.json` (git-ignored).

| provider | target prefix | key (environment only) |
|---|---|---|
| local Ollama daemon | `ollama:` | none (`OLLAMA_HOST` optional) |
| Ollama Cloud | `ollama-cloud:` e.g. `gpt-oss:120b` | `OLLAMA_API_KEY` (ollama.com → Settings → Keys) |
| OpenRouter free models | `openrouter:` + id ending in `:free` | `OPENROUTER_API_KEY` |
| GitHub Copilot (Free plan models) | `copilot:` e.g. `gpt-4.1`, `gpt-5-mini` | `GITHUB_COPILOT_OAUTH_TOKEN` (a Copilot-enabled GitHub OAuth token) |
| GitHub Models | `github-models:` e.g. `openai/gpt-4.1-mini` | `GITHUB_TOKEN` (PAT with `models:read`) |

Local Ollama on a small GPU: `EVAL_NUM_CTX=16384` (default 32768),
`EVAL_MAX_TOKENS=1500` (default 8000) and `EVAL_TIMEOUT_MS=600000` (default
300000). Models of one run are queried in parallel; run one local model per
invocation, or the daemon swaps them and times out.

Free tiers rate-limit hard (OpenRouter free: ~20 requests/minute, 50/day without
credits). Keep `--concurrency` at 1–2 and retry the errors later.

The checks are a floor, not a judge: they catch a missing tool name, an invented
id or a payment the owner did not ask for. Read the saved answers for anything
the score flags as partial.
