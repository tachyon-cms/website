// Adds <lastmod> to each URL in the built sitemaps: the date of the last commit to
// the file the page is built from. Without it Google has no signal that a page
// changed, and reads the sitemap rarely. The sitemap index gets the newest date of
// the sitemap it lists. A URL whose source file can't be found gets no lastmod
// rather than a guessed one.
//
// A shallow clone would date every file the same, so the script deepens it first.
// If that fails it writes no dates at all, and says so.
//
//   node scripts/sitemap-lastmod.mjs <distDir> <appDir>

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Source files a page at path may be built from, most likely first. */
export function candidates(path) {
  const p = path.replace(/^\/+|\/+$/g, "") || "index";
  const [first, second] = p.split("/");
  const files = [];
  // The docs: one Markdown file per page.
  files.push(`src/content/docs/${p}.md`, `src/content/docs/${p}/index.md`);
  if (first === "blog" && second) files.push(`src/content/blog/${second}.md`);
  if (first === "compare" && second) files.push(`src/content/compare/${second}.md`);
  // Product pages, /why, /editors and /security read their copy from the features collection.
  files.push(`src/content/features/${second ?? first}.md`);
  // /releases is built from GitHub; the snapshot changes with every release.
  if (p === "releases") files.push("src/data/releases.snapshot.json");
  files.push(`src/pages/${p}.astro`, `src/pages/${p}/index.astro`);
  return files;
}

/** sitemap XML with a <lastmod> after each <loc> that dateOf can date. */
export function addLastmod(xml, dateOf) {
  return xml.replace(/<url><loc>([^<]+)<\/loc>(?!<lastmod>)/g, (whole, loc) => {
    const date = dateOf(new URL(loc).pathname);
    return date ? `<url><loc>${loc}</loc><lastmod>${date}</lastmod>` : whole;
  });
}

/** The sitemap index with each listed sitemap dated by the newest URL in it. */
export function datedIndex(xml, newestOf) {
  return xml.replace(/<sitemap><loc>([^<]+)<\/loc>(?!<lastmod>)/g, (whole, loc) => {
    const date = newestOf(new URL(loc).pathname.slice(1));
    return date ? `<sitemap><loc>${loc}</loc><lastmod>${date}</lastmod>` : whole;
  });
}

function main(dist, app) {
  const git = (...args) => execFileSync("git", args, { cwd: app, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  if (git("rev-parse", "--is-shallow-repository") === "true") {
    try {
      git("fetch", "--quiet", "--unshallow");
    } catch (e) {
      console.warn(`sitemap-lastmod: shallow clone and it couldn't be deepened, so no lastmod is written (${e.message.split("\n")[0]})`);
      return;
    }
  }
  const dateOf = (path) => {
    const file = candidates(path).find((f) => existsSync(join(app, f)));
    return file ? git("log", "-1", "--format=%cs", "--", file) || undefined : undefined;
  };
  const newest = new Map();
  for (const name of readdirSync(dist).filter((n) => /^sitemap-\d+\.xml$/.test(n))) {
    const file = join(dist, name);
    const xml = readFileSync(file, "utf8");
    const out = addLastmod(xml, dateOf);
    writeFileSync(file, out);
    const dates = [...out.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]).sort();
    if (dates.length) newest.set(name, dates.at(-1));
    console.log(`sitemap-lastmod: ${name}: ${dates.length} of ${(xml.match(/<url>/g) || []).length} URLs dated`);
  }
  const index = join(dist, "sitemap-index.xml");
  writeFileSync(index, datedIndex(readFileSync(index, "utf8"), (name) => newest.get(name)));
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2], process.argv[3]);
