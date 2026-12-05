// Draws the TachyonCMS mark and logo and writes them to public/:
//
//   node brand/build.mjs [outDir]    (outDir defaults to public/)
//
// The mark is "slipstream": three forward-leaning strokes that brighten left to
// right, then a point lands. src/components/Mark.astro draws the same geometry
// inline, so keep the two in step. The wordmark is "TachyonCMS" in
// Inter 600, converted to outlines so the SVG needs no font. Colours are
// presentation attributes, never <style> or style="", because the CSP refuses both.
//
// Run as a script, it also renders the avatar and social preview PNGs from
// brand/card.html with Playwright, and the PNG icons and favicon.ico. Those aren't byte-stable across machines, so
// scripts/brand.test.mjs checks only their sizes.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import * as fontkit from "fontkit";
import { optimize } from "svgo";

const require = createRequire(import.meta.url);
const tokens = readFileSync(new URL("../src/brand/tokens.css", import.meta.url), "utf8");
const token = (name) => tokens.match(new RegExp(`--c-${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
const c = { bg: token("bg"), text: token("text"), blue: token("blue"), point: token("blue-soft") };

// On a 64-unit grid.
const MARK =
  `<g fill="none" stroke="${c.blue}" stroke-width="6" stroke-linecap="round">` +
  `<path d="M10 50 L22 14" opacity=".35"/><path d="M24 50 L36 14" opacity=".65"/><path d="M38 50 L50 14"/>` +
  `</g><circle cx="54" cy="50" r="5" fill="${c.point}"/>`;

// fontkit lays the text out with Inter's own kerning; each glyph's outline is then
// flipped (fonts draw y-up) and placed on the baseline. Tracking matches the header.
// The path is written by hand, not with fontkit's toSVG(), which rounds every
// coordinate to two decimals; svgo does the one rounding, below.
const SVG_COMMANDS = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };
const font = fontkit.openSync(require.resolve("@fontsource/inter/files/inter-latin-600-normal.woff2"));
function wordmark(text, x, baseline, fontSize, tracking) {
  const scale = fontSize / font.unitsPerEm;
  const run = font.layout(text);
  let d = "";
  run.glyphs.forEach((glyph, i) => {
    for (const { command, args } of glyph.path.commands) {
      const points = args.map((v, j) => (j % 2 ? baseline - v * scale : x + v * scale));
      d += SVG_COMMANDS[command] + points.join(" ");
    }
    x += run.positions[i].xAdvance * scale + tracking * fontSize;
  });
  return { d, width: x - tracking * fontSize };
}

// Three decimals on a 64-unit grid is 1/1000 of the mark's height, so curves stay
// smooth even at 512 px. Coarser rounding snaps control points and facets the curves.
function svg(width, height, body) {
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${body}</svg>`;
  return optimize(raw, { multipass: true, floatPrecision: 3, plugins: ["preset-default"] }).data + "\n";
}

// The header sets the mark at 26 px beside 17 px text with a 10 px gap; this is the
// same lockup scaled to the 64-unit mark, with the cap height centred on the strokes.
const fontSize = (64 * 17) / 26;
const capHeight = (fontSize * font.capHeight) / font.unitsPerEm;
const word = wordmark("TachyonCMS", 64 + (64 * 10) / 26, 32 + capHeight / 2, fontSize, -0.02);
const logoWidth = Math.ceil(word.width + 2);

export function build(dir) {
  mkdirSync(join(dir, "brand"), { recursive: true });
  writeFileSync(join(dir, "brand/mark.svg"), svg(64, 64, MARK));
  writeFileSync(join(dir, "brand/logo.svg"), svg(logoWidth, 64, `${MARK}<path fill="${c.text}" d="${word.d}"/>`));
  // Browser tabs can be light or dark, so the favicon carries its own dark tile.
  writeFileSync(join(dir, "favicon.svg"), svg(64, 64, `<rect width="64" height="64" rx="14" fill="${c.bg}"/>${MARK}`));
}

// favicon.ico: 16, 32 and 48 px PNGs in one file, for whatever still asks for /favicon.ico.
export function ico(pngs, sizes) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach((png, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(sizes[i], e);
    header.writeUInt8(sizes[i], e + 1);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(png.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...pngs]);
}

async function renderPngs(dir) {
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  const card = new URL("card.html", import.meta.url).href;
  const shots = [
    ["avatar", 512, 512, "brand/avatar-512.png"],
    ["avatar", 1024, 1024, "brand/avatar-1024.png"],
    ["social", 1200, 630, "brand/social-preview.png"],
  ];
  // The mark on a square of the background, edge to edge: phones and the web manifest
  // round the corners themselves. The mark keeps a fifth of the side clear all round,
  // inside the safe zone of a maskable icon.
  const markSvg = readFileSync(join(dir, "brand/mark.svg"), "utf8");
  const tile = (size, pad) =>
    `<!doctype html><style>*{margin:0}html,body{width:${size}px;height:${size}px;background:${c.bg};overflow:hidden}` +
    `body{display:grid;place-items:center;padding:${pad}%;box-sizing:border-box}svg{width:100%;height:auto}</style>${markSvg}`;
  const favicon = readFileSync(join(dir, "favicon.svg"), "utf8");
  const raster = async (html, width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    const png = await page.screenshot({ type: "png", omitBackground: true });
    await page.close();
    return png;
  };
  try {
    for (const [kind, width, height, file] of shots) {
      const page = await browser.newPage({ viewport: { width, height } });
      await page.goto(`${card}#${kind}`);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(dir, file) });
      await page.close();
    }
    writeFileSync(join(dir, "apple-touch-icon.png"), await raster(tile(180, 14), 180, 180));
    writeFileSync(join(dir, "icon-192.png"), await raster(tile(192, 20), 192, 192));
    writeFileSync(join(dir, "icon-512.png"), await raster(tile(512, 20), 512, 512));
    const sizes = [16, 32, 48];
    const pngs = [];
    for (const s of sizes) {
      pngs.push(await raster(`<!doctype html><style>*{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${favicon}`, s, s));
    }
    writeFileSync(join(dir, "favicon.ico"), ico(pngs, sizes));
  } finally {
    await browser.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? fileURLToPath(new URL("../public", import.meta.url));
  build(dir);
  await renderPngs(dir);
}
