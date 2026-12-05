// Every docs page in one Markdown file, for tools that read a whole site at once.
// llms.txt is the short index of the same pages.
import type { APIRoute } from 'astro';
import version from '../../cli-version.txt?raw';
import { markdown, pages, pathOf } from '../lib/markdown';

export const GET: APIRoute = async () => {
  const docs = (await pages()).map((e) => `${markdown(e)}\nSource: https://docs.tachyoncms.com/${pathOf(e)}\n`);
  const head =
    `# TachyonCMS docs, in full\n\n> Every page of docs.tachyoncms.com as Markdown, for TachyonCMS v${version.trim()} (pre-alpha). The index is at https://docs.tachyoncms.com/llms.txt.\n`;
  return new Response([head, ...docs].join('\n---\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
