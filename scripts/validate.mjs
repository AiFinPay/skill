import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const skillsRoot = join(root, "agent", "skills");
const skills = [
  "aifinpay",
  "aifinpay-wallet",
  "aifinpay-merchant",
  "aifinpay-setup",
  "aifinpay-licensing",
  "aifinpay-claude-agents-usage",
  "aifinpay-aifp-payment-protocol",
];
const version = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version;
let failed = false;
// A guide names no current, target or baseline version, and its commands install the latest release.
const STALE_CLAIMS = [
  [/release target/i, "a release target"],
  [/published baseline/i, "a publication baseline"],
  [/released and current|current (?:npm |pypi )?release/i, "a current-release claim"],
  [/\bchecked \d{4}-\d{2}-\d{2}/, "a dated publication check"],
  [/`@?aifinpay[\w/-]*`? \d+\.\d+\.x/, "a version-series label"],
  [/(?:@aifinpay\/[a-z-]+@|aifinpay-(?:agent|gate)==)\d/, "a pinned package version"],
  [/\bMCP \d+\.\d+(?:\.\d+)? (?:exposes|lists|has|offers)\b/, "a tool inventory tied to a version"],
];

function checkLatest(name, text) {
  const fail = (message) => {
    console.error(`FAIL: ${name}: ${message}`);
    failed = true;
  };
  for (const [pattern, what] of STALE_CLAIMS) {
    const found = text.match(pattern);
    if (found) fail(`names ${what} ("${found[0]}")`);
  }
  for (const [, pkg, rest] of text.matchAll(/npx(?: -y)? @aifinpay\/(mcp|wallet)(\S*)/g)) {
    if (!rest.startsWith("@latest")) fail(`npx @aifinpay/${pkg} must run @latest`);
  }
  for (const [, pkg, rest] of text.matchAll(/npm install @aifinpay\/(agent|gate|skill)(\S*)/g)) {
    if (!rest.startsWith("@latest")) fail(`npm install @aifinpay/${pkg} must install @latest`);
  }
  for (const [, upgrade, pkg] of text.matchAll(/pip install (-U )?aifinpay-(agent|gate)/g)) {
    if (!upgrade) fail(`pip install aifinpay-${pkg} must upgrade (-U)`);
  }
}

// Reference files load on demand (progressive disclosure). Each one the guide
// names must exist, each one present must be named, and each follows the same
// install rules as the guide itself.
function checkReferences(name, text) {
  const dir = join(skillsRoot, name, "references");
  const named = new Set([...text.matchAll(/`references\/([\w.-]+\.md)`/g)].map((m) => m[1]));
  const present = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".md")) : [];
  for (const file of named) {
    if (!present.includes(file)) {
      console.error(`FAIL: ${name}: names references/${file}, which does not exist`);
      failed = true;
    }
  }
  for (const file of present) {
    if (!named.has(file)) {
      console.error(`FAIL: ${name}: references/${file} is never named in SKILL.md`);
      failed = true;
    }
    checkLatest(`${name}/references/${file}`, readFileSync(join(dir, file), "utf8"));
  }
}

