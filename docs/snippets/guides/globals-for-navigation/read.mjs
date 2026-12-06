const url = new URL('/api/globals/site', process.env.TACHYON_SERVER);
url.search = 'populate[pages][slug]=true';
const res = await fetch(url);
if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
console.log(JSON.stringify(await res.json(), null, 2));
