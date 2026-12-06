// Your server, given the token a reviewer's browser sent it. Build this request yourself:
// never forward the visitor's own headers.
async function readShared(collection, id, token) {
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
