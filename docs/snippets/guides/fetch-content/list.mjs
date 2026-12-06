const url = new URL('/api/posts', process.env.TACHYON_SERVER);
url.search = 'limit=2&select[title]=true&select[slug]=true&select[author]=true&populate[authors][name]=true';
const res = await fetch(url, {
  headers: { authorization: `Bearer ${process.env.TACHYON_API_KEY}` },
});
if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
console.log(JSON.stringify(await res.json(), null, 2));
