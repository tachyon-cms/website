import { getCollection, type CollectionEntry } from 'astro:content';
import llms from '../../public/llms.txt?raw';
import { absoluteMarkdown } from '../../../src/lib/absolute.mjs';
import { listed } from './listed.mjs';
import { flatten } from './mdx.mjs';
import { variants } from './snippets.mjs';

const snippets = import.meta.glob<string>('../../snippets/**/*.{sh,mjs,py}', { query: '?raw', import: 'default', eager: true });
// Diagrams as built: their hashed /_astro/ URLs.
const diagrams = import.meta.glob<{ src: string }>('../assets/diagrams/*.svg', { import: 'default', eager: true });
const diagram = (name: string) => Object.entries(diagrams).find(([path]) => path.endsWith(`/${name}.svg`))?.[1].src;

const docs = 'https://docs.tachyoncms.com';

/** Every built page but the 404, in the order llms.txt lists them, then any it leaves out. */
export async function pages() {
  const all = (await getCollection('docs')).filter(listed);
  const order = [...llms.matchAll(/\]\(https:\/\/docs\.tachyoncms\.com\/?([^)#]*)\)/g)].map((m) => m[1]);
  const rank = (e: CollectionEntry<'docs'>) => {
    const i = order.indexOf(e.id === 'index' ? '' : e.id);
    return i < 0 ? order.length : i;
  };
  return all.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
}

/** The page's URL path: '' for the overview, otherwise its id. */
export const pathOf = (e: CollectionEntry<'docs'>) => (e.id === 'index' ? '' : e.id);

/** One page as Markdown: its title, its description, then its source with site links made absolute. */
export function markdown(e: CollectionEntry<'docs'>) {
  const source = flatten((e.body ?? '').trim(), {
    mdx: e.filePath?.endsWith('.mdx') ?? false,
    snippet: (name) => variants(name, snippets),
    diagram,
  });
  const body = absoluteMarkdown(source, docs);
  const lede = e.data.description ? `> ${e.data.description}\n\n` : '';
  return `# ${e.data.title}\n\n${lede}${body}\n`;
}
