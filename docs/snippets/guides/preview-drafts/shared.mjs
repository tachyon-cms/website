// Your /preview/shared route, given what the reviewer's browser sent it. Build this
// request yourself: never forward the visitor's own headers.
const SHARED = new Set(['posts']); // the collections your shareUrl is used for
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readShared(collection, id, token) {
  // Whatever the browser sent goes into a URL: only known collections, only real IDs.
  if (!SHARED.has(collection) || !UUID.test(id ?? '') || !token?.startsWith('tcl_')) return null;
  const url = new URL(`/api/${collection}/${id}`, process.env.TACHYON_SERVER);
  url.search = 'draft=true';
  const res = await fetch(url, {
    headers: { authorization: `Bearer ${token}`, 'tachyon-share': '1' },
  });
  if (res.status === 401 || res.status === 404) return null; // ended, revoked, or not this document
  if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
  return res.json();
}

console.log(JSON.stringify(await readShared('posts', process.env.POST, process.env.SHARE_TOKEN), null, 2));
