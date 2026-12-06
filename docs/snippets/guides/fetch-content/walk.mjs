// Every post's slug, 100 at a time, following nextCursor until there's no next page.
async function* allPosts(select) {
  let after;
  do {
    const url = new URL('/api/posts', process.env.TACHYON_SERVER);
    url.search = `limit=100&${select}` + (after ? `&after=${after}` : '');
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${process.env.TACHYON_API_KEY}` },
    });
    if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
    const page = await res.json();
    yield* page.docs;
    after = page.nextCursor;
  } while (after);
}

const slugs = [];
for await (const post of allPosts('select[slug]=true')) slugs.push(post.slug);
console.log(JSON.stringify({ count: slugs.length, first: slugs[0], last: slugs.at(-1) }, null, 2));
