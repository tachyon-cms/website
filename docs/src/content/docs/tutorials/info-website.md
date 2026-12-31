---
title: Build an information website
description: Build a small café website from blocks, a menu global and one photo in TachyonCMS, then turn it into static HTML with Astro. Every step runs on your machine.
time: about 40 minutes
tested: { version: 0.7.0, date: 2026-12-29, by: ci }
---

By the end of this tutorial you'll have the website of a small café, Harbour Café: three pages built from blocks, a menu and footer an editor can change without a deploy, and a photo served in AVIF, WebP and JPEG at two widths. The content lives in TachyonCMS. The pages are plain HTML that [Astro](https://astro.build) builds from it, and a change to the content is one push and one build away from the site.

Everything happens in files you can keep in Git: a schema, a folder of Markdown, and a small Astro project. [Add a blog to it](/tutorials/info-website-with-blog) picks up exactly where this one ends.

## What you need

- Docker with Compose, and port 3000 free.
- Node 22.23.4 or later, for Astro 7.
- The `tachyon` binary on your `PATH`, the release binary in [Install](/install#run-it). It pushes the content folder.
- `curl` and [`jq`](https://jqlang.org/).
- A photo called `harbour.jpg`, 800 pixels wide or more. Any landscape photo will do.

## 1. Start TachyonCMS

Make an empty folder for the project, put your photo in it, and save this beside it as `compose.yaml`:

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: tachyon
      POSTGRES_PASSWORD: not-real
      POSTGRES_DB: tachyon
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "tachyon"]
      interval: 1s

  cms:
    image: ghcr.io/tachyon-cms/tachyoncms:v0.7.0
    environment:
      TACHYON_DATABASE_URL: postgres://tachyon:not-real@db:5432/tachyon
      TACHYON_PUBLIC_URL: http://localhost:3000
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - home:/home/nonroot
    depends_on:
      db:
        condition: service_healthy

volumes:
  pgdata:
  home:
```

It's the file from [Develop locally](/guides/local-development#the-compose-file), less the preview setting. The `home` volume keeps uploaded files across restarts. Start it:

```sh
docker compose up -d --wait
```

Then create the first Admin, which is you, and sign in. The second request keeps a session token in `$TOKEN` for the rest of the tutorial. Setup needs the server's one-time token, so set `$SETUP_TOKEN` first, as [Install](/install#get-the-setup-token) shows:

```sh run
curl -s -X POST localhost:3000/api/setup -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}' > /dev/null
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": true}' | jq -r .token)
export TOKEN
echo "${TOKEN:0:4}…"
```

```text
tcs_…
```

## 2. Describe the content

Four things make up the site. A page is a title, a slug and a `layout`: a list of blocks the editor arranges, each one a hero, a run of text, a photo or a call to action. Photos live in `media`, an upload collection. The menu and the footer appear on every page, so they live once, in a global called `site`.

![The site global's menu items link pages. Each page has a title, slug, SEO fields and a layout, which is a list of hero, text, image and call-to-action blocks. Hero and image blocks link a photo in media; call-to-action blocks link another page.](../../../assets/diagrams/info-website.svg)

*The content model: one global, two collections, four kinds of block.*

Write it as a schema file, so it lives in Git with everything else:

```sh run
cat > schema.json <<'EOF'
{
  "collections": [
    {"slug": "media", "upload": {"mimeTypes": ["image/*"], "imageSizes": [
        {"name": "small", "width": 480},
        {"name": "large", "width": 800}]},
     "fields": [{"name": "alt", "type": "text", "required": true}]},
    {"slug": "pages", "url": "/{slug}", "fields": [
      {"name": "title", "type": "text", "required": true},
      {"name": "slug", "type": "slug", "from": "title"},
      {"name": "layout", "type": "blocks", "maxRows": 20, "blocks": [
        {"slug": "hero", "fields": [
          {"name": "heading", "type": "text", "required": true},
          {"name": "intro", "type": "textarea"},
          {"name": "image", "type": "upload", "relationTo": "media"}]},
        {"slug": "text", "fields": [
          {"name": "body", "type": "richText"}]},
        {"slug": "image", "fields": [
          {"name": "image", "type": "upload", "relationTo": "media", "required": true},
          {"name": "caption", "type": "text"}]},
        {"slug": "cta", "fields": [
          {"name": "heading", "type": "text", "required": true},
          {"name": "label", "type": "text", "required": true},
          {"name": "page", "type": "relationship", "relationTo": "pages"},
          {"name": "url", "type": "url"}]}
      ]},
      {"name": "seo", "type": "group", "fields": [
        {"name": "title", "type": "text", "maxLength": 60},
        {"name": "description", "type": "textarea", "maxLength": 160}]}
    ]},
    {"slug": "site", "kind": "global", "fields": [
      {"name": "siteName", "type": "text", "required": true},
      {"name": "menu", "type": "array", "maxRows": 8, "fields": [
        {"name": "label", "type": "text", "required": true},
        {"name": "page", "type": "relationship", "relationTo": "pages"},
        {"name": "url", "type": "url"}]},
      {"name": "footer", "type": "group", "fields": [
        {"name": "note", "type": "text"},
        {"name": "phone", "type": "text"}]}
    ]}
  ]
}
EOF
```

A few choices in there are worth a sentence each:

- Both image sizes set only a `width`, so each keeps the photo's shape. That matters when they share a `srcset`: give one a `height` too and it's cropped, and the browser would swap a cropped picture for an uncropped one as the window changes size. [Serve responsive images](/guides/responsive-images) has the detail.
- `"url": "/{slug}"` says where a page lives on your site. When rich text links a page, the HTML TachyonCMS writes points the link there.
- A call to action links a `page` rather than typing its path, so renaming a page can't leave a dead button. The `url` field is there for somewhere off the site.
- The `seo` group's limits match what search results show. A 161-character description is refused when it's saved, long before anyone notices it cut off in a search result.

Apply it. `tachyon schema apply` writes to the database, so run it with the server's own binary, through the `cms` service:

```sh run
docker compose run --rm -T -v "$PWD/schema.json:/schema.json:ro" cms schema apply /schema.json
```

```text
+ create media
+ create pages
+ create site
  folders isn't in the file; left as it is
  users isn't in the file; left as it is

