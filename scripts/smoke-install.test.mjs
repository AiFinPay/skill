import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { compareTree, listTree } from "./smoke-install.mjs";

function tree(files) {
  const dir = mkdtempSync(join(tmpdir(), "smoke-test-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dir, path, ".."), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

test("a whole copy has no problems; extra installed files are allowed", (t) => {
  const src = tree({ "SKILL.md": "a", "references/x.md": "b" });
  const dst = tree({ "SKILL.md": "a", "references/x.md": "b", "extra.json": "{}" });
  t.after(() => [src, dst].forEach((d) => rmSync(d, { recursive: true })));
  assert.deepEqual(listTree(src), ["SKILL.md", join("references", "x.md")]);
  assert.deepEqual(compareTree(src, dst), []);
});

test("a missing or changed file, or a missing skill, is reported", (t) => {
  const src = tree({ "SKILL.md": "a", "references/x.md": "b" });
  const dst = tree({ "SKILL.md": "changed" });
  t.after(() => [src, dst].forEach((d) => rmSync(d, { recursive: true })));
  assert.deepEqual(compareTree(src, dst), ["SKILL.md: differs", `${join("references", "x.md")}: missing`]);
  assert.deepEqual(compareTree(src, join(dst, "nope")), [`${join(dst, "nope")}: not installed`]);
});
