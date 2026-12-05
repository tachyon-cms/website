// The current release is named in one place, docs/cli-version.txt, which the CLI pages
// are generated from. Everything that tells a reader what to install, or what "the
// current version" does, must name that release, so a release can't leave a page behind.
// Pages that only mention an older release in passing ("New in v0.3.0") are fine.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const current = readFileSync(join(root, "docs/cli-version.txt"), "utf8").trim();

function* files(dir) {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true, recursive: true })) {
    if (e.isFile() && /\.(md|mdx|astro|txt|ts)$/.test(e.name)) yield join(e.parentPath, e.name);
  }
}
// Blog posts are dated, and each describes its own release.
const sources = [
  ...files("docs/src/content/docs"),
  ...files("docs/public"),
  ...files("src/pages"),
  ...files("src/components"),
  ...files("src/content/features"),
  ...files("src/content/compare"),
  join(root, "public/llms.txt"),
];

// What a reader would copy or act on, and what a page says about itself.
const rules = [
  [/ghcr\.io\/tachyon-cms\/tachyoncms:v(\d+\.\d+\.\d+)/g, "Docker image tag"],
  [/tachyon_(\d+\.\d+\.\d+)_/g, "release archive"],
  [/release download v(\d+\.\d+\.\d+)/g, "gh release download"],
  [/^description:.*TachyonCMS v(\d+\.\d+\.\d+)/gm, "page description naming the version"],
  [/with TachyonCMS v(\d+\.\d+\.\d+)/g, "\"with TachyonCMS vX\""],
  [/[Rr]eal (?:requests?|responses?|write)[^"]* TachyonCMS v(\d+\.\d+\.\d+)/g, "example caption"],
  [/The v(\d+\.\d+\.\d+) Docker image/g, "example caption"],
];

test(`pages that say what to install, or what the current release does, name v${current}`, () => {
  const stale = [];
  for (const file of sources) {
    const text = readFileSync(file, "utf8");
    for (const [re, what] of rules) {
      for (const m of text.matchAll(re)) {
        if (m[1] !== current) stale.push(`${file.slice(root.length)}: ${what} says ${m[1]}`);
      }
    }
  }
  assert.deepEqual(stale, [], `update these to ${current}`);
});