Applied.
```

`folders` and `users` are built in, so they're never in your file, and apply leaves them alone.

## 3. Write the pages

Each document is a file: one folder per collection, and `globals/` for globals. Put the photo in `content/media`, with its alt text in a sidecar file beside it:

```sh run
mkdir -p content/media content/pages content/globals
mv harbour.jpg content/media/
echo '{"alt": "Fishing boats in the harbour at dawn"}' > content/media/harbour.jpg.json
```

Now the three pages. Blocks go in the front matter as a list, and each names its kind in `blockType`. A rich text field takes Markdown, an upload takes a path to the file, and a link to another page takes its slug:

```sh run
cat > content/pages/home.md <<'EOF'
---
title: Home
seo:
  description: A café on the harbour wall, open from seven every day but Monday.
layout:
  - blockType: hero
    heading: Coffee on the harbour wall
    intro: Open from seven, every day but Monday.
    image: ../media/harbour.jpg
  - blockType: text
    body: |
      We roast on Tuesdays and bake every morning. **Sit outside** when the tide's in.
  - blockType: cta
    heading: Coming over?
    label: How to find us
    page: visit
---
EOF
cat > content/pages/about.md <<'EOF'
---
title: About
seo:
  description: Two of us, one roaster and a kitchen the size of a boat.
layout:
  - blockType: text
    body: |
      We opened in 2019 in the old net loft. Ann runs the kitchen and Ben roasts the coffee.

      Everything we bake is made here, before the first boats come in.
  - blockType: cta
    heading: Hungry?
    label: Book a table
    url: https://bookings.example.com/harbour
