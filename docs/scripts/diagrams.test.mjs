// Every diagram source has a render that matches it, and every render is safe to serve
// as an <img> under the docs CSP, in colours that pass contrast.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { mermaidConfig, mermaidVersion, outDir, palette, problems, sourceDir, stamp } from "./diagrams.mjs";

const sources = readdirSync(sourceDir).filter((f) => f.endsWith(".mmd"));
const renders = readdirSync(outDir).filter((f) => f.endsWith(".svg"));

test("every diagram source has a render, and every render a source", () => {
  assert.deepEqual(renders.map((f) => basename(f, ".svg")).sort(), sources.map((f) => basename(f, ".mmd")).sort());
});

for (const f of sources) {
  const name = basename(f, ".mmd");
  const svg = readFileSync(join(outDir, `${name}.svg`), "utf8");

  test(`${name}.svg was rendered from the current ${f} (npm run diagrams)`, () => {
    assert.ok(svg.startsWith(stamp(readFileSync(join(sourceDir, f), "utf8"))), "stale render");
  });

  test(`${name}.svg has no script, style, foreignObject or outside link`, () => {
    assert.deepEqual(problems(svg), []);
  });

  test(`${name}.svg says its own size, so the page reserves the space`, () => {
    assert.match(svg, /<svg width="\d+" height="\d+"/);
  });

  test(`${name}.svg uses only brand colours`, () => {
    const allowed = new Set([...Object.values(palette()), "none", "currentColor"]);
    const used = [...svg.matchAll(/\s(?:fill|stroke|color|stop-color)="([^"]+)"/g)].map((m) => m[1].toLowerCase());
    assert.deepEqual([...new Set(used.filter((c) => !allowed.has(c) && !c.startsWith("url(#")))], []);
  });

  test(`${name}.svg paints its text and borders, not the <img> default black`, () => {
    const used = new Set([...svg.matchAll(/\s(?:fill|stroke)="([^"]+)"/g)].map((m) => m[1].toLowerCase()));
    const { text, blue } = palette();
    assert.ok(used.has(text) && used.has(blue), `missing ${[text, blue].filter((c) => !used.has(c)).join(" and ")}`);
  });
}

test("the checks catch what they are for", () => {
  assert.deepEqual(problems('<svg><style>a{}</style></svg>'), ["a <style> element"]);
  assert.deepEqual(problems('<svg><g style="fill:red"/></svg>'), ["a style attribute"]);
  assert.deepEqual(problems("<svg><foreignObject/></svg>"), ["a <foreignObject>"]);
  assert.deepEqual(problems('<svg><image href="https://example.com/a.png"/></svg>'), ["an external href https://example.com/a.png"]);
  assert.deepEqual(problems('<svg><use href="#a"/></svg>'), []);
  assert.deepEqual(problems("<svg><image href='https://example.com/a.png'/></svg>"), ["an external href https://example.com/a.png"]);
});

test("the stamp changes with the source", () => {
  assert.notEqual(stamp("flowchart TB\n a"), stamp("flowchart TB\n b"));
});

test("the stamp changes with the Mermaid version and the config, so either makes a render stale", () => {
  const source = "flowchart TB\n a";
  const [version, config] = [mermaidVersion(), mermaidConfig()];
  assert.equal(stamp(source), stamp(source, version, config));
  assert.notEqual(stamp(source, version, config), stamp(source, `${version}-next`, config));
  const recoloured = { ...config, themeVariables: { ...config.themeVariables, primaryColor: "#000001" } };
  assert.notEqual(stamp(source, version, config), stamp(source, version, recoloured));
});
