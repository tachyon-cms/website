// Moves every style="" attribute in the built docs into a class, so the CSP needs no
// style-src-attr 'unsafe-inline'. Starlight writes style="" on its icons, the sidebar
// and the search dialog, and Expressive Code on every token of every code block.
//
//   node scripts/inline-styles.mjs <dist>
//
// Each distinct style becomes one class, and one <style> element, the same on every
// page so the CSP hashes it once, holds the rules. They are !important because an
// inline style beat every stylesheet rule, and the classes must too. Two rules stand
// in for selectors that looked for the attribute itself:
//
// - Expressive Code colours a token with span[style^='--']:not([class]); the token
//   classes get that colour rule.
// - Starlight hides the search shortcut with style="display: none" and shows it by
//   clearing style.display; it becomes the class sa-hide, and the same inline
//   script is changed here to remove the class instead.
//
// It also empties the 16 x 16 link icon Starlight inlines beside every heading (about
// 560 bytes each, 25 times on a long page); src/styles/brand.css draws it as a mask.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "parse5";

function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* htmlFiles(path);
    else if (entry.name.endsWith(".html")) yield path;
  }
}

function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.content?.childNodes ?? []) yield* elements(child);
  for (const child of node.childNodes ?? []) yield* elements(child);
}

const SHOW_SHORTCUT = "shortcut.style.display = '';";
const ANCHOR_PATH =
  "m12.11 15.39-3.88 3.88a2.52 2.52 0 0 1-3.5 0 2.47 2.47 0 0 1 0-3.5l3.88-3.88a1 1 0 1 0-1.42-1.42l-3.88 3.89a4.48 4.48 0 0 0 6.33 6.33l3.89-3.88a1 1 0 0 0-1.42-1.42m8.58-12.08a4.49 4.49 0 0 0-6.33 0l-3.89 3.88a1 1 0 1 0 1.42 1.42l3.88-3.88a2.52 2.52 0 0 1 3.5 0 2.47 2.47 0 0 1 0 3.5l-3.88 3.88a1 1 0 0 0 0 1.42 1 1 0 0 0 1.42 0l3.88-3.89a4.49 4.49 0 0 0 0-6.33M8.83 15.17a1 1 0 0 0 .71.29 1 1 0 0 0 .71-.29l4.92-4.92a1 1 0 1 0-1.42-1.42l-4.92 4.92a1 1 0 0 0 0 1.42";
const ANCHOR_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="${ANCHOR_PATH}"></path></svg>`;

/** The style values in one page, with where each sits and the element's class attribute. */
function styled(html) {
  const found = [];
  for (const el of elements(parse(html, { sourceCodeLocationInfo: true, scriptingEnabled: false }))) {
    const loc = el.sourceCodeLocation?.attrs;
    if (!loc?.style) continue;
    const style = el.attrs.find((a) => a.name === "style").value.trim();
    const cls = el.attrs.find((a) => a.name === "class");
    found.push({ style, at: loc.style, cls: cls && { value: cls.value, at: loc.class } });
  }
  return found;
}

/** Class names for a set of style values: sa-hide for the search shortcut, sa0, sa1... for the rest. */
export function classNames(values) {
  const names = new Map();
  let n = 0;
  for (const v of [...values].sort()) names.set(v, v === "display: none" ? "sa-hide" : `sa${n++}`);
  return names;
}

/** The one stylesheet every page carries. */
export function stylesheet(names) {
  const declarations = (v) => v.split(";").map((d) => d.trim()).filter(Boolean);
  const rule = (v) => declarations(v).map((d) => `${d} !important`).join(";");
  // A style that sets one of these, and only these, is a code token.
  const TOKEN = /^--0(bg|fs|fw|td)?$/;
  const tokens = [];
  for (const [v, c] of names) {
    const props = declarations(v).map((d) => d.split(":")[0].trim());
    if (!props.some((p) => /^--\d/.test(p))) continue;
    // A second theme (--1...) or a new token property would need rules of its own.
    const unknown = props.filter((p) => !TOKEN.test(p));
    if (unknown.length) throw new Error(`inline-styles: code token style ${v} sets ${unknown.join(", ")}, which nothing here restores`);
    tokens.push(`.${c}`);
  }
  // Expressive Code's own rule for its tokens, which looked for span[style^='--'].
  const restore =
    "color:var(--0,inherit);background-color:var(--0bg,transparent);font-style:var(--0fs,inherit);font-weight:var(--0fw,inherit);text-decoration:var(--0td,inherit)";
  return (
    [...names].map(([v, c]) => `.${c}{${rule(v)}}`).join("") +
    (tokens.length ? `.expressive-code .ec-line :is(${tokens.join(",")}){${restore}}` : "")
  );
}

/** The page with each style="" swapped for its class, the shared <style> in its head and no inline anchor icons. */
export function rewrite(html, names, css) {
  const edits = [];
  for (const { style, at, cls } of styled(html)) {
    const name = names.get(style);
    if (cls) {
      edits.push({ start: cls.at.startOffset, end: cls.at.endOffset, text: `class="${`${cls.value} ${name}`.trim()}"` });
      // The style attribute and the space before it go.
      edits.push({ start: at.startOffset - 1, end: at.endOffset, text: "" });
    } else {
      edits.push({ start: at.startOffset, end: at.endOffset, text: `class="${name}"` });
    }
  }
  edits.sort((a, b) => b.start - a.start);
  let out = html;
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  if (out.includes('<kbd class="sl-hidden md:sl-flex sa-hide"')) {
    if (!out.includes(SHOW_SHORTCUT)) throw new Error("Starlight's search shortcut script changed; update SHOW_SHORTCUT");
    out = out.replace(SHOW_SHORTCUT, () => "shortcut.classList.remove('sa-hide');");
  }
  out = out.replaceAll(`<span aria-hidden="true" class="sl-anchor-icon">${ANCHOR_SVG}</span>`, '<span aria-hidden="true" class="sl-anchor-icon"></span>');
  if (!out.includes("</head>")) throw new Error("no </head>");
  // A function, so a "$" in the CSS is never read as a replacement pattern.
  return out.replace("</head>", () => `<style>${css}</style></head>`);
}

function main(dist) {
  const files = [...htmlFiles(dist)];
  const pages = files.map((f) => [f, readFileSync(f, "utf8")]);
  const values = new Set(pages.flatMap(([, html]) => styled(html).map((s) => s.style)));
  const names = classNames(values);
  const css = stylesheet(names);
  let anchors = 0;
  for (const [file, html] of pages) {
    anchors += html.split('class="sl-anchor-icon"').length - 1;
    const out = rewrite(html, names, css);
    if (styled(out).length) throw new Error(`inline-styles: ${file} still has a style attribute`);
    if (out.includes(ANCHOR_PATH)) throw new Error(`inline-styles: ${file} has a heading link icon that changed shape; update ANCHOR_SVG`);
    writeFileSync(file, out);
  }
  console.log(`inline-styles: ${values.size} styles as classes in ${files.length} pages, ${anchors} heading icons as a mask`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2]);
