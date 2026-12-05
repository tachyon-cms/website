// Fails when a built page is missing what search engines, link previews and the
// privacy page count on.
//
//   node scripts/seo.mjs <site-dist> <docs-dist>
//
// On every page, on both hosts:
// - no <script src> from another origin: the privacy page says there's no third-party
//   script and no analytics, and this keeps it true. (Turnstile loads from signup.js
//   only once someone starts on the form, never from the HTML.)
// - a meta description of 50 to 160 characters, the most a search result shows.
// - an indexable page has a canonical URL, the full set of Open Graph and X card tags,
//   and JSON-LD that parses, with the structured data its kind of page needs.
// And every URL in each sitemap has a <lastmod>.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "parse5";

function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.content?.childNodes ?? []) yield* elements(child);
  for (const child of node.childNodes ?? []) yield* elements(child);
}
const attr = (el, name) => el.attrs.find((a) => a.name === name)?.value;
const text = (el) => el.childNodes.map((c) => c.value ?? "").join("");

/** The types of structured data a page at path must carry, beyond Organization and WebSite. */
export function required(host, path) {
  if (host === "docs") return path === "/" ? ["TechArticle"] : ["TechArticle", "BreadcrumbList"];
  if (path === "/") return ["SoftwareApplication"];
  if (/^\/blog\/[^/]+$/.test(path)) return ["BlogPosting", "BreadcrumbList"];
  if (/^\/(product|compare)\/[^/]+$/.test(path)) return ["BreadcrumbList"];
  return [];
}

const META = ["og:title", "og:description", "og:url", "og:image", "og:image:width", "og:image:height", "og:image:alt", "og:locale", "og:site_name"];
const TWITTER = ["twitter:card", "twitter:site", "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"];

/** Problems with one page's HTML. host is "site" or "docs"; path is its URL path. */
export function checkPage(html, host, path) {
  const problems = [];
  const els = [...elements(parse(html))];
  const meta = (key) => els.find((e) => e.tagName === "meta" && (attr(e, "name") === key || attr(e, "property") === key));
  for (const s of els.filter((e) => e.tagName === "script" && attr(e, "src"))) {
    const src = attr(s, "src");
    if (/^(https?:)?\/\//.test(src)) problems.push(`loads a third-party script: ${src}`);
  }
  const description = attr(meta("description") ?? { attrs: [] }, "content") ?? "";
  if (description.length < 50 || description.length > 160) problems.push(`meta description is ${description.length} characters, not 50 to 160`);
  if (/noindex/.test(attr(meta("robots") ?? { attrs: [] }, "content") ?? "")) return problems;

  if (!els.some((e) => e.tagName === "link" && attr(e, "rel") === "canonical")) problems.push("no canonical link");
  for (const key of [...META, ...TWITTER]) if (!attr(meta(key) ?? { attrs: [] }, "content")) problems.push(`no ${key}`);

  const types = [];
  for (const s of els.filter((e) => e.tagName === "script" && attr(e, "type") === "application/ld+json")) {
    let data;
    try {
      data = JSON.parse(text(s));
    } catch (e) {
      problems.push(`JSON-LD doesn't parse: ${e.message}`);
      continue;
    }
    for (const item of [data].flat()) {
      if (item["@context"] !== "https://schema.org" || !item["@type"]) problems.push(`JSON-LD item without @context or @type: ${JSON.stringify(item).slice(0, 80)}`);
      types.push(item["@type"]);
      if (item["@type"] === "BreadcrumbList" && !item.itemListElement?.every((e, i) => e.position === i + 1 && e.name && /^https:\/\//.test(e.item))) {
        problems.push("BreadcrumbList items need a position, a name and an absolute URL");
      }
    }
  }
  for (const type of ["Organization", "WebSite", ...required(host, path)]) if (!types.includes(type)) problems.push(`no ${type} JSON-LD`);
  return problems;
}

/** Sitemap URLs without a lastmod. */
export const undated = (xml) => [...xml.matchAll(/<url>(.*?)<\/url>/g)].filter(([, u]) => !u.includes("<lastmod>")).map(([, u]) => u.match(/<loc>([^<]+)/)?.[1]);

function main([siteDir, docsDir]) {
  if (!siteDir || !docsDir) {
    console.error("usage: node scripts/seo.mjs <site-dist> <docs-dist>");
    return 2;
  }
  let bad = 0;
  for (const [host, dir] of [["site", siteDir], ["docs", docsDir]]) {
    for (const e of readdirSync(dir, { withFileTypes: true, recursive: true })) {
      const file = join(e.parentPath, e.name);
      if (e.isFile() && e.name.endsWith(".html")) {
        // The URL the file is served at: about.html and about/index.html are /about.
        const path = "/" + relative(dir, file).replace(/(\/?index)?\.html$/, "");
        for (const p of checkPage(readFileSync(file, "utf8"), host, path)) {
          bad++;
          console.log(`${relative(".", file)}: ${p}`);
        }
      } else if (e.isFile() && /^sitemap-\d+\.xml$/.test(e.name)) {
        for (const loc of undated(readFileSync(file, "utf8"))) {
          bad++;
          console.log(`${relative(".", file)}: ${loc} has no lastmod`);
        }
      }
    }
  }
  if (bad) {
    console.log(`\n${bad} problem(s).`);
    return 1;
  }
  console.log("Every page has its metadata, and every sitemap URL a date.");
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main(process.argv.slice(2));
