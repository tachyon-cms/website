// Your preview route calls this, once it has checked the visitor may preview.
async function readDraft(slug) {
  const url = new URL('/api/posts', process.env.TACHYON_SERVER);
  url.search = `where[slug][equals]=${encodeURIComponent(slug)}&draft=true&select[title]=true&select[status]=true`;
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${process.env.TACHYON_PREVIEW_KEY}` },
  });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
  return res.json();
}

console.log(JSON.stringify(await readDraft('winter-hours'), null, 2));
