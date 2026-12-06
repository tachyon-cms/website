// Every read from TachyonCMS goes through here, at build time only.
const server = process.env.TACHYON_SERVER ?? 'http://localhost:3000';

export async function cms(path) {
  const res = await fetch(new URL(`/api/${path}`, server));
  if (!res.ok) throw new Error(`${res.status} from /api/${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Where a menu item or a call to action goes: a linked page, else a plain URL.
export const href = (item) =>
  typeof item.page === 'object' && item.page ? (item.page.slug === 'home' ? '/' : `/${item.page.slug}`) : item.url;
