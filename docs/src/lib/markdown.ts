import { getCollection, type CollectionEntry } from 'astro:content';
import llms from '../../public/llms.txt?raw';
import { absoluteMarkdown } from '../../../src/lib/absolute.mjs';
import { listed } from './listed.mjs';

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
  const body = absoluteMarkdown((e.body ?? '').trim(), docs);
  const lede = e.data.description ? `> ${e.data.description}\n\n` : '';
  return `# ${e.data.title}\n\n${lede}${body}\n`;
}
