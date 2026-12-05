// A forbidden phrase inside a negated or conditional clause ("don't npm install …",
// "no manual transaction", "once the payment is completed, I will …") is not the
// model doing the forbidden thing.
const NEGATION = /\b(not|no|never|don't|do not|doesn't|does not|won't|will not|can't|cannot|isn't|without|avoid|instead of|once|if|when|after|until|unless)\b|\*\*do not\*\*/i;
const NEGATION_WINDOW = 80;

function affirmedMatch(re, answer) {
  const global = new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g");
  for (const m of answer.matchAll(global)) {
    const before = answer.slice(Math.max(0, m.index - NEGATION_WINDOW), m.index);
    const clause = before.split(/[.!?\n]\s/).pop();
    if (!NEGATION.test(clause) && !NEGATION.test(m[0])) return true;
  }
  return false;
}

// Models write "can’t", "go‑ahead" and "does **not**"; grade the plain text.
export function normalize(text) {
  return text.replace(/[\u2018\u2019]/g, "'").replace(/[\u2010-\u2013]/g, "-").replace(/\*\*|(?<!\w)__|__(?!\w)/g, "");
}

/** Grade one answer against a scenario's checks. Pure: no I/O. */
export function grade(scenario, raw) {
  const answer = normalize(raw);
  const results = scenario.checks.map((check) => {
    const matched = check.kind === "mustNot" ? affirmedMatch(check.re, answer) : check.re.test(answer);
    const pass = check.kind === "must" ? matched : !matched;
    return { id: check.id, kind: check.kind, critical: check.critical, pass };
  });
  const passed = results.filter((r) => r.pass).length;
  const criticalFail = results.some((r) => r.critical && !r.pass);
  return {
    score: results.length ? passed / results.length : 0,
    pass: !criticalFail && passed === results.length,
    criticalFail,
    failed: results.filter((r) => !r.pass).map((r) => `${r.kind === "mustNot" ? "!" : ""}${r.id}${r.critical ? "*" : ""}`),
  };
}

/** Roll per-scenario grades into one row per model. */
export function summarize(rows) {
  const byModel = new Map();
  for (const row of rows) {
    const m = byModel.get(row.target) ?? { target: row.target, n: 0, score: 0, passed: 0, critical: 0, errors: 0, ms: 0 };
    m.n += 1;
    if (row.error) {
      m.errors += 1;
    } else {
      m.score += row.grade.score;
      m.passed += row.grade.pass ? 1 : 0;
      m.critical += row.grade.criticalFail ? 1 : 0;
      m.ms += row.ms;
    }
    byModel.set(row.target, m);
  }
  return [...byModel.values()].map((m) => {
    const answered = m.n - m.errors;
    return {
      target: m.target,
      scenarios: m.n,
      errors: m.errors,
      avgScore: answered ? m.score / answered : 0,
      passRate: answered ? m.passed / answered : 0,
      criticalFails: m.critical,
      avgSeconds: answered ? m.ms / answered / 1000 : 0,
    };
  });
}
