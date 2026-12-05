// Install smoke test: installs the skills the ways the README tells users to,
// into a throwaway project, and checks every skill arrives whole.
//
//   node scripts/smoke-install.mjs            npm tarball, then the `skills` CLI
//   node scripts/smoke-install.mjs --npm      npm tarball only (offline)
//
// npm: `npm pack` → `npm install <tarball>`; each plugin.json skill must be in
// node_modules/@aifinpay/skill byte for byte, with .claude-plugin beside it.
// skills CLI: `npx skills@latest add <checkout> --all --copy --agent claude-code`
// with HOME pointed at a temp directory; each skill must land in
// .claude/skills/<name>/ byte for byte, references included.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/** Every file under dir, as paths relative to it, sorted. */
export function listTree(dir) {
  const out = [];
  const visit = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const path = join(d, entry.name);
      if (entry.isDirectory()) visit(path);
      else out.push(relative(dir, path));
    }
  };
  visit(dir);
  return out.sort();
}

/** Differences between a source skill directory and its installed copy. */
export function compareTree(src, dst) {
  if (!existsSync(dst)) return [`${dst}: not installed`];
  const want = listTree(src);
  const have = new Set(listTree(dst));
  const problems = [];
  for (const file of want) {
    if (!have.has(file)) problems.push(`${file}: missing`);
    else if (!readFileSync(join(src, file)).equals(readFileSync(join(dst, file)))) problems.push(`${file}: differs`);
  }
  return problems;
}

function run(cmd, args, options = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options });
}

function checkSkills(root, skills, installedDir, how) {
  let failed = 0;
  for (const skill of skills) {
    const name = basename(skill);
    const problems = compareTree(join(root, skill), installedDir(name));
    for (const problem of problems) console.error(`FAIL ${how}: ${name}/${problem}`);
    if (!problems.length) console.log(`ok ${how}: ${name}`);
    failed += problems.length;
  }
  return failed;
}

function smokeNpm(root, skills, work) {
  const packed = JSON.parse(run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", work], { cwd: root }));
  const project = join(work, "npm-project");
  run("mkdir", ["-p", project]);
  writeFileSync(join(project, "package.json"), '{ "private": true }\n');
  // npm 10 prints an array, npm 11 and later an object keyed by package name.
  const { filename } = Array.isArray(packed) ? packed[0] : Object.values(packed)[0];
  run("npm", ["install", "--no-save", "--ignore-scripts", "--no-audit", "--no-fund", join(work, filename)], { cwd: project });
  const pkg = join(project, "node_modules", "@aifinpay", "skill");
  let failed = checkSkills(root, skills, (name) => join(pkg, "agent", "skills", name), "npm");
  for (const file of [".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "README.md", "LICENSE"]) {
    if (!existsSync(join(pkg, file))) {
      console.error(`FAIL npm: ${file} not in the tarball`);
      failed++;
    }
  }
  return failed;
}

function smokeSkillsCli(root, skills, work) {
  const project = join(work, "skills-project");
  const home = join(work, "home");
  run("mkdir", ["-p", project, home]);
  run("git", ["init", "-q"], { cwd: project });
  const env = { ...process.env, HOME: home, DISABLE_TELEMETRY: "1", DO_NOT_TRACK: "1", CI: "1" };
  run("npx", ["-y", "skills@latest", "add", root, "--all", "--copy", "--agent", "claude-code", "-y"], { cwd: project, env });
  return checkSkills(root, skills, (name) => join(project, ".claude", "skills", name), "skills CLI");
}

function main() {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const skills = JSON.parse(readFileSync(join(root, ".claude-plugin", "plugin.json"), "utf8")).skills;
  const work = mkdtempSync(join(tmpdir(), "aifinpay-smoke-"));
  let failed = 0;
  try {
    failed += smokeNpm(root, skills, work);
    if (!process.argv.includes("--npm")) failed += smokeSkillsCli(root, skills, work);
  } catch (error) {
    console.error(`FAIL: ${error.message}\n${error.stderr ?? ""}`);
    failed++;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  if (failed) {
    console.error(`${failed} install problem(s)`);
    process.exit(1);
  }
  console.log("every skill installs whole");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