---
EOF
cat > content/pages/visit.md <<'EOF'
---
title: Visit
seo:
  description: Where to park, and how to find the café on the harbour wall.
layout:
  - blockType: text
    body: Park on Quay Street and walk down the slipway. We're the blue door.
  - blockType: image
    image: ../media/harbour.jpg
    caption: The view from table four.
---
EOF
```

The file name is the slug, so these become `home`, `about` and `visit`. Then the global, with a menu that links pages by slug:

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
footer:
  note: Open every day but Monday.
  phone: 01632 960 123
---
EOF
```

## 4. Push the content

`tachyon content push` writes the folder over HTTP with an API key, through the same validation as any other write. Make a key that can write these three things and nothing else:

```sh run
TACHYON_API_KEY=$(curl -s -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"name": "content", "scopes": ["media:write", "pages:write", "site:write"]}' | jq -r .key)
export TACHYON_API_KEY
export TACHYON_SERVER=http://localhost:3000
```

The key goes in `TACHYON_API_KEY` because push reads it from there and never from a flag, which keeps it out of your shell history. Push:

```sh run
tachyon content push content
```

```text
+ upload media/harbour.jpg → media (16 KB)
+ create pages/about                  (pages/about.md)
+ create pages/visit                  (pages/visit.md)
+ create pages/home                   (pages/home.md)
+ create globals/site                 (globals/site.md)
pushed 5: 5 created, 0 updated, 0 unchanged, 0 failed; 1 upload
```

