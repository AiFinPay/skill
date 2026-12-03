# @aifinpay/skill

Agent skills for the AiFinPay payment rail, published to npm and installable
from skill marketplaces (Claude, Cursor, Copilot, Kimi, Qwen, Gemini, Windsurf, Codex, OpenCode, Aider —
any client that loads `SKILL.md`).

| Skill | Side | File |
|---|---|---|
| `aifinpay` | Paying — agent buys x402-gated API access | `agent/skills/aifinpay/SKILL.md` |
| `aifinpay-wallet` | Wallet — create, fund, back up, move and recover the agent's wallet | `agent/skills/aifinpay-wallet/SKILL.md` |
| `aifinpay-merchant` | Earning — merchant charges agents per request | `agent/skills/aifinpay-merchant/SKILL.md` |
| `aifinpay-setup` | Install, verify, update or turn off AiFinPay on any MCP client, SDK or site | `agent/skills/aifinpay-setup/SKILL.md` |
| `aifinpay-licensing` | What paid content may be used for; how a merchant sets the content licence | `agent/skills/aifinpay-licensing/SKILL.md` |
| `aifinpay-claude-agents-usage` | Claude Code, Claude Desktop and the Claude Agent SDK: approvals, hooks, subagents | `agent/skills/aifinpay-claude-agents-usage/SKILL.md` |
| `aifinpay-aifp-payment-protocol` | How AIFP-1 works: discovery, 402, quote, settle, receipt, refusals | `agent/skills/aifinpay-aifp-payment-protocol/SKILL.md` |

