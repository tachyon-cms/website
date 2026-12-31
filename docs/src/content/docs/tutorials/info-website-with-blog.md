---
title: Add a blog to it
description: Add posts, authors, categories and an RSS feed to the Astro café site from part one, with drafts that stay off the site until you publish them.
time: about 40 minutes
tested: { version: 0.7.0, date: 2026-12-29, by: ci }
---

[Part one](/tutorials/info-website) built Harbour Café's website from pages and blocks. Now the café wants to post news: winter hours, a new roast, the day crab sandwiches come back. By the end of this part the site has a blog with pages of posts, a page for each post and each category, and an RSS feed. Posts start as drafts, which stay off the site until they're published, and a preview build shows them to you first.

Everything here adds to the folder from part one: three collections in the schema, three folders of Markdown, and four new routes in the Astro site.

## What you need

The project folder from [Build an information website](/tutorials/info-website), with its `compose.yaml`, `schema.json`, `content/` and `site/`, and the same tools: Docker, Node 22.23.4 or later, `tachyon`, `curl` and `jq`.

## Start from part one

If TachyonCMS is still running from part one, with your content in it, sign in again in a new terminal and skip to step 1:

```sh
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": true}' | jq -r .token)
export TOKEN TACHYON_SERVER=http://localhost:3000
```

If you cleaned up, start it again with `docker compose up -d --wait` and bring everything back from your files. This is what keeping the schema and content in Git buys you: an empty database is one script away from the site you had. Setup needs the server's one-time token, so set `$SETUP_TOKEN` first, as [Install](/install#get-the-setup-token) shows.

```sh run
curl -s -X POST localhost:3000/api/setup -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}' > /dev/null
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": true}' | jq -r .token)
export TOKEN TACHYON_SERVER=http://localhost:3000
docker compose run --rm -T -v "$PWD/schema.json:/schema.json:ro" cms schema apply /schema.json > /dev/null
TACHYON_API_KEY=$(curl -s -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"name": "content", "scopes": ["media:write", "pages:write", "site:write"]}' | jq -r .key)
TACHYON_API_KEY=$TACHYON_API_KEY tachyon content push content > /dev/null
npm --prefix site install --no-audit --no-fund > /dev/null
```

## 1. Add the blog to the schema

Three new collections. A post has a title, a date, a short excerpt, a body, and links to its author, its category and a cover photo from `media`. A category gets a **join** field, `posts`, which isn't stored at all: every read fills it with the posts that name the category, so a category page never needs its own list kept up to date.

