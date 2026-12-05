import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
// esbuild comes with wrangler and Astro; it's what wrangler bundles the Worker with.
import { build } from "esbuild";
import { parse } from "yaml";
import { localModules } from "./worker-modules.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("single-quoted and nested imports are found, wherever the module sits", () => {
  const dir = mkdtempSync(join(tmpdir(), "worker-modules-"));
  mkdirSync(join(dir, "lib"));
  const files = {
    "worker.js": `import headersText from "./dist/_headers";\nimport { a } from './a.mjs';\nexport default { a };`,
    "a.mjs": `import { b } from "./lib/b.mjs";\nexport const a = b;`,
    "lib/b.mjs": `export { c as b } from '../c.mjs';`,
    "c.mjs": `import "./a.mjs";\nexport const c = 1;`,
  };
  for (const [name, code] of Object.entries(files)) writeFileSync(join(dir, name), code);
  assert.deepEqual(localModules("worker.js", dir), ["a.mjs", "c.mjs", "lib/b.mjs"]);
});

// The preview deploy's own copy step, run as the workflow runs it.
function copyStep() {
  const wf = parse(readFileSync(join(root, ".github/workflows/preview-docs.yml"), "utf8"));
  return wf.jobs.upload.steps.find((s) => s.name === "Take the Worker and its config from main").run;
}

test("the preview deploy copies exactly the modules the bundled Worker loads", async () => {
  const preview = mkdtempSync(join(tmpdir(), "preview-"));
  execFileSync("bash", ["-e", "-c", copyStep()], { cwd: root, env: { ...process.env, PREVIEW: preview, GITHUB_OUTPUT: join(preview, "out") } });
  const copied = readdirSync(preview, { recursive: true }).filter((f) => /\.m?js$/.test(f) && f !== "worker.js").sort();

  const { metafile } = await build({
    entryPoints: [join(root, "docs/worker.js")],
    bundle: true,
    write: false,
    format: "esm",
    metafile: true,
    external: ["./dist/*"],
  });
  const loaded = Object.keys(metafile.inputs)
    .map((f) => relative("docs", relative(root, join(process.cwd(), f))))
    .filter((f) => f !== "worker.js")
    .sort();
  assert.ok(loaded.length > 0);
  assert.deepEqual(copied, loaded);
});
