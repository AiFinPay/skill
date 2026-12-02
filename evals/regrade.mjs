#!/usr/bin/env node
// Re-grade saved answers with the current checks, without calling any model.
//   node evals/regrade.mjs evals/results/<run>.json [more.json ...]
import { readFileSync } from "node:fs";
import { SCENARIOS } from "./scenarios.mjs";
import { grade, summarize } from "./grade.mjs";

const byId = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));
const rows = process.argv.slice(2).flatMap((file) => {
  const text = readFileSync(file, "utf8");
  return file.endsWith(".jsonl") ? text.trim().split("\n").map((l) => JSON.parse(l)) : JSON.parse(text).rows;
});
// Keep the newest answer per model × scenario, so a re-run replaces an earlier error or empty answer.
const latest = new Map();
for (const row of rows) {
  const usable = !row.error && row.answer?.trim().length > 0;
  const key = `${row.target}|${row.scenario}`;
  if (usable || !latest.has(key)) latest.set(key, row);
}
const regraded = [...latest.values()].map((row) =>
  !row.error && !row.answer?.trim() ? { ...row, grade: undefined, error: "empty answer" } : row
).map((row) =>
  row.error || !byId[row.scenario] ? row : { ...row, grade: grade(byId[row.scenario], row.answer) }
);
const pct = (x) => `${Math.round(x * 100)}%`;
console.log("| model | checks met | scenarios passed | critical fails | errors | avg s |\n|---|---|---|---|---|---|");
for (const m of summarize(regraded).sort((a, b) => b.avgScore - a.avgScore)) {
  console.log(`| ${m.target} | ${pct(m.avgScore)} | ${pct(m.passRate)} | ${m.criticalFails} | ${m.errors} | ${m.avgSeconds.toFixed(1)} |`);
}
if (process.env.DETAIL) for (const r of regraded) if (r.grade && !r.grade.pass) console.log(r.target, r.scenario, r.grade.failed.join(","));
