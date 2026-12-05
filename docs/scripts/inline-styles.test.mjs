import { test } from "node:test";
import assert from "node:assert/strict";
import { classNames, rewrite, stylesheet } from "./inline-styles.mjs";

const page = (body) => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;

test("each style attribute becomes a class, merged into any class already there", () => {
  const html = page(`<a style="--depth: 0;" href="/">x</a><svg class="i" style="--sl-icon-size: 1em;"></svg><span style="--0:#9A9CA3">{</span>`);
  const names = classNames(["--depth: 0;", "--sl-icon-size: 1em;", "--0:#9A9CA3"]);
  const out = rewrite(html, names, stylesheet(names));
  assert.doesNotMatch(out, /style="/);
  assert.match(out, /<a class="sa\d+" href="\/">/);
  assert.match(out, /<svg class="i sa\d+">/);
  assert.match(out, /<style>.*\{--depth: 0 !important\}.*<\/style><\/head>/);
});

test("code tokens keep their colour, and the search shortcut is shown by removing its class", () => {
  const names = classNames(["--0:#9A9CA3", "display: none"]);
  const css = stylesheet(names);
  assert.match(css, /\.expressive-code \.ec-line :is\(\.sa0\)\{color:var\(--0,inherit\);background-color:var\(--0bg,transparent\);font-style:var\(--0fs,inherit\);font-weight:var\(--0fw,inherit\)/);
  assert.match(css, /\.sa-hide\{display: none !important\}/);
  const html = page(`<kbd class="sl-hidden md:sl-flex" style="display: none"></kbd><script>shortcut.style.display = '';</script>`);
  const out = rewrite(html, names, css);
  assert.match(out, /<kbd class="sl-hidden md:sl-flex sa-hide">/);
  assert.match(out, /shortcut\.classList\.remove\('sa-hide'\);/);
});

test("a changed shortcut script fails instead of leaving the shortcut hidden for good", () => {
  const names = classNames(["display: none"]);
  const html = page(`<kbd class="sl-hidden md:sl-flex" style="display: none"></kbd><script>shortcut.hidden = false;</script>`);
  assert.throws(() => rewrite(html, names, stylesheet(names)), /search shortcut script changed/);
});

test("italic and bold tokens keep their style; an unknown token property fails the build", () => {
  const css = stylesheet(classNames(["--0:#9A9CA3;--0fs:italic", "--0:#fff;--0fw:bold"]));
  assert.match(css, /:is\(\.sa0,\.sa1\)/);
  assert.throws(() => stylesheet(classNames(["--0:#fff;--1:#000"])), /sets --1, which nothing here restores/);
});

test("a $ in the stylesheet goes in as written", () => {
  const out = rewrite(page(""), new Map(), ".x{content:'$&'}");
  assert.match(out, /<style>\.x\{content:'\$&'\}<\/style><\/head>/);
});
