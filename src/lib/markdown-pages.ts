// Each page the site writes from Markdown, as Markdown: the product pages, the comparisons
// and every published post, with absolute links. Served at the page's URL plus .md, to a
// request that asks for text/markdown, and joined in /llms-full.txt.
import { getCollection } from 'astro:content';
import { absoluteMarkdown } from './absolute.mjs';
import { publishedPosts } from './posts';

export const site = 'https://tachyoncms.com';
// The URL of each features entry, which is its page's path.
const featurePath: Record<string, string> = {
  why: '/why',
  editors: '/editors',
  security: '/security',
};
const absolute = (md: string) => absoluteMarkdown(md.trim(), site);
const section = (title: string, url: string, lede: string, body: string) =>
  `# ${title}\n\nSource: ${url}\n\n> ${lede}\n\n${absolute(body)}\n`;

export type MarkdownPage = { path: string; markdown: string };

export async function markdownPages(): Promise<{ features: MarkdownPage[]; compare: MarkdownPage[]; posts: MarkdownPage[] }> {
  const features = (await getCollection('features')).map((e) => {
    const path = featurePath[e.id] ?? `/product/${e.id}`;
    return { path, markdown: section(e.data.title, site + path, e.data.summary, e.body ?? '') };
  });
  const compare = (await getCollection('compare')).map((e) => {
    const rows = e.data.rows.map((r) => `- ${r.topic}. TachyonCMS: ${r.tachyon} ${e.data.name}: ${r.them} (${r.source})`).join('\n');
    const notYet = e.data.notYet.map((n) => `- ${n}`).join('\n');
    const body = `${rows}\n\nWhere TachyonCMS isn't there yet:\n\n${notYet}\n\n${e.body ?? ''}`;
    const path = `/compare/${e.id}`;
    return { path, markdown: section(`TachyonCMS and ${e.data.name} compared`, site + path, e.data.summary, body) };
  });
  const posts = (await publishedPosts()).map((p) => {
    const path = `/blog/${p.id}`;
    return { path, markdown: section(p.data.title, site + path, `${p.data.description} (${p.data.date.toISOString().slice(0, 10)})`, p.body ?? '') };
  });
  return { features, compare, posts };
}
