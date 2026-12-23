// Each page written from Markdown, as Markdown at its URL plus .md (/blog/hello.md). A
// request for the page that asks for text/markdown gets this instead (functions/).
import type { APIRoute, GetStaticPaths } from 'astro';
import { markdownPages } from '../lib/markdown-pages';

export const getStaticPaths: GetStaticPaths = async () => {
  const { features, compare, posts } = await markdownPages();
  return [...features, ...compare, ...posts].map((p) => ({ params: { page: p.path.slice(1) }, props: { markdown: p.markdown } }));
};

export const GET: APIRoute = ({ props }) =>
  new Response(props.markdown as string, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
