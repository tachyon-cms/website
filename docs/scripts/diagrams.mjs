// Renders every docs/diagrams/*.mmd to docs/src/assets/diagrams/*.svg.
//
//   npm run diagrams            render the ones whose source changed
//   npm run diagrams -- --all   render every one
//   node scripts/diagrams.mjs --check   fail if any render is missing or stale (the docs build runs this)
//
// Mermaid draws each diagram in a headless Chromium (Playwright's), in the brand
// colours, with plain SVG text rather than HTML labels. SVGO then moves Mermaid's
// <style> rules onto the elements as presentation attributes, so the file has no
// <style>, no style="" and no <foreignObject>. Pages show it as an <img>, which runs
// no script and needs nothing from the CSP that img-src 'self' doesn't already allow.
//
// The first line of each SVG is a comment holding the SHA-256 of its source, the Mermaid
// version and the config it was drawn with, so a new Mermaid or a brand colour change
// counts as stale too, and
// diagrams.test.mjs can tell a stale render from a fresh one without rendering again
// (Linux and macOS measure text differently, so a byte diff would never settle).

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { optimize } from "svgo";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const sourceDir = join(root, "docs/diagrams");
export const outDir = join(root, "docs/src/assets/diagrams");

/** The brand tokens, as the hex values in src/brand/tokens.css. */
export function tokens() {
  const css = readFileSync(join(root, "src/brand/tokens.css"), "utf8");
  const body = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
  return Object.fromEntries([...body.matchAll(/(--c-[\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2].toLowerCase()]));
}

/** The only colours a diagram may use: text and lines that pass contrast.test.mjs on the two surfaces. */
export function palette() {
  const t = tokens();
  return {
    bg: t["--c-bg"],
    panel: t["--c-panel"],
    line: t["--c-line-2"],
    text: t["--c-text"],
    muted: t["--c-muted"],
    blue: t["--c-blue"],
    blueSoft: t["--c-blue-soft"],
    blueDeep: t["--c-blue-deep"],
    warn: t["--c-warn"],
  };
}

export const mermaidVersion = () => JSON.parse(readFileSync(join(root, "node_modules/mermaid/package.json"), "utf8")).version;
export const hashOf = (source, version = mermaidVersion(), config = mermaidConfig()) =>
  createHash("sha256").update(JSON.stringify([source, version, config])).digest("hex");
export const stamp = (source, version, config) => `<!-- source sha256 ${hashOf(source, version, config)} -->`;

/** Everything a diagram file must not hold, as a list of problems. */
export function problems(svg) {
  const found = [];
  if (/<script\b/i.test(svg)) found.push("a <script>");
  if (/<style\b/i.test(svg)) found.push("a <style> element");
  if (/\sstyle\s*=/i.test(svg)) found.push("a style attribute");
  if (/<foreignObject\b/i.test(svg)) found.push("a <foreignObject>");
  if (/\son[a-z]+\s*=/i.test(svg)) found.push("an event handler");
  for (const [, , href] of svg.matchAll(/\s(?:xlink:)?href\s*=\s*(["'])(.*?)\1/gi)) {
    if (!href.startsWith("#")) found.push(`an external href ${href}`);
  }
  if (/url\((?!#)/i.test(svg)) found.push("a url() outside the file");
  return found;
}

export function mermaidConfig() {
  const c = palette();
  return {
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    htmlLabels: false,
    flowchart: { htmlLabels: false, curve: "basis", padding: 12 },
    fontFamily: "Inter, system-ui, sans-serif",
    themeVariables: {
      darkMode: true,
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "15px",
      background: c.bg,
      primaryColor: c.panel,
      primaryTextColor: c.text,
      primaryBorderColor: c.blue,
      secondaryColor: c.panel,
      secondaryTextColor: c.text,
      secondaryBorderColor: c.line,
      tertiaryColor: c.bg,
      tertiaryTextColor: c.text,
      tertiaryBorderColor: c.line,
      lineColor: c.muted,
      textColor: c.text,
      mainBkg: c.panel,
      nodeBorder: c.blue,
      clusterBkg: c.bg,
      clusterBorder: c.line,
      titleColor: c.text,
      edgeLabelBackground: c.bg,
      labelTextColor: c.text,
      actorBkg: c.panel,
      actorBorder: c.blue,
      actorTextColor: c.text,
      actorLineColor: c.line,
      signalColor: c.muted,
      signalTextColor: c.text,
      noteBkgColor: c.blueDeep,
      noteBorderColor: c.blue,
      noteTextColor: c.text,
      labelBoxBkgColor: c.panel,
      labelBoxBorderColor: c.line,
      stateBkg: c.panel,
      stateBorder: c.blue,
      transitionColor: c.muted,
      transitionLabelColor: c.text,
      compositeBackground: c.bg,
      altBackground: c.bg,
    },
  };
}

/** Mermaid's SVG with its styles moved onto the elements, then stamped with its source. */
export function clean(svg, source) {
  const { data } = optimize(svg, {
    multipass: true,
    plugins: [
      // Every rule onto the elements it matches, even rules that match many.
      { name: "inlineStyles", params: { onlyMatchedOnce: false, removeMatchedSelectors: true } },
      { name: "preset-default", params: { overrides: { inlineStyles: false, cleanupIds: false } } },
      "convertStyleToAttrs",
      // Anything left in <style> matched nothing (hover rules, animations): drop it.
      "removeStyleElement",
      { name: "removeAttrs", params: { attrs: ["class", "data-.*", "aria-roledescription"] } },
    ],
  });
  // A declaration convertStyleToAttrs couldn't express as an attribute stays as style="".
  // None of Mermaid's are needed for the drawing (max-width and the like), so they go.
  // Mermaid sets edge label backgrounds half see-through; on the docs they sit on solid --c-bg.
  let out = data.replace(/\sstyle="[^"]*"/g, "").replace(/\sopacity="\.5"/g, "");
  // Mermaid sizes the root to 100%; an <img> needs the drawing's own size to reserve space.
  const [, , w, h] = out.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  out = out.replace(/<svg([^>]*?)\swidth="[^"]*"/, "<svg$1").replace("<svg", `<svg width="${Math.ceil(w)}" height="${Math.ceil(h)}"`);
  return `${stamp(source)}\n${out}\n`;
}

async function main(args) {
  const all = args.includes("--all");
  const { chromium } = await import("@playwright/test");
  const sources = readdirSync(sourceDir).filter((f) => f.endsWith(".mmd")).sort();
  mkdirSync(outDir, { recursive: true });
  const todo = sources.filter((f) => {
    const out = join(outDir, basename(f, ".mmd") + ".svg");
    const source = readFileSync(join(sourceDir, f), "utf8");
    return all || !existsSync(out) || !readFileSync(out, "utf8").startsWith(stamp(source));
  });
  if (args.includes("--check")) {
    for (const f of todo) console.error(`diagrams: ${basename(f, ".mmd")}.svg is missing or out of date; run npm -w docs run diagrams`);
    return todo.length ? 1 : 0;
  }
  if (!todo.length) {
    console.log(`diagrams: all ${sources.length} up to date`);
    return 0;
  }
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const font = readFileSync(join(root, "node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2")).toString("base64");
    await page.setContent(
      `<!doctype html><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format("woff2")}</style><div id="out"></div>`,
    );
    await page.addScriptTag({ path: join(root, "node_modules/mermaid/dist/mermaid.min.js") });
    await page.evaluate(() => document.fonts.load("15px Inter"));
    await page.evaluate((config) => window.mermaid.initialize(config), mermaidConfig());
    let failed = 0;
    for (const f of todo) {
      const source = readFileSync(join(sourceDir, f), "utf8");
      const name = basename(f, ".mmd");
      const svg = await page.evaluate(async ([id, text]) => {
        // Mermaid 13 draws with presentation attributes that read CSS variables set in the
        // root's style="". An <img> keeps neither, so each var() is resolved here: colours
        // to the hex of the pixel they paint, the rest to their computed value. The root
        // style then goes, before SVGO, whose convertStyleToAttrs stalls on its color(from ...).
        const out = document.getElementById("out");
        out.innerHTML = (await window.mermaid.render(id, text)).svg;
        const root = out.querySelector("svg");
        const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const hex = (colour) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = colour;
          ctx.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
          if (a !== 255) throw new Error(`${id}: ${colour} is not opaque`);
          return `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
        };
        const colours = new Set(["fill", "stroke", "color", "stop-color"]);
        for (const el of [root, ...root.querySelectorAll("*")]) {
          for (const { name, value } of [...el.attributes]) {
            // The root's style="" holds the variables everything else reads; it goes last.
            if (name === "style" || !value.includes("var(")) continue;
            const computed = getComputedStyle(el).getPropertyValue(name).trim();
            if (!computed) throw new Error(`${id}: ${name}="${value}" resolves to nothing`);
            el.setAttribute(name, colours.has(name) && computed !== "none" ? hex(computed) : computed);
          }
        }
        root.removeAttribute("style");
        return root.outerHTML;
      }, [`d-${name}`, source]);
      const out = clean(svg, source);
      const bad = problems(out);
      if (bad.length) {
        failed++;
        console.error(`diagrams: ${name}.svg still has ${bad.join(", ")}`);
        continue;
      }
      writeFileSync(join(outDir, `${name}.svg`), out);
      console.log(`diagrams: ${name}.svg (${out.length} bytes)`);
    }
    return failed ? 1 : 0;
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = await main(process.argv.slice(2));
