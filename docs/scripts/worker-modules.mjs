// The docs' own modules the Worker loads: what worker.js imports from beside it, and
// what those import in turn, as paths relative to docs/. The preview deploy copies
// these next to main's worker.js.
//
//   node docs/scripts/worker-modules.mjs   # one path per line
//
// shortcut: reads import specifiers with a regex, which misses a computed import() and
// also counts an import written in a comment or a string; the test checks the list
// against the bundler's, so either fails there.

import { readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const docs = fileURLToPath(new URL("../", import.meta.url));
// `from "./x.mjs"`, `import "./x.mjs"` and `import("./x.mjs")`, in either quote.
const SPECIFIER = /\b(?:from|import)\s*\(?\s*(["'])(\.{1,2}\/[^"'\n]+)\1/g;

/** Every local .mjs or .js module reachable from entry, relative to dir, sorted. */
export function localModules(entry = "worker.js", dir = docs) {
  const found = new Set();
  const visit = (file) => {
    for (const [, , spec] of readFileSync(join(dir, file), "utf8").matchAll(SPECIFIER)) {
      // ./dist/_headers and other assets come with the build, not from here.
      if (!/\.m?js$/.test(spec)) continue;
      const path = normalize(join(dirname(file), spec));
      if (found.has(path)) continue;
      found.add(path);
      visit(path);
    }
  };
  visit(entry);
  return [...found].sort();
}

if (import.meta.url === `file://${process.argv[1]}`) for (const m of localModules()) console.log(m);
