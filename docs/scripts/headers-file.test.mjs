import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyHeaders, parseHeaders } from "../headers-file.mjs";

const rules = parseHeaders(readFileSync(new URL("../../headers.base", import.meta.url), "utf8"));
const on = (path, start = {}) => Object.fromEntries(applyHeaders(rules, path, new Headers(start)));

test("every path gets the security headers, over what the asset carried", () => {
  const h = on("/install", { "x-frame-options": "SAMEORIGIN" });
  assert.equal(h["x-frame-options"], "DENY");
  assert.equal(h["cross-origin-resource-policy"], "same-origin");
  assert.match(h["strict-transport-security"], /max-age=63072000/);
});

test("a narrower rule drops a header and sets its own instead of joining it", () => {
  assert.equal(on("/media/blog/v0-4-0/card.png")["cross-origin-resource-policy"], "cross-origin");
  assert.equal(on("/pagefind/fragment/en_1.pf_fragment")["cache-control"], "public, max-age=31536000, immutable");
  assert.equal(on("/pagefind/pagefind-entry.json")["cache-control"], "public, max-age=3600, stale-while-revalidate=86400");
});

test("an exact path matches only itself", () => {
  assert.match(on("/").link, /rel="describedby"/);
  assert.equal(on("/install").link, undefined);
});

test("a repeated header from two rules is joined", () => {
  const two = parseHeaders("/*\n  Vary: A\n\n/x\n  Vary: B\n");
  assert.equal(applyHeaders(two, "/x", new Headers()).get("vary"), "A, B");
});