![Each post links one category, one author and a cover photo in the media collection from part one. Each category's posts join lists the posts that link it.](../../../assets/diagrams/info-website-with-blog.svg)

*The blog's content model, beside part one's.*

```sh run
cat > blog.json <<'EOF'
{
  "collections": [
    {"slug": "authors", "fields": [
      {"name": "name", "type": "text", "required": true},
      {"name": "slug", "type": "slug", "from": "name"}]},
    {"slug": "categories", "fields": [
      {"name": "name", "type": "text", "required": true},
      {"name": "slug", "type": "slug", "from": "name"},
      {"name": "posts", "type": "join", "collection": "posts", "on": "category",
       "defaultSort": "-date", "defaultLimit": 100}]},
    {"slug": "posts", "url": "/blog/{slug}", "versions": {"drafts": true}, "fields": [
      {"name": "title", "type": "text", "required": true},
      {"name": "slug", "type": "slug", "from": "title"},
      {"name": "date", "type": "date", "dateOnly": true, "required": true},
      {"name": "excerpt", "type": "textarea", "maxLength": 200},
      {"name": "author", "type": "relationship", "relationTo": "authors"},
      {"name": "category", "type": "relationship", "relationTo": "categories"},
      {"name": "cover", "type": "upload", "relationTo": "media"},
      {"name": "body", "type": "richText", "relationTo": ["posts"]}]}
  ]
}
EOF
```

What each choice buys you:

- `"versions": {"drafts": true}` gives every post a draft beside what's live. Saves go to the draft, and readers see nothing until it's published. [Drafts and publishing](/drafts) has the whole story.
- `"dateOnly": true` makes `date` a calendar date, `2026-11-16`, rather than a moment in time. Without it the field wants a full date-time, such as `2026-11-16T09:30:00Z`.
- `"relationTo": ["posts"]` on `body` lets a post link another post, and `"url": "/blog/{slug}"` says where a post lives, so those links come out as `/blog/winter-hours` in the HTML.
- The join lists a category's newest posts first, up to 100 per read.

The menu needs a change too. The blog isn't a page, so it can't be a linked `page`, and the menu's `url` field takes only a full address: `/blog` is refused with `expected an http or https URL`. Give menu items a plain `path` for places on your own site, then merge it all into `schema.json` and apply it:

```sh run
jq --slurpfile blog blog.json '.collections += $blog[0].collections
  | (.collections[] | select(.slug == "site").fields[] | select(.name == "menu").fields) += [{"name": "path", "type": "text"}]' \
  schema.json > schema.new && mv schema.new schema.json && rm blog.json
docker compose run --rm -T -v "$PWD/schema.json:/schema.json:ro" cms schema apply /schema.json
```

```text
= media unchanged
= pages unchanged
~ change site: add menu.path (text)
+ create authors
+ create categories
+ create posts
  folders isn't in the file; left as it is
  users isn't in the file; left as it is

Applied.
```

Adding a field loses nothing, so it applied without asking. A change that would drop or retype data stops and waits for `--yes`.

## 2. Write the posts

Two authors, two categories, and four posts. The last one isn't finished, so its front matter says `_status: draft`:

```sh run
mkdir -p content/authors content/categories content/posts
printf -- '---\nname: Ann\n---\n' > content/authors/ann.md
printf -- '---\nname: Ben\n---\n' > content/authors/ben.md
printf -- '---\nname: News\n---\n' > content/categories/news.md
printf -- '---\nname: Kitchen\n---\n' > content/categories/kitchen.md
cat > content/posts/winter-hours.md <<'EOF'
---
title: Winter hours
date: 2026-11-02
excerpt: From November we open at eight and close at four.
author: ann
category: news
---
From the first of November we open at **eight** and close at four. The kitchen stops at three.
EOF
cat > content/posts/new-roast.md <<'EOF'
---
title: A new roast for the cold months
date: 2026-11-16
excerpt: Darker, with a little chocolate at the end.
author: ben
category: kitchen
cover: ../media/harbour.jpg
---
Darker than the summer roast, with a little chocolate at the end. Ask for it as a flat white.

It goes well with the [winter hours](doc:posts/winter-hours), since you'll want something strong at eight.
EOF
cat > content/posts/crab-sandwiches.md <<'EOF'
---
title: Crab sandwiches are back
date: 2026-11-28
excerpt: The boats are bringing crab in again, so the sandwiches are back on the board.
author: ann
category: kitchen
---
The boats are bringing crab in again. Brown and white meat, lemon, and bread from the bakery on Quay Street.
EOF
cat > content/posts/christmas-opening.md <<'EOF'
---
title: Opening over Christmas
date: 2026-12-04
excerpt: Which days we're open between Christmas Eve and New Year.
author: ben
category: news
_status: draft
---
Still settling the rota. Christmas Day is closed; the rest is to follow.
EOF
```

`doc:posts/winter-hours` is a link to another post by its slug. The body under the front matter is Markdown and goes to `body`, the collection's one rich text field.

Add the blog to the menu, after Visit:

```sh run
cat > content/globals/site.md <<'EOF'
---
siteName: Harbour Café
menu:
  - label: Home
    page: home
  - label: About
    page: about
  - label: Visit
    page: visit
  - label: Blog
    path: /blog
footer:
  note: Open every day but Monday.
  phone: 01632 960 123
---
EOF
```

## 3. Push and publish

Posts have drafts, so pushing them writes drafts. `--publish` publishes them too, all but the one marked `_status: draft`, and publishing needs a scope of its own. The key from part one can't write the new collections either, so make one that can:

```sh run
TACHYON_API_KEY=$(curl -s -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"name": "content", "scopes": ["media:write", "pages:write", "site:write",
       "authors:write", "categories:write", "posts:write", "posts:publish"]}' | jq -r .key)
export TACHYON_API_KEY
tachyon content push content --publish
```

```text
= media/01a24c0b-fc58-75a3-b12f-cc445c4e0e3a (media/harbour.jpg)
= pages/visit
= pages/home
= pages/about
~ update globals/site: menu
+ create authors/ann                  (authors/ann.md)
+ create authors/ben                  (authors/ben.md)
+ create categories/kitchen           (categories/kitchen.md)
+ create categories/news              (categories/news.md)
+ create posts/christmas-opening      (posts/christmas-opening.md)
! posts/christmas-opening: not published; its file says `_status: draft`
+ create posts/crab-sandwiches        (posts/crab-sandwiches.md)
^ publish posts/crab-sandwiches
+ create posts/winter-hours           (posts/winter-hours.md)
^ publish posts/winter-hours
+ create posts/new-roast              (posts/new-roast.md)
^ publish posts/new-roast
pushed 13: 8 created, 1 updated, 4 unchanged, 0 failed; 3 published, 1 not published
```

The `new-roast` post went in after `winter-hours`, because its body links it. The draft is in the database, and nobody reading the site can see it yet.

## 4. Read a post and a category

A post as the site will ask for it, with the body as HTML. Look at the link: `doc:posts/winter-hours` became `/blog/winter-hours`, from the collection's `url`:

```sh run
curl -sg 'localhost:3000/api/posts?where[slug][equals]=new-roast&format=html&select[body]=true&select[author]=true&populate[authors][name]=true' \
  | jq '.docs[0] | {author, body}'
```

```json
{
  "author": { "id": "01a24c0c-121d-73a7-96f2-ea57fc1791f0", "name": "Ben" },
  "body": "<p>Darker than the summer roast, with a little chocolate at the end. Ask for it as a flat white.</p><p>It goes well with the <a href=\"/blog/winter-hours\">winter hours</a>, since you&#39;ll want something strong at eight.</p>"
}
```

And a category, with its join filled in. The draft about Christmas is in News, but it isn't published, so it isn't listed:

```sh run
curl -sg 'localhost:3000/api/categories?where[slug][equals]=news&select[name]=true&select[posts]=true&populate[posts][title]=true' \
  | jq '.docs[0] | {name, posts: [.posts.docs[].title]}'
```

```json
{
  "name": "News",
  "posts": ["Winter hours"]
}
```

## 5. Build the blog

Start with the menu: teach `href` about the new `path`. Then add a `posts` function that walks every post, 100 at a time. It follows `nextCursor` rather than counting pages, so a post published halfway through a build can't push another one onto the next page and out of sight:

```sh run
cat > site/src/lib/tachyon.js <<'EOF'
// Every read from TachyonCMS goes through here, at build time only.
const server = process.env.TACHYON_SERVER ?? 'http://localhost:3000';

export async function cms(path) {
  const res = await fetch(new URL(`/api/${path}`, server));
  if (!res.ok) throw new Error(`${res.status} from /api/${path}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Where a menu item or a call to action goes: a linked page, a path on this site, or a URL.
export const href = (item) =>
  typeof item.page === 'object' && item.page ? (item.page.slug === 'home' ? '/' : `/${item.page.slug}`) : item.path ?? item.url;

// A preview build reads posts' drafts with a read:drafts key. Any other build reads what's published.
export const preview = process.env.TACHYON_PREVIEW === '1';

export async function posts(query) {
  const all = [];
  let after = '';
  do {
    const path = `posts?${query}&limit=100${preview ? '&draft=true' : ''}${after && `&after=${after}`}`;
    const res = await fetch(new URL(`/api/${path}`, server), {
      headers: preview ? { authorization: `Bearer ${process.env.TACHYON_API_KEY}` } : {},
    });
    if (!res.ok) throw new Error(`${res.status} from /api/${path}: ${(await res.text()).slice(0, 200)}`);
    const page = await res.json();
    all.push(...page.docs);
    after = page.hasNextPage ? page.nextCursor : '';
  } while (after);
  return all;
}
EOF
```

The blog's front page lists posts newest first, two to a page so you can see the paging with only three posts. Astro's `paginate` makes `/blog`, `/blog/2` and so on from one list:

```sh run
mkdir -p site/src/pages/blog/category
cat > 'site/src/pages/blog/[...page].astro' <<'EOF'
---
import Base from '../../layouts/Base.astro';
import { posts } from '../../lib/tachyon.js';

export async function getStaticPaths({ paginate }) {
  const list = await posts('sort=-date&select[title]=true&select[slug]=true&select[date]=true&select[excerpt]=true');
  return paginate(list, { pageSize: 2 });
}

const { page } = Astro.props;
---
<Base title={page.currentPage === 1 ? 'Blog' : `Blog, page ${page.currentPage}`}>
  <h1>Blog</h1>
  {page.data.map((post) => (
    <article>
      <h2><a href={`/blog/${post.slug}`}>{post.title}</a></h2>
      <p><time datetime={post.date}>{post.date}</time> · {post.excerpt}</p>
    </article>
  ))}
  <nav>
    {page.url.prev && <a href={page.url.prev}>Newer posts</a>}
    {page.url.next && <a href={page.url.next}>Older posts</a>}
  </nav>
</Base>
EOF
```

`select` keeps each post in the list down to the four fields it shows, so the body and the cover photo never leave the server for the index.

A page for each post, with the author's name, a link to the category, the cover through part one's `Picture`, and the body as HTML:

```sh run
cat > 'site/src/pages/blog/[slug].astro' <<'EOF'
---
import Base from '../../layouts/Base.astro';
import Picture from '../../components/Picture.astro';
import { posts } from '../../lib/tachyon.js';

export async function getStaticPaths() {
  const list = await posts('format=html&populate[authors][name]=true&populate[categories][name]=true&populate[categories][slug]=true');
  return list.map((post) => ({ params: { slug: post.slug }, props: { post } }));
}

const { post } = Astro.props;
---
<Base title={post.title} description={post.excerpt}>
  <article>
    <h1>{post.title}</h1>
    <p>
      <time datetime={post.date}>{post.date}</time>
      {post.author?.name && <> · {post.author.name}</>}
      {post.category?.slug && <> · <a href={`/blog/category/${post.category.slug}`}>{post.category.name}</a></>}
    </p>
    {typeof post.cover === 'object' && post.cover && <Picture image={post.cover} sizes="(min-width: 800px) 800px, 100vw" />}
    <div set:html={post.body} />
  </article>
</Base>
EOF
```

A page for each category, straight from the join:

```sh run
cat > 'site/src/pages/blog/category/[slug].astro' <<'EOF'
---
import Base from '../../../layouts/Base.astro';
import { cms } from '../../../lib/tachyon.js';

export async function getStaticPaths() {
  const { docs } = await cms('categories?limit=100&populate[posts][title]=true&populate[posts][slug]=true');
  return docs.map((category) => ({ params: { slug: category.slug }, props: { category } }));
}

const { category } = Astro.props;
---
<Base title={category.name}>
  <h1>{category.name}</h1>
  <ul>
    {category.posts.docs.map((post) => <li><a href={`/blog/${post.slug}`}>{post.title}</a></li>)}
  </ul>
</Base>
EOF
```

And the feed. RSS wants full addresses, so the site's own goes in `astro.config.mjs`. Put your real one there when you deploy:

```sh run
cat > site/astro.config.mjs <<'EOF'
import { defineConfig } from 'astro/config';

// Where the site will live, for the full links in rss.xml.
export default defineConfig({ site: 'https://harbour.example.com' });
EOF
cat > site/src/pages/rss.xml.js <<'EOF'
import { cms, posts } from '../lib/tachyon.js';

const esc = (s) => String(s ?? '').replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET({ site }) {
  const { siteName } = await cms('globals/site?select[siteName]=true');
  const list = await posts('sort=-date&select[title]=true&select[slug]=true&select[date]=true&select[excerpt]=true');
  const items = list.slice(0, 20).map((p) => `
    <item>
      <title>${esc(p.title)}</title>
      <link>${new URL(`/blog/${p.slug}`, site)}</link>
      <guid isPermaLink="false">${p.id}</guid>
      <pubDate>${new Date(p.date).toUTCString()}</pubDate>
      <description>${esc(p.excerpt)}</description>
    </item>`);
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(siteName)}</title>
    <link>${new URL('/blog', site)}</link>
    <description>News from ${esc(siteName)}</description>${items.join('')}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
}
EOF
```

The feed's `guid` is the post's ID, which never changes, so a feed reader doesn't show a post twice when its title or slug is edited.

Build it:

```sh run
npm --prefix site run build > /dev/null
find site/dist -name '*.html' -o -name '*.xml' | sort
```

```text
site/dist/about/index.html
site/dist/blog/2/index.html
site/dist/blog/category/kitchen/index.html
site/dist/blog/category/news/index.html
site/dist/blog/crab-sandwiches/index.html
site/dist/blog/index.html
site/dist/blog/new-roast/index.html
site/dist/blog/winter-hours/index.html
site/dist/index.html
site/dist/rss.xml
site/dist/visit/index.html
```

Three posts, two pages of them, two categories and the feed. No `christmas-opening`: the build read what's published, and the draft isn't.

## 6. Check it works

```sh run
grep -o '<nav>.*</nav>' site/dist/index.html
grep -o '<h2><a [^>]*>[^<]*</a></h2>' site/dist/blog/index.html
grep -c '<item>' site/dist/rss.xml
```

```text
<nav><a href="/">Home</a><a href="/about">About</a><a href="/visit">Visit</a><a href="/blog">Blog</a></nav>
<h2><a href="/blog/crab-sandwiches">Crab sandwiches are back</a></h2>
<h2><a href="/blog/new-roast">A new roast for the cold months</a></h2>
3
```

The menu has the blog in it, the newest two posts are on the first page, and the feed holds the three published posts. Run `npm --prefix site run preview` and open `http://localhost:4321/blog` to click around.

