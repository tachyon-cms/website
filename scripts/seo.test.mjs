import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPage, relativeInFeed, sitemapUrls, undated } from "./seo.mjs";

const desc = "A description long enough to show in a search result, and short enough not to be cut off there.";
const tags = [
  ...["og:title", "og:description", "og:url", "og:image", "og:image:width", "og:image:height", "og:image:alt", "og:locale", "og:site_name"].map((p) => `<meta property="${p}" content="${p === "og:image" ? "https://tachyoncms.com/card.png" : "x"}">`),
  ...["twitter:card", "twitter:site", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"].map((n) => `<meta name="${n}" content="${n === "twitter:image" ? "https://tachyoncms.com/card.png" : "x"}">`),
].join("");
const ld = (types) => `<script type="application/ld+json">${JSON.stringify(types.map((t) => ({ "@context": "https://schema.org", "@type": t })))}</script>`;
const page = (head, canonical = "https://tachyoncms.com/faq") =>
  `<!doctype html><html><head><meta name="description" content="${desc}"><link rel="canonical" href="${canonical}">${head}</head><body></body></html>`;

test("a complete page passes", () => {
  assert.deepEqual(checkPage(page(tags + ld(["Organization", "WebSite"])), "site", "/faq"), []);
});

test("a third-party script fails, even on a noindex page", () => {
  const html = `<html><head><meta name="description" content="${desc}"><meta name="robots" content="noindex"><script src="https://static.example.com/beacon.js"></script></head></html>`;
  assert.deepEqual(checkPage(html, "site", "/404"), ["loads a third-party script: https://static.example.com/beacon.js"]);
});

test("missing X tags and a post without BlogPosting fail", () => {
  const problems = checkPage(page(ld(["Organization", "WebSite"]), "https://tachyoncms.com/blog/v0-4-0"), "site", "/blog/v0-4-0");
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

test("a canonical pointing anywhere but the page itself fails", () => {
  assert.deepEqual(checkPage(page(tags + ld(["Organization", "WebSite"]), "https://tachyoncms.com/"), "site", "/faq"), [
    "canonical is https://tachyoncms.com/, not https://tachyoncms.com/faq",
  ]);
});

test("a noindex page outside the allowed list fails", () => {
  const html = `<html><head><meta name="description" content="${desc}"><meta name="robots" content="noindex"></head></html>`;
  assert.deepEqual(checkPage(html, "site", "/404"), []);
  assert.deepEqual(checkPage(html, "site", "/pricing"), ["is noindex, and isn't one of the pages allowed to be"]);
});

test("a social image off our hosts fails", () => {
  const html = page(tags.replace('property="og:image" content="https://tachyoncms.com/card.png"', 'property="og:image" content="/brand/x.png"') + ld(["Organization", "WebSite"]));
  assert.ok(checkPage(html, "site", "/faq").includes("og:image isn't an absolute URL on our hosts: /brand/x.png"));
});

test("sitemaps parse across line breaks", () => {
  const xml = "<urlset>\n  <url>\n    <loc>https://a/x</loc>\n    <lastmod>2026-12-05</lastmod>\n  </url>\n  <url>\n    <loc>https://a/y</loc>\n  </url>\n</urlset>";
  assert.equal(sitemapUrls(xml).length, 2);
  assert.deepEqual(undated(xml), ["https://a/y"]);
});

test("a feed with a relative link, image or srcset candidate fails", () => {
  const xml = "<content:encoded>&lt;a href=&quot;/blog&quot;&gt;&lt;source srcset=&quot;https://tachyoncms.com/a.avif 680w, /b.avif 1000w&quot;&gt;&lt;img src=&quot;https://tachyoncms.com/c.png&quot;&gt;</content:encoded>";
  assert.deepEqual(relativeInFeed(xml), ['href="/blog"', 'srcset="/b.avif"']);
});
