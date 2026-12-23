// The site's own words in one Markdown file, for tools that read a site whole: the
// llms.txt index, then the product pages, the comparisons and every published post.
// The docs have their own at https://docs.tachyoncms.com/llms-full.txt.
import type { APIRoute } from 'astro';
import index from '../../public/llms.txt?raw';
import { markdownPages } from '../lib/markdown-pages';

export const GET: APIRoute = async () => {
  const { features, compare, posts } = await markdownPages();
  const pages = [...features, ...compare, ...posts].map((p) => p.markdown);
  const text = [index.trim() + '\n', ...pages].join('\n---\n\n');
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
