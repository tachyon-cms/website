// The menu as links: a page's slug where the item links a page, its url otherwise.
function links(site) {
  return (site.menu ?? []).flatMap(({ label, page, url }) => {
    // A page this reader can't see, or an unpublished one, comes back as a bare ID.
    const href = typeof page === 'object' && page ? `/${page.slug}` : url;
    return href ? [{ label, href }] : [];
  });
}

const url = new URL('/api/globals/site', process.env.TACHYON_SERVER);
url.search = 'populate[pages][slug]=true';
const res = await fetch(url);
if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
console.log(JSON.stringify({ menu: links(await res.json()) }, null, 2));
