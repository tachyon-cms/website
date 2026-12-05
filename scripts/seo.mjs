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
// Only the pages listed in NOINDEX may opt out of search, and they skip the rest.
// Each host's sitemap lists at least one URL, every one with a <lastmod>, and the feed
// names the site in every link, image and srcset candidate.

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

const ORIGIN = { site: "https://tachyoncms.com", docs: "https://docs.tachyoncms.com" };
// The pages that only make sense mid-signup or after a wrong turn (astro.config.mjs).
export const NOINDEX = {
  site: ["/404", "/check-your-inbox", "/confirmed", "/link-expired", "/signup-problem"],
  docs: ["/404"],
};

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
  if (/noindex/.test(attr(meta("robots") ?? { attrs: [] }, "content") ?? "")) {
    if (!NOINDEX[host].includes(path)) problems.push("is noindex, and isn't one of the pages allowed to be");
    return problems;
  }

  const own = ORIGIN[host] + path;
  const canonical = els.find((e) => e.tagName === "link" && attr(e, "rel") === "canonical");
  if (!canonical) problems.push("no canonical link");
  else if (URL.canParse(attr(canonical, "href")) ? new URL(attr(canonical, "href")).href !== new URL(own).href : true) problems.push(`canonical is ${attr(canonical, "href")}, not ${own}`);
  for (const key of [...META, ...TWITTER]) if (!attr(meta(key) ?? { attrs: [] }, "content")) problems.push(`no ${key}`);
  for (const key of ["og:image", "twitter:image"]) {
    const value = attr(meta(key) ?? { attrs: [] }, "content");
    if (value && !/^https:\/\/(docs\.)?tachyoncms\.com\//.test(value)) problems.push(`${key} isn't an absolute URL on our hosts: ${value}`);
  }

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

/** A sitemap's URLs, whatever its line breaks, each with its lastmod if it has one. */
export const sitemapUrls = (xml) =>
  [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, u]) => ({
    loc: u.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1],
    lastmod: u.match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1],
  }));
/** Sitemap URLs without a lastmod. */
export const undated = (xml) => sitemapUrls(xml).filter((u) => !u.lastmod).map((u) => u.loc);

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");
/** Links, images and srcset candidates in a feed's HTML that don't start with https://. */
export function relativeInFeed(xml) {
  const html = [...xml.matchAll(/<content:encoded>([\s\S]*?)<\/content:encoded>/g)].map(([, c]) => decode(c.replace(/^<!\[CDATA\[|\]\]>$/g, ""))).join("\n");
  const bad = [];
  for (const [, name, value] of html.matchAll(/\b(href|src|srcset)="([^"]*)"/g)) {
    const urls = name === "srcset" ? value.split(",").map((c) => c.trim().split(/\s+/)[0]) : [value];
    for (const url of urls) if (!/^(https?:|mailto:|#)/.test(url)) bad.push(`${name}="${url}"`);
  }
  return bad;
}

function main([siteDir, docsDir]) {
  if (!siteDir || !docsDir) {
    console.error("usage: node scripts/seo.mjs <site-dist> <docs-dist>");
    return 2;
  }
  let bad = 0;
  for (const [host, dir] of [["site", siteDir], ["docs", docsDir]]) {
    let listed = 0;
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
        const xml = readFileSync(file, "utf8");
        listed += sitemapUrls(xml).length;
        for (const loc of undated(xml)) {
          bad++;
          console.log(`${relative(".", file)}: ${loc} has no lastmod`);
        }
      } else if (e.isFile() && e.name === "rss.xml") {
        for (const url of relativeInFeed(readFileSync(file, "utf8"))) {
          bad++;
          console.log(`${relative(".", file)}: ${url} won't resolve in a feed reader`);
        }
      }
    }
    if (!listed) {
      bad++;
      console.log(`${dir}: the sitemap lists no URLs`);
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
