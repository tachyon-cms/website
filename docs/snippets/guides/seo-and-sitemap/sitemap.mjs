// Writes sitemap.xml from every page and post that isn't marked noIndex.
import { writeFileSync } from 'node:fs';

const SITE = 'https://www.example.com';
const SECTIONS = [
  ['pages', (slug) => `/${slug}`],
  ['posts', (slug) => `/blog/${slug}`],
];

async function* walk(collection) {
  let after;
  do {
    const url = new URL(`/api/${collection}`, process.env.TACHYON_SERVER);
    url.search =
      'limit=100&select[slug]=true&select[updatedAt]=true&where[seo.noIndex][not_equals]=true' +
      (after ? `&after=${after}` : '');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
    const page = await res.json();
    yield* page.docs;
    after = page.nextCursor;
  } while (after);
}

const entries = [];
for (const [collection, path] of SECTIONS) {
  for await (const doc of walk(collection)) {
    // A slug can hold any letter, café's é included: percent-encode it for the URL.
    entries.push({ loc: SITE + path(encodeURIComponent(doc.slug)), lastmod: doc.updatedAt });
  }
}
// Encoded slugs and timestamps hold nothing XML needs escaped.
const xml =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  entries.map((e) => `  <url><loc>${e.loc}</loc><lastmod>${e.lastmod}</lastmod></url>\n`).join('') +
  '</urlset>\n';
writeFileSync('sitemap.xml', xml);
console.log(JSON.stringify({ written: 'sitemap.xml', entries }, null, 2));
