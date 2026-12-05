import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPage, undated } from "./seo.mjs";

const desc = "A description long enough to show in a search result, and short enough not to be cut off there.";
const tags = [
  ...["og:title", "og:description", "og:url", "og:image", "og:image:width", "og:image:height", "og:image:alt", "og:locale", "og:site_name"].map((p) => `<meta property="${p}" content="x">`),
  ...["twitter:card", "twitter:site", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"].map((n) => `<meta name="${n}" content="x">`),
].join("");
const ld = (types) => `<script type="application/ld+json">${JSON.stringify(types.map((t) => ({ "@context": "https://schema.org", "@type": t })))}</script>`;
const page = (head) => `<!doctype html><html><head><meta name="description" content="${desc}"><link rel="canonical" href="https://tachyoncms.com/x">${head}</head><body></body></html>`;

test("a complete page passes", () => {
  assert.deepEqual(checkPage(page(tags + ld(["Organization", "WebSite"])), "site", "/faq"), []);
});

test("a third-party script fails, even on a noindex page", () => {
  const html = `<html><head><meta name="description" content="${desc}"><meta name="robots" content="noindex"><script src="https://static.example.com/beacon.js"></script></head></html>`;
  assert.deepEqual(checkPage(html, "site", "/404"), ["loads a third-party script: https://static.example.com/beacon.js"]);
});

test("missing X tags and a post without BlogPosting fail", () => {
  const problems = checkPage(page(ld(["Organization", "WebSite"])), "site", "/blog/v0-4-0");
  assert.ok(problems.includes("no twitter:image:alt"));
  assert.ok(problems.includes("no BlogPosting JSON-LD"));
  assert.ok(problems.includes("no BreadcrumbList JSON-LD"));
});

test("JSON-LD that doesn't parse fails", () => {
  assert.match(checkPage(page(tags + '<script type="application/ld+json">{nope</script>'), "site", "/faq").join("\n"), /doesn't parse/);
});

test("a sitemap URL without lastmod is reported", () => {
  assert.deepEqual(undated("<url><loc>https://a/x</loc><lastmod>2026-12-05</lastmod></url><url><loc>https://a/y</loc></url>"), ["https://a/y"]);
});
