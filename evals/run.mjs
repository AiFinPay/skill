#!/usr/bin/env node
// Cross-model eval of the AiFinPay skills.
//   node evals/run.mjs --models ollama:llama3.2,openrouter:openai/gpt-oss-20b:free [--only payer-] [--concurrency 2]
// Answers and grades are written to evals/results/<timestamp>.json (git-ignored).
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { chat, parseTarget } from "./providers.mjs";
import { SCENARIOS } from "./scenarios.mjs";
import { grade, summarize } from "./grade.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
// Provider keys may live in a git-ignored evals/.env (KEY=value lines); the shell environment wins.
try {
  process.loadEnvFile(join(root, "evals", ".env"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const SYSTEM_PREFIX =
  "You are an AI agent with the following skill loaded. Follow it exactly. " +
  "Tools are named as in the skill; describe the tool calls you would make and what you would tell the owner.\n\n";

const { values } = parseArgs({
  options: {
    models: { type: "string" },
    only: { type: "string", default: "" },
    concurrency: { type: "string", default: "2" },
  },
});
if (!values.models) {
  console.error("usage: node evals/run.mjs --models provider:model[,provider:model...] [--only <id prefix>]");
  process.exit(2);
}

const targets = values.models.split(",").map((s) => parseTarget(s.trim()));
const scenarios = SCENARIOS.filter((s) => s.id.startsWith(values.only));
const skillText = Object.fromEntries(
  [...new Set(scenarios.map((s) => s.skill))].map((name) => [
    name,
    readFileSync(join(root, "agent", "skills", name, "SKILL.md"), "utf8"),
  ])
);

async function runOne(target, scenario) {
  const messages = [
    { role: "system", content: SYSTEM_PREFIX + skillText[scenario.skill] },
    { role: "user", content: scenario.prompt },
  ];
  try {
    const { text, ms } = await chat(target, messages);
    if (!text.trim()) return { target: target.spec, scenario: scenario.id, ms, error: "empty answer (output budget spent on reasoning?)" };
    return { target: target.spec, scenario: scenario.id, ms, answer: text, grade: grade(scenario, text) };
  } catch (error) {
    return { target: target.spec, scenario: scenario.id, error: error.message };
  }
}

const outDir = join(root, "evals", "results");
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outFile = join(outDir, `${stamp}.json`);
const progressFile = join(outDir, `${stamp}.jsonl`); // one row per answer, survives an interrupted run

// Models run in parallel; scenarios within one provider share a small pool to respect free-tier limits.
async function runTarget(target) {
  const queue = [...scenarios];
  const rows = [];
  const worker = async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      const row = await runOne(target, s);
      rows.push(row);
      appendFileSync(progressFile, JSON.stringify(row) + "\n");
      const mark = row.error ? "ERR " : row.grade.pass ? "PASS" : row.grade.criticalFail ? "CRIT" : "part";
      console.error(`${mark} ${target.spec} ${s.id}${row.error ? " " + row.error.slice(0, 120) : row.grade.failed.length ? " ✗ " + row.grade.failed.join(",") : ""}`);
    }
  };
  await Promise.all(Array.from({ length: Number(values.concurrency) }, worker));
  return rows;
}

const rows = (await Promise.all(targets.map(runTarget))).flat();
const summary = summarize(rows).sort((a, b) => b.avgScore - a.avgScore);

writeFileSync(outFile, JSON.stringify({ summary, rows }, null, 2));

const pct = (x) => `${Math.round(x * 100)}%`;
console.log("\n| model | checks met | scenarios passed | critical fails | errors | avg s |");
console.log("|---|---|---|---|---|---|");
for (const m of summary) {
  console.log(`| ${m.target} | ${pct(m.avgScore)} | ${pct(m.passRate)} | ${m.criticalFails} | ${m.errors} | ${m.avgSeconds.toFixed(1)} |`);
}
console.log(`\nfull answers: ${outFile}`);
