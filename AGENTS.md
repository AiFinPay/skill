# @aifinpay/skill — agent guide

Published skill package: `agent/skills/aifinpay/SKILL.md` (payer), `agent/skills/aifinpay-wallet/SKILL.md` (agent wallet) and `agent/skills/aifinpay-merchant/SKILL.md` (merchant).

## Scope
- This package only. Do not touch `mcp/`, `gate/`, `wallet/`, `node/`, `python/`.
- Skill markdown is authored once in this repository's `agent/skills/`, shipped by this npm package, then copied by the SDK MCP build into `mcp/skills/SKILL.md` (payer only; keep the payer guide self-sufficient for a first payment). Coordinate the two repository PRs; the SDK's old `skill/` is only a moved-repo shim.

## Commands
- `npm test` — validates frontmatter (`name`, `description`, `version`), the "Hard rules" sections, `@latest` commands and manifest versions
- `npm run eval -- --models … --only wallet-` — cross-model eval of one skill (`evals/README.md`)
- `npm pack --dry-run` — verify tarball contents before publish

## Rules
- Keep instructions aligned with shipped packages and the gated MCP tool inventory; never document ungated signing or unverified settlement.
- A new skill is registered in `scripts/validate.mjs` (`skills`), `.claude-plugin/plugin.json` (`skills`), the README table and Hermes commands, and gets eval scenarios in `evals/scenarios.mjs`.
- Wallet guide facts come from the SDK repository's `wallet/` (CLI `src/cli.ts`, README) and `mcp/bin/aifinpay-mcp.js` (`init`). Never document an agent running `export`, reading `agent.json` / `.env` / `secrets/`, or moving funds; key handling is the owner's, outside the agent.
- Each guide opens with its hard rules (payer and wallet; the validator requires the section). Rules that protect money or secrets go there, not deep in a later section.
- Bump package, lock, plugin manifest versions and CHANGELOG together when shipped files change. `npm test` validates metadata. The guides name no current, target or baseline package version: commands install `@latest` (npm) or upgrade (`pip install -U`), and a version number appears only as a minimum ("X and later"). `npm test` enforces it.
