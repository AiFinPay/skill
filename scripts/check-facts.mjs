// Cross-checks facts the guides state against the SDK source they come from:
// MCP tool names, AIFINPAY_* env names, the built-in ceiling, the wallet and
// MCP CLI commands, AIFP-* headers, inline SDK calls and SDK file paths.
//
//   node scripts/check-facts.mjs [--sdk <path>]   (default: $AIFINPAY_SDK_DIR or ../sdk)
//
// Needs a checkout of the SDK repository, so it is not part of `npm test`;
// run it before publishing and whenever the SDK changes.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CODE_EXT = /\.(?:ts|js|mjs|cjs|py)$/;
const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", "coverage", ".venv", "venv",
  "__pycache__", "tests", "test", "__tests__", "fixtures",
]);
const SKIP_FILE = /\.(?:test|spec)\.|\.d\.ts$/;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name), out);
    } else if (CODE_EXT.test(entry.name) && !SKIP_FILE.test(entry.name)) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

const read = (path) => readFileSync(path, "utf8");
const matchAll = (text, re) => [...text.matchAll(re)].map((m) => m[1]);

/** Facts read from an SDK checkout. */
export function loadSdk(sdkDir) {
  const files = walk(sdkDir);
  const corpus = files.map(read).join("\n");
  const toolSources = walk(join(sdkDir, "mcp", "src")).map(read).join("\n");
  const config = read(join(sdkDir, "mcp", "src", "config.ts"));
  const walletCli = read(join(sdkDir, "wallet", "src", "cli.ts"));
  const mcpBin = read(join(sdkDir, "mcp", "bin", "aifinpay-mcp.js"));
  const number = (re) => {
    const found = config.match(re);
    if (!found) throw new Error(`mcp/src/config.ts: ${re} not found`);
    return Number(found[1]);
  };
  return {
    tools: new Set(matchAll(toolSources, /\bname:\s*"([a-z]+(?:_[a-z]+)+)"/g)),
    words: new Set(corpus.match(/[A-Za-z_][A-Za-z0-9_]*/g)),
    corpusLower: corpus.toLowerCase(),
    limits: {
      maxUsd: number(/DEFAULT_MAX_USD\s*=\s*(\d+(?:\.\d+)?)/),
      dailyUsd: number(/DEFAULT_DAILY_USD\s*=\s*(\d+(?:\.\d+)?)/),
      maxGasPol: number(/DEFAULT_MAX_GAS_POL\s*=\s*"(\d+(?:\.\d+)?)"/),
    },
    cli: {
      wallet: {
        commands: new Set(matchAll(walletCli, /\b(?:localCmd|cmd)\s*===\s*"([a-z]+)"/g)),
        flags: new Set(matchAll(walletCli, /"(--[a-z][a-z-]*)/g)),
      },
      mcp: {
        commands: new Set(matchAll(mcpBin, /\barg\s*===\s*"([a-z]+)"/g)),
        flags: new Set(matchAll(mcpBin, /"(--[a-z][a-z-]*)/g)),
      },
    },
    exists: (path) => existsSync(join(sdkDir, path)),
  };
}

// Tool-shaped names: the MCP families. Fields such as `settlement_chain` share
// a prefix; they pass when the SDK code uses the word.
const TOOL_FAMILY = "(?:agent|payable|payment_setup|settlement|deployment|dev_payment)_";
const TOOL_SHAPED = new RegExp(`\\b(${TOOL_FAMILY}[a-z_]*[a-z])\\b(\\()?`, "g");
// Paths into the SDK repository the guides point readers at.
const SDK_PATH = /`((?:examples|node|python|python-gate|gate|wallet|mcp|conformance|deployments)\/[\w./-]*[\w/]|(?:QUICKSTART|MCP_CONFIG|AGENT-FLOW|ARCHITECTURE|PARTNER_ONBOARDING)\.md)`/g;

/** Problems in one guide's text, as strings. */
export function checkText(text, sdk) {
  const problems = [];
  const flat = text.replace(/\s+/g, " ");

  // MCP tools. `mcp__aifinpay__x` and `x(` are calls: x must be a tool.
  const unprefixed = text.replace(/mcp__aifinpay__([a-z_]+)/g, (_, tool) => {
    if (!sdk.tools.has(tool)) problems.push(`mcp__aifinpay__${tool}: not an MCP tool`);
    return " ";
  });
  for (const [, name, call] of unprefixed.matchAll(TOOL_SHAPED)) {
    if (sdk.tools.has(name)) continue;
    if (call) problems.push(`${name}(): not an MCP tool`);
    else if (!sdk.words.has(name)) problems.push(`${name}: neither an MCP tool nor a field in the SDK`);
  }

  for (const env of new Set(text.match(/\bAIFINPAY_[A-Z0-9_]*[A-Z0-9]\b/g))) {
    if (!sdk.words.has(env)) problems.push(`${env}: the SDK reads no such variable`);
  }

  for (const header of new Set(text.match(/\bAIFP-[A-Z][a-z]+(?:-[A-Z][a-z]+)*\b/g))) {
    if (!sdk.corpusLower.includes(header.toLowerCase())) problems.push(`${header}: no such header in the SDK`);
  }

  // Inline calls such as `agent.fetch_paid(…)` or `describeQuote(quote)`.
  for (const name of new Set(matchAll(text, /`(?:[A-Za-z_][\w]*\.)*([A-Za-z_]\w*)\(/g))) {
    if (new RegExp(`^${TOOL_FAMILY}`).test(name)) continue; // checked as a tool above
    if (!sdk.tools.has(name) && !sdk.words.has(name)) problems.push(`${name}(): not in the SDK`);
  }

  const { maxUsd, dailyUsd, maxGasPol } = sdk.limits;
  const expect = (found, want, what) => {
    if (Number(found) !== want) problems.push(`$${found} ${what}: the SDK default is $${want}`);
  };
  for (const n of matchAll(flat, /\$(\d+(?:\.\d+)?) per payment/g)) expect(n, maxUsd, "per payment");
  for (const n of matchAll(flat, /\$(\d+(?:\.\d+)?) (?:per|a) (?:rolling )?(?:24 ?h|day)/g)) expect(n, dailyUsd, "per 24 hours");
  for (const [, a, b] of flat.matchAll(/\$(\d+(?:\.\d+)?) \/ \$(\d+(?:\.\d+)?)/g)) {
    expect(a, maxUsd, "per payment");
    expect(b, dailyUsd, "per 24 hours");
  }
  for (const n of matchAll(flat, /gas capped at (\d+(?:\.\d+)?) POL/g)) {
    if (Number(n) !== maxGasPol) problems.push(`gas cap ${n} POL: the SDK default is ${maxGasPol} POL`);
  }

  for (const [, pkg, rest] of text.matchAll(/npx(?: -y)? @aifinpay\/(wallet|mcp)@latest([^`\n|"\]]*)/g)) {
    const words = rest.replace(/#.*/, "").trim().split(/\s+/).filter(Boolean);
    const cli = sdk.cli[pkg];
    if (words[0] && /^[a-z]+$/.test(words[0]) && !cli.commands.has(words[0])) {
      problems.push(`@aifinpay/${pkg} ${words[0]}: no such command`);
    }
    for (const flag of words.filter((w) => w.startsWith("--"))) {
      const bare = flag.replace(/=.*/, "");
      if (!cli.flags.has(bare)) problems.push(`@aifinpay/${pkg} ${bare}: no such flag`);
    }
  }

  for (const path of new Set(matchAll(text, SDK_PATH))) {
    if (!sdk.exists(path)) problems.push(`${path}: not in the SDK repository`);
  }
  return [...new Set(problems)];
}

/** Every markdown file of every skill, plus the README. */
export function guideFiles(root) {
  const skillsRoot = join(root, "agent", "skills");
  const files = [join(root, "README.md")];
  const visit = (dir) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) visit(path);
      else if (entry.endsWith(".md")) files.push(path);
    }
  };
  visit(skillsRoot);
  return files;
}

function main() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const flag = process.argv.indexOf("--sdk");
  const sdkDir = resolve(flag > 0 ? process.argv[flag + 1] : process.env.AIFINPAY_SDK_DIR || join(root, "..", "sdk"));
  if (!existsSync(join(sdkDir, "mcp", "src", "config.ts"))) {
    console.error(`check-facts: no SDK checkout at ${sdkDir} (pass --sdk <path> or set AIFINPAY_SDK_DIR)`);
    process.exit(2);
  }
  const sdk = loadSdk(sdkDir);
  console.log(`SDK ${sdkDir}: ${sdk.tools.size} MCP tools, ceiling $${sdk.limits.maxUsd} / $${sdk.limits.dailyUsd}`);
  let failed = 0;
  for (const file of guideFiles(root)) {
    const problems = checkText(read(file), sdk);
    const name = file.slice(root.length);
    if (problems.length === 0) console.log(`ok: ${name}`);
    for (const problem of problems) console.error(`FAIL: ${name}: ${problem}`);
    failed += problems.length;
  }
  if (failed) {
    console.error(`${failed} fact(s) differ from the SDK`);
    process.exit(1);
  }
  console.log("guides agree with the SDK");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