Push wrote the photo before the pages that use it, `visit` before the `home` page that links it, and the global after the pages its menu names. It orders writes by their links, so you never have to. (Your size in brackets will be your photo's.)

The image sizes are made in the background, a moment after the upload. Wait for them, for up to a minute, so the build in step 6 has them. The last check fails the step if they never came:

```sh run
for i in $(seq 60); do
  curl -sg 'localhost:3000/api/media?select[sizes]=true' | jq -e '.docs[0].sizes.large.formats.avif' > /dev/null && break
  sleep 1
done
curl -sg 'localhost:3000/api/media?select[sizes]=true' | jq -e '.docs[0].sizes.large.formats.avif' > /dev/null
```

## 5. Read a page back

This is the request the site will make for each page. `format=html` turns rich text into HTML, and `populate` trims the linked page in the call to action down to its slug:

```sh run
curl -sg 'localhost:3000/api/pages?where[slug][equals]=home&format=html&populate[pages][slug]=true&select[layout]=true' \
  | jq '.docs[0].layout[1:]'
```

```json
[
  {
    "blockType": "text",
    "body": "<p>We roast on Tuesdays and bake every morning. <strong>Sit outside</strong> when the tide&#39;s in.</p>",
    "id": "01a24c04-9d06-75dc-a4f6-1b9a3cbd8fef"
  },
  {
    "blockType": "cta",
    "heading": "Coming over?",
    "id": "01a24c04-9d06-75dc-a4f6-1b9b957cc80e",
    "label": "How to find us",
    "page": { "id": "01a24c04-9cfd-748d-a3cb-fbb7461a5bd1", "slug": "visit" }
  }
]
```

The hero, trimmed off here, carries the whole `media` document in `image`: its `alt`, `width` and `height`, and a URL for each size in each format. No key was needed. Published content in a collection with no [access rules](/access-rules) is readable by anyone, which is why the site can build without a secret. [Fetch content for your site](/guides/fetch-content#decide-whether-you-need-a-key) says when you'd want one.

## 6. Build the site

The site is a plain Astro project in `site/`. Start with its `package.json`, pinned to the Astro release we tested with:

```sh run
mkdir -p site/src/lib site/src/layouts site/src/components site/src/pages
cat > site/package.json <<'EOF'
{
  "name": "harbour-site",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "astro dev",
    "build": "astro build",
    "preview": "astro preview"
  },
  "dependencies": {
    "astro": "7.4.13"
  }
}
EOF
```

Every read goes through one small module. It runs at build time only, in Node, so the content routes' lack of CORS headers never comes into it (see [Call the API from a browser](/guides/call-from-the-browser) for why that matters elsewhere):

```sh run
cat > site/src/lib/tachyon.js <<'EOF'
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
EOF
```

A failed request stops the build with the status and the start of the answer. That's on purpose: a site built from half its content is worse than yesterday's site. `href` checks that `page` is an object, because a linked page the reader can't see comes back as a bare ID, and a link to it would go nowhere.

The layout reads the `site` global once per page, for the header and footer:

```sh run
cat > site/src/layouts/Base.astro <<'EOF'
---
import { cms, href } from '../lib/tachyon.js';
const { title, description } = Astro.props;
const site = await cms('globals/site?populate[pages][slug]=true');
---
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title} · {site.siteName}</title>
    {description && <meta name="description" content={description} />}
  </head>
  <body>
    <header>
      <a href="/">{site.siteName}</a>
      <nav>
        {site.menu?.filter(href).map((item) => <a href={href(item)}>{item.label}</a>)}
      </nav>
    </header>
    <main><slot /></main>
    <footer>
      <p>{site.footer?.note}</p>
      <p>{site.footer?.phone}</p>
    </footer>
  </body>
</html>
EOF
```

A photo becomes a `<picture>`: AVIF first, then WebP, then the JPEG it was uploaded as, each with both widths, and `width` and `height` so the page doesn't jump as it loads. A size whose job hasn't finished is `null`, so it's skipped:

```sh run
cat > site/src/components/Picture.astro <<'EOF'
---
const { image, sizes = '100vw' } = Astro.props;
const made = Object.values(image.sizes ?? {}).filter((s) => s?.url);
const srcset = (pick) => made.map((s) => `${pick(s).url} ${pick(s).width}w`).join(', ');
---
<picture>
  {made[0]?.formats?.avif && <source type="image/avif" srcset={srcset((s) => s.formats.avif)} sizes={sizes} />}
  {made[0]?.formats?.webp && <source type="image/webp" srcset={srcset((s) => s.formats.webp)} sizes={sizes} />}
  <img src={image.url} srcset={made.length ? srcset((s) => s) : undefined} sizes={sizes}
    width={image.width} height={image.height} alt={image.alt} />
</picture>
EOF
```

Each block kind gets a few lines of markup. Rich text arrives as HTML, which TachyonCMS has already escaped and whose links it has checked, so `set:html` puts it in as it is:

```sh run
cat > site/src/components/Blocks.astro <<'EOF'
---
import Picture from './Picture.astro';
import { href } from '../lib/tachyon.js';
const { layout = [] } = Astro.props;
---
{layout.map((block) => {
  switch (block.blockType) {
    case 'hero':
      return (
        <section class="hero">
          <h1>{block.heading}</h1>
          {block.intro && <p>{block.intro}</p>}
          {typeof block.image === 'object' && block.image && <Picture image={block.image} />}
        </section>
      );
    case 'text':
      return <section class="text" set:html={block.body} />;
    case 'image':
      return typeof block.image === 'object' && block.image && (
        <figure>
          <Picture image={block.image} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case 'cta':
      return (
        <section class="cta">
          <h2>{block.heading}</h2>
          <a href={href(block)}>{block.label}</a>
        </section>
      );
    default:
      return null;
  }
})}
EOF
```

`default` returns nothing, so a block kind you add to the schema later doesn't break the build before you've written its markup.

Last, one route makes every page. `getStaticPaths` reads them all, 100 at a time, and `home` becomes `/`:

```sh run
cat > 'site/src/pages/[...slug].astro' <<'EOF'
---
import Base from '../layouts/Base.astro';
import Blocks from '../components/Blocks.astro';
import { cms } from '../lib/tachyon.js';

export async function getStaticPaths() {
  const pages = [];
  for (let page = 1; ; page++) {
    const res = await cms(`pages?format=html&limit=100&page=${page}&populate[pages][slug]=true`);
    pages.push(...res.docs);
    if (!res.hasNextPage) break;
  }
  return pages.map((p) => ({ params: { slug: p.slug === 'home' ? undefined : p.slug }, props: { p } }));
}

const { p } = Astro.props;
---
<Base title={p.seo?.title ?? p.title} description={p.seo?.description}>
  {p.layout?.[0]?.blockType !== 'hero' && <h1>{p.title}</h1>}
  <Blocks layout={p.layout} />
</Base>
EOF
```

Install Astro and build:

```sh run
npm --prefix site install --no-audit --no-fund
npm --prefix site run build
```

```text
 generating static routes
  ├─ /index.html
  ├─ /visit/index.html
  ├─ /about/index.html
[build] 3 page(s) built
[build] Complete!
```

That's trimmed to the routes, with the clock times and timings taken off.

## 7. Check it works

Look at what the build made:

```sh run
grep -o '<nav>.*</nav>' site/dist/index.html
grep -o '<source type="image/avif"[^>]*>' site/dist/visit/index.html
```

```text
<nav><a href="/">Home</a><a href="/about">About</a><a href="/visit">Visit</a></nav>
<source type="image/avif" srcset="http://localhost:3000/api/media/file/harbour-800x533.avif 800w, http://localhost:3000/api/media/file/harbour-480x320.avif 480w" sizes="100vw">
```

Then see it in a browser:

```sh
npm --prefix site run preview
```

Open `http://localhost:4321`. The pages are unstyled, on purpose: the markup is yours to style however you like.

The photos load from TachyonCMS itself, at the address in `TACHYON_PUBLIC_URL`, so the CMS has to be reachable wherever the site is. When you deploy, either run TachyonCMS where visitors can reach it, or point the `media` collection at a [public bucket](/storage#public-buckets) and the URLs in every answer go straight to the bucket.

## 8. Change something

Here's the loop an editor's change goes through. Change the hero's heading in `home.md`, push, and build:

```sh run
sed -i.bak 's/heading: Coffee on the harbour wall/heading: Coffee and crab on the harbour wall/' content/pages/home.md && rm content/pages/home.md.bak
tachyon content push content
npm --prefix site run build > /dev/null
grep -o '<h1>[^<]*</h1>' site/dist/index.html
```

```text
= media/01a24c09-e000-7157-91cb-1412841495c3 (media/harbour.jpg)
= globals/site
= pages/about
~ update pages/home: layout
= pages/visit
pushed 5: 0 created, 1 updated, 4 unchanged, 0 failed
<h1>Coffee and crab on the harbour wall</h1>
```

Push compared every file with what's stored and sent only the field that changed, `layout`. The photo was matched by its bytes, so it wasn't uploaded twice.

Nothing rebuilds the site on its own when content changes. TachyonCMS has no webhooks yet. [Keep a static site up to date](/guides/static-site-updates) covers the ways around that: build on a schedule, build from CI after a push, or render on request.

## Clean up

Stop the containers, and delete the database and the uploaded files with them:

```sh
docker compose down -v
```

Your project folder keeps everything else: the schema, the content and the site. If you're going on to the blog, skip the clean-up. If you've already done it, [Add a blog to it](/tutorials/info-website-with-blog#start-from-part-one) starts by bringing the content back.

## Next

- [Add a blog to it](/tutorials/info-website-with-blog): posts, authors, categories, an RSS feed, and drafts you can preview.
- [Blocks](/blocks): every option a blocks field takes, and shared blocks.
- [Content as files](/content-files): everything `tachyon content push` and `pull` can do.
- [Keep a static site up to date](/guides/static-site-updates): rebuilding when the content changes.