The guides are used with the latest published packages and name no current
version: every command installs `@latest` (npm) or upgrades (`pip install
-U`), and the payer guide tells an agent whose package is old to update
instead of working around it.
MCP payments are on by default from
a persistent wallet within a built-in ceiling ($5 per payment, $20 per day):
the first-payment path is init → fund → link → pay, the working limits are the
owner's dashboard Controls, and the env values are optional overrides. The MCP
pays only a merchant with a DNS-verified site, so the merchant guide includes
verifying the domain.
The merchant guide wires the gate-events reporter (`createGateReporter` /
`GateReporter` on the gate's `onEvent` / `on_event`), which fills the
dashboard's Agent traffic report; reporting v2 fills the Reports page instead
and cannot run beside it. It adds no MCP tools or signing authority and does
not establish partner rollout.
The payer guide retains the Solana source adapter. Canonical disabled Solana
records remain unavailable until accepted and served. Its nine EVM descriptors
require explicit owner and merchant
network consent plus backend readiness; installing instructions does not
activate networks.

Rule of thumb: if the user wants to **pay** for a paid API, load `aifinpay`.
If the question is the agent's **wallet** — which address to fund, the
balance, a backup, a lost passphrase, a second agent — load `aifinpay-wallet`.
If they **own** a site/API agents visit, load `aifinpay-merchant` — and mention
the other side exists.
Installing on a client is `aifinpay-setup`; Claude-specific wiring and
approvals are `aifinpay-claude-agents-usage`; what bought content may be used
for is `aifinpay-licensing`; how the protocol works is
`aifinpay-aifp-payment-protocol`.

The wallet guide opens with its own hard rules: secrets never enter the
conversation (the agent does not run `export` or read the keystore), fund only
the address the paying surface reports, never overwrite a keystore, the owner
moves the money, and the derivation is not BIP-39.

For merchant reporting, follow the merchant guide's "Agent traffic: report gate
events" section and the gate README's opt-in dashboard request reporting
([Node](https://github.com/AiFinPay/sdk/blob/main/gate/README.md#opt-in-dashboard-request-reporting),
[Python](https://github.com/AiFinPay/sdk/blob/main/python-gate/README.md#opt-in-dashboard-request-reporting)).
A reported `serve` is admission, not delivery; payments require confirmed
settlement evidence. Reporting v2 keeps its own
[Node](https://github.com/AiFinPay/sdk/blob/main/gate/REPORTING-V2.md) and
[Python](https://github.com/AiFinPay/sdk/blob/main/python-gate/REPORTING-V2.md)
instructions.

## Install

Install the skills with the `skills` CLI:

```bash
npx skills add AiFinPay/skill
```

Then ask your agent: **"Buy access for this site."** It checks that the site
accepts AiFinPay, tells you what one batch buys, and pays only after you agree
and only within the limits and sites you configured for the MCP server.

You can also install the npm package:

```bash
npm install @aifinpay/skill@latest
```

### Claude Code marketplace

Add the GitHub-hosted marketplace, then install the plugin:

```text
/plugin marketplace add AiFinPay/skill
/plugin install aifinpay@aifinpay-marketplace
```

Or use the CLI:

```bash
claude plugin marketplace add AiFinPay/skill
claude plugin install aifinpay@aifinpay-marketplace
```

### Hermes Agent

Install the skills directly from GitHub into Hermes's skill directory:

```bash
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay/SKILL.md --name aifinpay
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay-wallet/SKILL.md --name aifinpay-wallet
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay-merchant/SKILL.md --name aifinpay-merchant
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay-setup/SKILL.md --name aifinpay-setup
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay-licensing/SKILL.md --name aifinpay-licensing
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay-claude-agents-usage/SKILL.md --name aifinpay-claude-agents-usage
hermes skills install https://raw.githubusercontent.com/AiFinPay/skill/main/agent/skills/aifinpay-aifp-payment-protocol/SKILL.md --name aifinpay-aifp-payment-protocol
```

Installed skills are available by name (`/aifinpay`, `/aifinpay-wallet`, `/aifinpay-merchant`, `/aifinpay-setup`, …) in new Hermes sessions. Hermes follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

Or copy `agent/skills/<name>/SKILL.md` into your client's skills directory.

### Kimi Code CLI

Install the skills directly from GitHub into Kimi's skill directory:

```bash
npx skills add AiFinPay/skill --agent kimi-code-cli
```

Installed skills are available in new Kimi sessions. Kimi Code CLI follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### Qwen Code

Install the skills directly from GitHub into Qwen's skill directory:

```bash
npx skills add AiFinPay/skill --agent qwen-code
```

Installed skills are available in new Qwen sessions. Qwen Code follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### Gemini CLI

Install the skills directly from GitHub into Gemini's skill directory:

```bash
npx skills add AiFinPay/skill --agent gemini-cli
```

Installed skills are available in new Gemini sessions. Gemini CLI follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### GitHub Copilot

Install the skills directly from GitHub into Copilot's skill directory:

```bash
npx skills add AiFinPay/skill --agent github-copilot
```

Installed skills are available in new Copilot sessions. GitHub Copilot follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### Cursor

Install the skills directly from GitHub into Cursor's skill directory:

```bash
npx skills add AiFinPay/skill --agent cursor
```

Installed skills are available in new Cursor sessions. Cursor follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### Windsurf

Install the skills directly from GitHub into Windsurf's skill directory:

```bash
npx skills add AiFinPay/skill --agent windsurf
```

Installed skills are available in new Windsurf sessions. Windsurf follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### OpenAI Codex

Install the skills directly from GitHub into Codex's skill directory:

```bash
npx skills add AiFinPay/skill --agent codex
```

Installed skills are available in new Codex sessions. Codex follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### OpenCode

Install the skills directly from GitHub into OpenCode's skill directory:

```bash
npx skills add AiFinPay/skill --agent opencode
```

Installed skills are available in new OpenCode sessions. OpenCode follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

### Aider

Install the skills directly from GitHub into Aider's skill directory:

```bash
npx skills add AiFinPay/skill --agent aider
```

Installed skills are available in new Aider sessions. Aider follows the same Agent Skills-compatible `SKILL.md` format, so no adapter or additional runtime is required.

## Source of truth

Skill markdown is authored once and mirrored:

- Canonical source and npm package: this repository's `agent/skills/`.
- MCP bundle: SDK repository `mcp/skills/SKILL.md`, copied from the installed
  canonical package at build time (payer side only; the wallet and merchant
  guides are not bundled, so the payer guide keeps enough wallet steps for a
  first payment).
- The wallet guide describes `@aifinpay/wallet` (SDK repository `wallet/`)
  and the MCP `init`; when either CLI changes, update the guide with it.
- The SDK repository's old `skill/README.md` only points here; it is not a
  second skill package or authored mirror.

If a CLI command, tool name, or settlement behavior changes, update all three
in coordinated PRs and bump this package's version + CHANGELOG together.
MCP verifies the installed, bundled and served bytes of this package;
publish this package before refreshing MCP's real registry dependency lock.

## Version gate

Changing shipped skill files without a version bump fails CI
(`scripts/check-version-bump.mjs`), same as other published packages.
