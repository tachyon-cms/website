import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { addLastmod, candidates, datedBy, datedIndex } from "./sitemap-lastmod.mjs";

const root = new URL("../", import.meta.url);
const first = (dir, path) => candidates(path).find((f) => existsSync(new URL(f, new URL(dir, root))));

test("every kind of page maps to the file it's built from", () => {
  assert.equal(first("./", "/"), "src/pages/index.astro");
  assert.equal(first("./", "/blog/v0-4-0"), "src/content/blog/v0-4-0.md");
  assert.equal(first("./", "/compare/strapi"), "src/content/compare/strapi.md");
  assert.equal(first("./", "/product/access-control"), "src/content/features/access-control.md");
  assert.equal(first("./", "/why"), "src/content/features/why.md");
  assert.equal(first("./", "/releases"), "src/data/releases.snapshot.json");
  assert.equal(first("./", "/compare"), "src/pages/compare/index.astro");
  assert.equal(first("docs/", "/"), "src/content/docs/index.md");
  assert.equal(first("docs/", "/reference"), "src/content/docs/reference/index.md");
  assert.equal(first("docs/", "/reference/http-api/auth"), "src/content/docs/reference/http-api/auth.md");
});

test("addLastmod dates what it can and leaves the rest alone", () => {
  const xml = "<urlset><url><loc>https://tachyoncms.com/faq</loc></url><url><loc>https://tachyoncms.com/x</loc></url></urlset>";
  const out = addLastmod(xml, (p) => (p === "/faq" ? "2026-11-25" : undefined));
  assert.equal(out, "<urlset><url><loc>https://tachyoncms.com/faq</loc><lastmod>2026-11-25</lastmod></url><url><loc>https://tachyoncms.com/x</loc></url></urlset>");
  assert.equal(addLastmod(out, () => "2026-11-26").match(/<lastmod>/g).length, 2, "never a second lastmod");
});

test("the index carries the newest date of each sitemap it lists", () => {
  const xml = "<sitemapindex><sitemap><loc>https://tachyoncms.com/sitemap-0.xml</loc></sitemap></sitemapindex>";
  assert.equal(
    datedIndex(xml, (name) => (name === "sitemap-0.xml" ? "2026-12-05" : undefined)),
    "<sitemapindex><sitemap><loc>https://tachyoncms.com/sitemap-0.xml</loc><lastmod>2026-12-05</lastmod></sitemap></sitemapindex>",
  );
});

test("a page not committed yet is dated today locally, and left undated in CI", () => {
  assert.equal(datedBy("2026-12-01", "", false, "2026-12-05"), "2026-12-01");
  assert.equal(datedBy("", "?? src/pages/new.astro", false, "2026-12-05"), "2026-12-05");
  assert.equal(datedBy("", "A  src/pages/new.astro", false, "2026-12-05"), "2026-12-05");
  assert.equal(datedBy("", "?? src/pages/new.astro", true, "2026-12-05"), undefined);
  assert.equal(datedBy("", "", false, "2026-12-05"), undefined);
});