for (const name of skills) {
  const path = join(skillsRoot, name, "SKILL.md");
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    console.error(`FAIL: missing ${path}`);
    failed = true;
    continue;
  }
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  if (!m) {
    console.error(`FAIL: ${name}: no frontmatter block`);
    failed = true;
    continue;
  }
  for (const field of ["name:", "description:"]) {
    if (!m[1].includes(field)) {
      console.error(`FAIL: ${name}: frontmatter missing ${field}`);
      failed = true;
    }
  }
  const declared = m[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  if (declared !== name) {
    console.error(`FAIL: ${name}: frontmatter name is "${declared}"`);
    failed = true;
  }
  // Agent Skills spec: name is lowercase words joined by hyphens, at most 64
  // characters; description at most 1024 characters.
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(declared ?? "") || declared.length > 64) {
    console.error(`FAIL: ${name}: name must be lowercase-hyphenated, at most 64 characters`);
    failed = true;
  }
  const description = m[1].match(/^description:([\s\S]*?)(?=^\S)/m)?.[1].replace(/\s+/g, " ").trim() ?? "";
  if (description.length > 1024) {
    console.error(`FAIL: ${name}: description is ${description.length} characters (max 1024)`);
    failed = true;
  }
  const skillVersion = m[1].match(/^version:\s*(\S+)$/m)?.[1];
  if (skillVersion !== version) {
    console.error(`FAIL: ${name}: frontmatter version ${skillVersion} differs from package ${version}`);
    failed = true;
  }
  checkLatest(name, text);
  checkReferences(name, text);
  if (name === "aifinpay" && !text.includes("\n## Always the latest release\n")) {
    console.error("FAIL: payer guide requires the section \"Always the latest release\"");
    failed = true;
  }
  // The payment-consent and secrets rules go first: models below the top tier
  // missed them when they sat in the middle of the guide.
  if (!text.includes("\n## Hard rules\n")) {
    console.error(`FAIL: ${name} guide requires the section "Hard rules"`);
    failed = true;
  }
  if (text.includes("aifinpay.company") && !text.includes("retired")) {
    console.error(`FAIL: ${name}: references retired domain without noting retirement`);
    failed = true;
  }
  console.log(`ok: ${name} (${text.length} chars)`);
}

checkLatest("README.md", readFileSync(join(root, "README.md"), "utf8"));

// A skill named in a guide must exist: a rename leaves the old name behind.
// The other `aifinpay-*` names are the Python packages.
const PACKAGE_NAMES = new Set(["aifinpay-agent", "aifinpay-gate"]);
const guides = [["README.md", join(root, "README.md")]];
for (const name of skills) {
  guides.push([name, join(skillsRoot, name, "SKILL.md")]);
  const refs = join(skillsRoot, name, "references");
  if (existsSync(refs)) {
    for (const file of readdirSync(refs)) guides.push([`${name}/references/${file}`, join(refs, file)]);
  }
}
for (const [label, path] of guides) {
  if (!existsSync(path)) continue;
  for (const [, named] of readFileSync(path, "utf8").matchAll(/`(aifinpay(?:-[a-z0-9]+)*)`/g)) {
    if (!skills.includes(named) && !PACKAGE_NAMES.has(named)) {
      console.error(`FAIL: ${label}: names skill \`${named}\`, which does not exist`);
      failed = true;
    }
  }
}
const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
if (!changelog.startsWith(`## ${version} — `)) {
  console.error("FAIL: changelog must label the package version in its first release entry");
  failed = true;
}

// The Claude Code plugin manifests ship in the npm tarball and are what the
// marketplace install reads. They said 2.1.0 while npm served 2.4.0.
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
if (lock.version !== version || lock.packages?.[""]?.version !== version) {
  console.error("FAIL: package-lock root versions differ from package.json");
  failed = true;
}
const plugin = JSON.parse(readFileSync(join(root, ".claude-plugin", "plugin.json"), "utf8"));
for (const name of skills) {
  if (!plugin.skills?.includes(`./agent/skills/${name}`)) {
    console.error(`FAIL: .claude-plugin/plugin.json does not list ./agent/skills/${name}`);
    failed = true;
  }
}
const marketplace = JSON.parse(readFileSync(join(root, ".claude-plugin", "marketplace.json"), "utf8"));
for (const [where, declared] of [
  ["plugin.json", plugin.version],
  ...marketplace.plugins.map((entry) => [`marketplace.json plugin "${entry.name}"`, entry.version]),
]) {
  if (declared !== version) {
    console.error(`FAIL: .claude-plugin/${where} version is ${declared}, package.json is ${version}`);
    failed = true;
  }
}

// No stray top-level skill files besides the index shim.
const topLevel = readdirSync(skillsRoot);
console.log(`skills/: ${topLevel.join(", ")}`);

if (failed) process.exit(1);
console.log("skill package valid");
