# @aifinpay/skill — agent guide

Published skill package, one directory per skill under `agent/skills/`:

| Skill | Covers | Facts come from (SDK repo unless noted) |
|---|---|---|
| `aifinpay` | paying (payer) | `mcp/`, `node/`, `python/` |
| `aifinpay-wallet` | the agent wallet | `wallet/src/cli.ts`, `mcp/bin/aifinpay-mcp.js` |
| `aifinpay-merchant` | charging (gate) | `gate/`, `python-gate/` |
| `aifinpay-setup` | install / verify / update / turn off | `MCP_CONFIG.md`, `mcp/src/config.ts` |
| `aifinpay-licensing` | content licence for paid content | backend `app/aifp/content-license.js`, `gate/src/license.ts`, `mcp/src/tools/payable-fetch.ts`, the licence repository |
| `aifinpay-claude-agents-usage` | Claude Code, Desktop, Agent SDK wiring and approvals | Claude Code / Agent SDK docs (code.claude.com) |
| `aifinpay-aifp-payment-protocol` | AIFP-1 end to end | `conformance/SPEC.md`, `gate/README.md`, `AGENT-FLOW.md` |

## Scope
- This package only. Do not touch `mcp/`, `gate/`, `wallet/`, `node/`, `python/`.
- Skill markdown is authored once in this repository's `agent/skills/`, shipped by this npm package, then copied by the SDK MCP build into `mcp/skills/SKILL.md` (payer `SKILL.md` only — its `references/` are not copied, so keep the payer guide self-sufficient for a first payment on Polygon and give the raw GitHub URL base for them once). Coordinate the two repository PRs; the SDK's old `skill/` is only a moved-repo shim.

## Commands
- `npm test` — validates frontmatter (`name` format, `description` ≤ 1024 chars, `version`), the "Hard rules" sections, `@latest` commands, manifest versions, that `plugin.json` lists every skill, and that every `references/*.md` exists, is named in its `SKILL.md` and follows the same `@latest` rules
- `npm run check:facts` — checks the guides against an SDK checkout (`../sdk`, or `--sdk <path>` / `AIFINPAY_SDK_DIR`): MCP tool names, `AIFINPAY_*` variables, the $5 / $20 ceiling and gas default, wallet and MCP CLI commands and flags, `AIFP-*` headers, inline SDK calls and SDK paths. Run it before publishing and after SDK changes
- `npm run smoke:install` — installs from `npm pack` and with `npx skills@latest add <checkout>` into throwaway projects and checks every skill and reference file arrives byte for byte (`--npm` skips the network-bound skills CLI). CI runs it with `claude plugin validate --strict .`
- `npm run eval -- --models … --only wallet-` — cross-model eval of one skill (`evals/README.md`)
- `npm pack --dry-run` — verify tarball contents before publish

## Rules
- Keep instructions aligned with shipped packages and the gated MCP tool inventory; never document ungated signing or unverified settlement.
- A new skill is registered in `scripts/validate.mjs` (`skills`), `.claude-plugin/plugin.json` (`skills`), the README table and Hermes commands, and gets eval scenarios in `evals/scenarios.mjs`.
- Wallet guide facts come from the SDK repository's `wallet/` (CLI `src/cli.ts`, README) and `mcp/bin/aifinpay-mcp.js` (`init`). Never document an agent running `export`, reading `agent.json` / `.env` / `secrets/`, or moving funds; key handling is the owner's, outside the agent.
- Every guide opens with its hard rules (the validator requires the section). Rules that protect money or secrets go there, not deep in a later section.
- Bump package, lock, plugin manifest versions and CHANGELOG together when shipped files change. `npm test` validates metadata. The guides name no current, target or baseline package version: commands install `@latest` (npm) or upgrade (`pip install -U`), and a version number appears only as a minimum ("X and later"). `npm test` enforces it.