## 7. Preview the draft

The Christmas post isn't finished, but Ben wants to see it on the page before it goes live. A static site has no server to show a draft on request, so build a second copy of the site that reads drafts, and look at it on your own machine.

Reading drafts needs a key. Give the preview build one that reads post drafts, plus the collections a post links to, and can't change anything:

```sh run
PREVIEW_KEY=$(curl -s -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"name": "preview build", "scopes": ["posts:read:drafts", "authors:read", "categories:read", "media:read"]}' | jq -r .key)
export PREVIEW_KEY
```

`posts:read:drafts` reads drafts and can't write. The key sees what you, who made it, can see, narrowed to those four scopes. Now build into `site/preview` rather than `site/dist`, with `TACHYON_PREVIEW=1`, which the `posts` function reads:

```sh run
(cd site && TACHYON_PREVIEW=1 TACHYON_API_KEY=$PREVIEW_KEY npx astro build --outDir preview > /dev/null)
grep -o '<h1>[^<]*</h1>' site/preview/blog/christmas-opening/index.html
```

```text
<h1>Opening over Christmas</h1>
```

There it is, in the preview build and nowhere else. `npx astro preview --outDir preview`, run in `site/`, serves it on port 4321.

:::caution[Keep the preview build off the public site]
A preview build holds every draft, in its pages and in `rss.xml`. Never deploy `site/preview`, and keep `PREVIEW_KEY` out of the build that you do deploy.
:::

