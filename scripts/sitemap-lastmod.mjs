// Adds <lastmod> to each URL in the built sitemaps: the date of the last commit to
// the file the page is built from. Without it Google has no signal that a page
// changed, and reads the sitemap rarely. The sitemap index gets the newest date of
// the sitemap it lists. A URL whose source file can't be found gets no lastmod
// rather than a guessed one.
//
// A shallow clone would date every file the same, so the script deepens it first.
// If that fails, or any URL is left undated, it fails the build: a sitemap without
// dates must not ship quietly.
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
  // Never wait on a password prompt, and never hang a build on a slow fetch.
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: app,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 120_000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    }).trim();
  try {
    if (git("rev-parse", "--is-shallow-repository") === "true") git("fetch", "--quiet", "--unshallow");
  } catch (e) {
    console.error(`sitemap-lastmod: no full git history to date pages from (${e.message.split("\n")[0]})`);
    return 1;
  }
  const dateOf = (path) => {
    const file = candidates(path).find((f) => existsSync(join(app, f)));
    return file ? git("log", "-1", "--format=%cs", "--", file) || undefined : undefined;
  };
  const newest = new Map();
  let undated = 0;
  for (const name of readdirSync(dist).filter((n) => /^sitemap-\d+\.xml$/.test(n))) {
    const file = join(dist, name);
    const xml = readFileSync(file, "utf8");
    const out = addLastmod(xml, dateOf);
    writeFileSync(file, out);
    const dates = [...out.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]).sort();
    if (dates.length) newest.set(name, dates.at(-1));
    const total = (xml.match(/<url>/g) || []).length;
    console.log(`sitemap-lastmod: ${name}: ${dates.length} of ${total} URLs dated`);
    if (total === 0 || dates.length < total) undated += total - dates.length || 1;
  }
  if (!newest.size) undated ||= 1;
  const index = join(dist, "sitemap-index.xml");
  writeFileSync(index, datedIndex(readFileSync(index, "utf8"), (name) => newest.get(name)));
  if (undated) {
    console.error("sitemap-lastmod: a sitemap is empty or has URLs with no source file to date them by; add the path to candidates()");
    return 1;
  }
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exitCode = main(process.argv[2], process.argv[3]);
