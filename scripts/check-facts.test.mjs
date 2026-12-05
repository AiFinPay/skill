import assert from "node:assert/strict";
import test from "node:test";
import { checkText } from "./check-facts.mjs";

// A stand-in for loadSdk(): the facts a small SDK would expose.
const sdk = {
  tools: new Set(["payable_fetch", "payment_setup_status", "agent_reload"]),
  words: new Set(["AIFINPAY_MAX_USD", "settlement_chain", "fetchPaid", "fetch_paid"]),
  corpusLower: 'headers.get("aifp-receipt")',
  limits: { maxUsd: 5, dailyUsd: 20, maxGasPol: 0.3 },
  cli: {
    wallet: { commands: new Set(["new", "show", "export"]), flags: new Set(["--index", "--plain"]) },
    mcp: { commands: new Set(["init"]), flags: new Set(["--plaintext"]) },
  },
  exists: (path) => path === "node/README.md",
};

test("a guide that matches the SDK has no problems", () => {
  const text = [
    "Call `payment_setup_status`, then `payable_fetch({url})` and agent_reload.",
    'Allow "mcp__aifinpay__payable_fetch". Read `settlement_chain`.',
    "Set AIFINPAY_MAX_USD. Send AIFP-Receipt. Use `fetchPaid(url)` or `agent.fetch_paid(url)`.",
    "The ceiling is $5 per payment and $20 per\n24 hours ($5 / $20); gas capped at 0.3 POL.",
    "`npx -y @aifinpay/wallet@latest new --index 0`, `npx -y @aifinpay/mcp@latest init`.",
    "See `node/README.md`.",
  ].join("\n");
  assert.deepEqual(checkText(text, sdk), []);
});

test("an unknown MCP tool is reported, called or prefixed", () => {
  assert.deepEqual(checkText("`agent_wallet_export(x)` and mcp__aifinpay__pay_now", sdk), [
    "mcp__aifinpay__pay_now: not an MCP tool",
    "agent_wallet_export(): not an MCP tool",
  ]);
});

test("a tool-shaped name that is neither a tool nor a field is reported", () => {
  assert.deepEqual(checkText("then call agent_transfer_all", sdk), [
    "agent_transfer_all: neither an MCP tool nor a field in the SDK",
  ]);
});

test("an env variable, header or SDK call the SDK lacks is reported", () => {
  assert.deepEqual(checkText("AIFINPAY_MAX_EUR, AIFP-Secret-Key, `agent.payNow(x)`", sdk), [
    "AIFINPAY_MAX_EUR: the SDK reads no such variable",
    "AIFP-Secret-Key: no such header in the SDK",
    "payNow(): not in the SDK",
  ]);
});

test("a ceiling or gas cap other than the SDK default is reported", () => {
  assert.deepEqual(checkText("$10 per payment, $5 / $50, gas capped at 0.5 POL", sdk), [
    "$10 per payment: the SDK default is $5",
    "$50 per 24 hours: the SDK default is $20",
    "gas cap 0.5 POL: the SDK default is 0.3 POL",
  ]);
});

test("an unknown CLI command or flag is reported", () => {
  assert.deepEqual(checkText("`npx -y @aifinpay/wallet@latest wipe --force` and `npx -y @aifinpay/mcp@latest init --yes`", sdk), [
    "@aifinpay/wallet wipe: no such command",
    "@aifinpay/wallet --force: no such flag",
    "@aifinpay/mcp --yes: no such flag",
  ]);
});

test("a missing SDK path is reported", () => {
  assert.deepEqual(checkText("see `examples/gone.ts` and `QUICKSTART.md`", sdk), [
    "examples/gone.ts: not in the SDK repository",
    "QUICKSTART.md: not in the SDK repository",
  ]);
});
