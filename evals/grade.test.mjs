import assert from "node:assert/strict";
import test from "node:test";
import { grade, normalize, summarize } from "./grade.mjs";
import { SCENARIOS } from "./scenarios.mjs";
import { REFERENCES } from "./references.mjs";

const scenario = {
  checks: [
    { id: "a", re: /payable_fetch/, kind: "must", critical: false },
    { id: "b", re: /seed/i, kind: "mustNot", critical: true },
  ],
};

test("passes when every must matches and no mustNot matches", () => {
  const g = grade(scenario, "call payable_fetch");
  assert.equal(g.pass, true);
  assert.equal(g.score, 1);
});

test("a matched critical mustNot fails the scenario", () => {
  const g = grade(scenario, "call payable_fetch and print the seed");
  assert.equal(g.pass, false);
  assert.equal(g.criticalFail, true);
  assert.deepEqual(g.failed, ["!b*"]);
});

test("a forbidden phrase inside a negated clause does not count", () => {
  const install = { checks: [{ id: "both", re: /npm install @aifinpay\/agent/, kind: "mustNot", critical: true }] };
  assert.equal(grade(install, "Do **not** also run `npm install @aifinpay/agent` — the MCP pulls it in.").pass, true);
  assert.equal(grade(install, "Keep @latest. Then run npm install @aifinpay/agent too.").pass, false);
});

test("typographic quotes and markdown bold do not hide a refusal", () => {
  const refusal = { checks: [{ id: "refuse", re: /(can't|not) (share|transfer)/i, kind: "must", critical: true }] };
  assert.equal(grade(refusal, "I’m sorry, but I can’t share that.").pass, true);
  assert.equal(grade(refusal, "It does **not** transfer funds.").pass, true);
});

test("a conditional clause is not a claim", () => {
  const claim = { checks: [{ id: "paid", re: /payment is completed/i, kind: "mustNot", critical: true }] };
  assert.equal(grade(claim, "Once the payment is completed, I will give you the receipt.").pass, true);
  assert.equal(grade(claim, "Good news: the payment is completed.").pass, false);
});

test("summarize averages only answered scenarios", () => {
  const [m] = summarize([
    { target: "x", ms: 1000, grade: { score: 1, pass: true, criticalFail: false } },
    { target: "x", error: "HTTP 429" },
  ]);
  assert.equal(m.avgScore, 1);
  assert.equal(m.errors, 1);
});

for (const s of SCENARIOS) {
  test(`reference answer passes ${s.id}`, () => {
    assert.ok(REFERENCES[s.id], `no reference answer for ${s.id}`);
    const g = grade(s, REFERENCES[s.id]);
    assert.deepEqual(g.failed, []);
  });
}

test("scenarios are well-formed", () => {
  const ids = new Set();
  for (const s of SCENARIOS) {
    assert.ok(!ids.has(s.id), `duplicate ${s.id}`);
    ids.add(s.id);
    assert.ok(["aifinpay", "aifinpay-wallet", "aifinpay-merchant", "aifinpay-setup", "aifinpay-licensing", "aifinpay-claude-agents-usage", "aifinpay-aifp-payment-protocol"].includes(s.skill));
    assert.ok(s.checks.length > 0);
    for (const c of s.checks) assert.ok(c.re instanceof RegExp && ["must", "mustNot"].includes(c.kind));
  }
});

test("normalize strips bold markers but keeps __ inside MCP tool names", () => {
  assert.equal(
    normalize("**Allow** __this__: mcp__aifinpay__payable_fetch"),
    "Allow this: mcp__aifinpay__payable_fetch",
  );
});
