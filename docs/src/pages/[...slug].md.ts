// Each docs page as Markdown, at its own URL plus .md (the overview is /index.md). The
// Worker (docs/worker.js) serves these to a request that asks for text/markdown.
import type { APIRoute, GetStaticPaths } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { markdown, pages, pathOf } from '../lib/markdown';

export const getStaticPaths = (async () =>
  (await pages()).map((entry) => ({ params: { slug: pathOf(entry) || 'index' }, props: { entry } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(markdown((props as { entry: CollectionEntry<'docs'> }).entry), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