The category pages still read without drafts, so the draft shows on its own page and in the blog's list, but not under News. For previews on the real site, rendered on request, with share links for people who have no account, see [Preview drafts on your site](/guides/preview-drafts).

## 8. Publish it

Ben's happy. Take `_status: draft` out of the post and push with `--publish`:

```sh run
sed -i.bak '/^_status: draft$/d' content/posts/christmas-opening.md && rm content/posts/christmas-opening.md.bak
tachyon content push content --publish --collection posts
npm --prefix site run build > /dev/null
grep -c '<item>' site/dist/rss.xml
```

```text
= media/01a24c0b-fc58-75a3-b12f-cc445c4e0e3a (media/harbour.jpg)
= posts/christmas-opening
^ publish posts/christmas-opening
= posts/crab-sandwiches
= posts/winter-hours
= posts/new-roast
pushed 4: 0 created, 0 updated, 4 unchanged, 0 failed; 1 published
4
```

The file and the draft already matched, so nothing was written; push only published the one post that wasn't live. `--collection posts` kept it to the posts folder, plus the photo a post's cover points at. The public build now has four posts in the feed, and the Christmas post on its own page and under News.

## Clean up

```sh
docker compose down -v
```

That deletes the database and the uploads. The schema, the content and the site stay in your folder, ready to push into the next empty database.

## Next

- [Keep a static site up to date](/guides/static-site-updates): rebuild when the content changes, on a schedule or from CI.
- [Push content from CI](/guides/content-from-ci): run the push from a workflow, with a dry run on pull requests.
- [Preview drafts on your site](/guides/preview-drafts): previews rendered on request, and share links.
- [Joins and virtual fields](/joins-and-virtual-fields): every join option, and filtered joins.
- [Build a blog](/tutorials/build-a-blog): the same ideas from the API side, with access rules that keep each author's drafts their own.
