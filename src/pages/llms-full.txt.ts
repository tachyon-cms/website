// The site's own words in one Markdown file, for tools that read a site whole: the
// llms.txt index, then the product pages, the comparisons and every published post.
// The docs have their own at https://docs.tachyoncms.com/llms-full.txt.
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import index from '../../public/llms.txt?raw';
import { absoluteMarkdown } from '../lib/absolute.mjs';
import { publishedPosts } from '../lib/posts';

const site = 'https://tachyoncms.com';
// The URL of each features entry, which is its page's path.
const featurePath: Record<string, string> = {
  why: '/why',
  editors: '/editors',
  security: '/security',
};
const absolute = (md: string) => absoluteMarkdown(md.trim(), site);
const section = (title: string, url: string, lede: string, body: string) =>
  `# ${title}\n\nSource: ${url}\n\n> ${lede}\n\n${absolute(body)}\n`;

export const GET: APIRoute = async () => {
  const features = (await getCollection('features')).map((e) => {
    const path = featurePath[e.id] ?? `/product/${e.id}`;
    return section(e.data.title, site + path, e.data.summary, e.body ?? '');
  });
  const compare = (await getCollection('compare')).map((e) => {
    const rows = e.data.rows.map((r) => `- ${r.topic}. TachyonCMS: ${r.tachyon} ${e.data.name}: ${r.them} (${r.source})`).join('\n');
    const notYet = e.data.notYet.map((n) => `- ${n}`).join('\n');
    const body = `${rows}\n\nWhere TachyonCMS isn't there yet:\n\n${notYet}\n\n${e.body ?? ''}`;
    return section(`TachyonCMS and ${e.data.name} compared`, `${site}/compare/${e.id}`, e.data.summary, body);
  });
  const posts = (await publishedPosts()).map((p) =>
    section(p.data.title, `${site}/blog/${p.id}`, `${p.data.description} (${p.data.date.toISOString().slice(0, 10)})`, p.body ?? ''),
  );
  const text = [index.trim() + '\n', ...features, ...compare, ...posts].join('\n---\n\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
