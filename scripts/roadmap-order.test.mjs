// The roadmap's order is the admin next, then bulk import. Pages that retell it must agree.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

test("no page puts bulk import before the admin", () => {
  const wrong = /admin (comes|is built|lands|ships) after bulk import|bulk import[^.]*,? (then|before) the admin/i;
  const bad = [];
  for (const dir of ["src", "docs/src/content/docs", "public", "docs/public"]) {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true, recursive: true })) {
      if (!e.isFile() || !/\.(astro|md|txt|ts)$/.test(e.name)) continue;
      const file = join(e.parentPath, e.name);
      // Collapse line breaks so a sentence split across lines still matches.
      if (wrong.test(readFileSync(file, "utf8").replace(/\s+/g, " "))) bad.push(file.slice(root.length));
    }
  }
  assert.deepEqual(bad, []);
});
