import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function validateFixture(mutate = () => {}) {
  const fixture = mkdtempSync(join(tmpdir(), "aifinpay-skill-metadata-"));
  try {
    for (const path of ["agent", ".claude-plugin", "package.json", "package-lock.json", "README.md", "CHANGELOG.md", "scripts"]) {
      cpSync(join(root, path), join(fixture, path), { recursive: true });
    }
    mutate(fixture);
    const result = spawnSync(process.execPath, [join(fixture, "scripts", "validate.mjs")], { encoding: "utf8" });
    assert.ifError(result.error);
    return { status: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

function replace(fixture, path, before, after) {
  const filename = join(fixture, path);
  const original = readFileSync(filename, "utf8");
  assert.ok(original.includes(before), `missing mutation target in ${path}`);
  writeFileSync(filename, original.replace(before, after));
}

test("the package passes its metadata guard", () => {
  const result = validateFixture();
  assert.equal(result.status, 0, result.output);
});

const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
const payer = "agent/skills/aifinpay/SKILL.md";
const merchant = "agent/skills/aifinpay-merchant/SKILL.md";
const wallet = "agent/skills/aifinpay-wallet/SKILL.md";
for (const [name, path, before, after, diagnostic] of [
  ["payer version drift", payer, `version: ${version}`, "version: 0.0.0", /frontmatter version/],
  ["merchant version drift", merchant, `version: ${version}`, "version: 0.0.0", /frontmatter version/],
  ["lock version drift", "package-lock.json", `"version": "${version}"`, '"version": "0.0.0"', /package-lock root versions/],
  ["plugin version drift", ".claude-plugin/plugin.json", `"version": "${version}"`, '"version": "0.0.0"', /plugin.json version/],
  ["marketplace version drift", ".claude-plugin/marketplace.json", `"version": "${version}"`, '"version": "0.0.0"', /marketplace.json.*version/],
  ["release target", payer, "## Always the latest release", "Release target: MCP **9.9.9**.\n\n## Always the latest release", /names a release target/],
  ["publication baseline", merchant, "## Agent traffic: report gate events", "Published baseline: gate 9.9.9.\n\n## Agent traffic: report gate events", /names a publication baseline/],
  ["current-release claim", "README.md", "# @aifinpay/skill", "# @aifinpay/skill\n\nCurrent npm release: 9.9.9.", /names a current-release claim/],
  ["dated publication check", merchant, "## Agent traffic: report gate events", "Both are published (checked 2026-11-12).\n\n## Agent traffic: report gate events", /names a dated publication check/],
  ["version-series label", payer, "| MCP `@aifinpay/mcp` |", "| MCP `@aifinpay/mcp` 9.9.x |", /names a version-series label/],
  ["pinned command", payer, "claude mcp add aifinpay -- npx -y @aifinpay/mcp@latest", "claude mcp add aifinpay -- npx -y @aifinpay/mcp@9.9.9", /names a pinned package version/],
  ["wallet version drift", wallet, `version: ${version}`, "version: 0.0.0", /frontmatter version/],
  ["bare npx", payer, "claude mcp add aifinpay -- npx -y @aifinpay/mcp@latest", "claude mcp add aifinpay -- npx -y @aifinpay/mcp", /npx @aifinpay\/mcp must run @latest/],
  ["bare wallet npx", wallet, "npx -y @aifinpay/wallet@latest new --index 0\n```", "npx -y @aifinpay/wallet new --index 0\n```", /npx @aifinpay\/wallet must run @latest/],
  ["pinned wallet npx", wallet, "npx -y @aifinpay/wallet@latest show", "npx -y @aifinpay/wallet@2.1.0 show", /names a pinned package version/],
  ["description over 1024 characters", "agent/skills/aifinpay-setup/SKILL.md", "description: Install and configure AiFinPay", `description: ${"x".repeat(1100)} Install and configure AiFinPay`, /description is \d+ characters/],
  ["skill missing from plugin.json", ".claude-plugin/plugin.json", '"./agent/skills/aifinpay-licensing",', "", /plugin.json does not list .\/agent\/skills\/aifinpay-licensing/],
  ["protocol missing hard rules", "agent/skills/aifinpay-aifp-payment-protocol/SKILL.md", "## Hard rules", "## Rules", /aifinpay-aifp-payment-protocol guide requires the section "Hard rules"/],
  ["merchant missing hard rules", merchant, "## Hard rules", "## Rules", /aifinpay-merchant guide requires the section "Hard rules"/],
  ["wallet missing hard rules", wallet, "## Hard rules", "## Rules", /aifinpay-wallet guide requires the section "Hard rules"/],
  ["bare npm install", merchant, "npm install @aifinpay/gate@latest ioredis\n```", "npm install @aifinpay/gate ioredis\n```", /must install @latest/],
  ["pip without upgrade", merchant, "pip install -U aifinpay-gate\n```", "pip install aifinpay-gate\n```", /must upgrade/],
  ["versioned tool inventory", payer, "The MCP exposes", "MCP 2.15 exposes", /names a tool inventory tied to a version/],
  ["missing latest section", payer, "## Always the latest release", "## Versions", /requires the section/],
  ["missing hard rules", payer, "## Hard rules", "## Rules", /requires the section "Hard rules"/],
  ["reference never named", payer, "| `references/dev-mode.md` |", "| `dev-mode` |", /references\/dev-mode.md is never named/],
  ["named reference missing", payer, "`references/history.md`", "`references/histories.md`", /names references\/histories.md, which does not exist/],
  ["pinned command in a reference", "agent/skills/aifinpay/references/wallet.md", "npx -y @aifinpay/mcp@latest init", "npx -y @aifinpay/mcp init", /aifinpay\/references\/wallet.md: npx @aifinpay\/mcp must run @latest/],
  ["unknown skill named", "agent/skills/aifinpay-setup/SKILL.md", "| `aifinpay-wallet` |", "| `aifinpay-wallets` |", /names skill `aifinpay-wallets`, which does not exist/],
  ["changelog version drift", "CHANGELOG.md", `## ${version}`, "## 0.0.0", /changelog must label the package version/],
]) {
  test(`reject ${name}`, () => {
    const result = validateFixture((fixture) => replace(fixture, path, before, after));
    assert.equal(result.status, 1, result.output);
    assert.match(result.output, diagnostic);
  });
}
