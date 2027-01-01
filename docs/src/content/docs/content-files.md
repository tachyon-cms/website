---
title: Content as files
description: "Keep posts as Markdown in Git, push them to a server with tachyon content push, and pull its content back to a folder to back up, edit or move. New in v0.4.0."
---

Some content belongs next to the code. Docs, changelog entries, a blog that three developers write in their editors: you'd rather keep it in Git, review it in a pull request and ship it from CI than paste it into a form. `tachyon content push` takes a folder of Markdown and JSON files and creates or updates a document for each one. `tachyon content pull` goes the other way, so you can back a server up, edit what's on it, or carry a whole site from staging to production.

:::note[New in v0.4.0]
The `tachyon content` commands arrived in v0.4.0. v0.3.0 has neither.
:::

Rather watch first? [Your posts as Markdown in Git](https://www.youtube.com/watch?v=sGIyjDEV-n4) pushes a folder, pushes it again to write nothing, publishes, and pulls it all back out, on v0.4.0, with captions.

Both commands talk to a running server over HTTP with an [API key](/api-keys), the way your site does. They never open the database and never read `tachyon.toml`, so they work from a laptop or a CI job against a server anywhere. Every write goes through the same [access rules](/access-rules) and validation as any other write through the API.

## Lay out a folder

One folder per collection, one file per document:

```text
content/
  authors/ann.md
  posts/hello-world.md
  posts/lighthouse.md
  posts/winter-hours.md
  posts/img/harbour.jpg
```

The first folder under `content/` names the collection. Deeper folders are yours to organize with. Globals go in `globals/`, named by their slug. Files and folders starting with `.` or `_`, and `node_modules` below the first level, are skipped, so `_drafts/` and `.git` stay out of it.

The collections behind this example: `media` takes images and has an `alt` field, `authors` has a `name` and a slug, and `posts` keeps [drafts](/drafts) and has a title, slug, summary, author, cover image and a rich text body. The examples from here to [Pull](#pull) run, in order, against a fresh server, so this signs in as the Admin first. Setup needs the server's one-time token, so set `$SETUP_TOKEN` first, as [Install](/install#get-the-setup-token) shows:

```sh run
TOKEN=$(curl -s -X POST localhost:3000/api/setup -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}' > /dev/null &&
  curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": true}' | jq -r .token)
export TOKEN
curl -s -X POST localhost:3000/api/admin/collections -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"slug": "media", "upload": {"mimeTypes": ["image/*"]}, "fields": [{"name": "alt", "type": "text"}]}' > /dev/null
curl -s -X POST localhost:3000/api/admin/collections -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"slug": "authors", "fields": [{"name": "name", "type": "text", "required": true}, {"name": "slug", "type": "slug", "from": "name"}]}' > /dev/null
curl -s -X POST localhost:3000/api/admin/collections -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"slug": "posts", "versions": {"drafts": true}, "fields": [
        {"name": "title", "type": "text", "required": true},
        {"name": "slug", "type": "slug", "from": "title"},
        {"name": "summary", "type": "text"},
        {"name": "author", "type": "relationship", "relationTo": "authors"},
        {"name": "cover", "type": "upload", "relationTo": "media"},
        {"name": "body", "type": "richText", "relationTo": ["posts", "media"], "upload": {"collections": {"media": {}}}}
      ]}' > /dev/null
```

A post is front matter, then the body:

```md
---
title: Hello world
author: ann
cover: img/harbour.jpg
---
We were back by six, with the boats tied up and the nets drying on the wall.

![Fishing boats in the harbour at dawn](img/harbour.jpg)

The next post covers the [walk out to the lighthouse](doc:posts/lighthouse).
```

The file name is the slug, `author: ann` names an author by slug, and the image is a path beside the post. `doc:posts/lighthouse` is a link by slug, as in [Markdown input](/markdown-input#extensions). `lighthouse.md` is a short post of the same shape. `winter-hours.md` isn't ready yet, so its front matter says `_status: draft`.

The commands need a key and the server's address. The key comes from `TACHYON_API_KEY` only, never a flag, so it stays out of your shell history and CI logs. The address comes from `--server` or `TACHYON_SERVER`. This key can write the three collections:

```sh run
curl -s -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name": "content", "scopes": ["posts:write", "authors:write", "media:write"]}' \
  | tee key.json
```

```json
{"createdAt":"2026-12-04T10:10:22.159842Z","expiresAt":null,"id":"01a24088-934f-762f-9e81-6f2e91d4be94","key":"tcy_k2p26d5w_…","lastUsedAt":null,"name":"content","scopes":["posts:write","authors:write","media:write"]}
```

The key is shown once. Keep it in the environment:

```sh run
TACHYON_API_KEY=$(jq -r .key key.json)
export TACHYON_API_KEY
export TACHYON_SERVER=http://localhost:3000
```

`http://` is only for a server on your own machine. Anywhere else, the key travels on every request, so the address must be `https://`. Every server on this page runs on this machine; yours will have an `https://` address.

## First push

```sh run
tachyon content push content
```

```text
+ upload posts/img/harbour.jpg → media (16 KB)
+ create authors/ann                  (authors/ann.md)
+ create posts/lighthouse             (posts/lighthouse.md)
+ create posts/winter-hours           (posts/winter-hours.md)
+ create posts/hello-world            (posts/hello-world.md)
pushed 4: 4 created, 0 updated, 0 unchanged, 0 failed; 1 upload
```

Everything was new, so everything was created. `hello-world` came last: it links to `lighthouse`, so it waited until `lighthouse` existed. In `posts`, which has drafts, each post is created as a draft: nothing is live until you [publish](#publish).

`--collection posts` pushes only that folder. Repeat it for more.

## Push again

Run it again with nothing changed:

```sh run
tachyon content push content
```

```text
= media/01a24088-9395-70bd-9efb-072c3a8d3848 (posts/img/harbour.jpg)
= authors/ann
= posts/hello-world
= posts/lighthouse
= posts/winter-hours
pushed 4: 0 created, 0 updated, 4 unchanged, 0 failed
```

`=` means push compared the file with the server's copy and found nothing to send. Each file is matched by its `id` when it has one, otherwise by its slug, and an image by a hash of its bytes. When something does differ, push sends only the fields that changed, and the server checks again under its own lock. If the server finds nothing new either, it writes nothing: no new version, no `updatedAt` change. You can push from CI on every commit and the history shows only real edits.

![Push reads every file first, and a bad file fails before anything is sent. It matches each file to a document by id, else by slug, and each image by a hash of its bytes. If the key can't do everything the run needs, it stops before any write, with exit 2. Otherwise it uploads the images the server doesn't have, then writes in link order: create, update only what changed, or send nothing. With --publish it then publishes, linked documents first and loops together, or says why not. It ends with the summary line and exit 0 or 1.](../../assets/diagrams/content-push.svg)

*One push, from the folder to the server. A dry run stops before the uploads.*

## Front matter

Each key is a field name, written the way the API takes it:

- The slug field goes by its own name (`slug`, `handle`, whatever the collection calls it). Leave it out and the file name is the slug.
- A rich text value in front matter is Markdown. The body goes to the collection's one top-level rich text field. With several, `_body: <field>` picks one. When a collection has several, pull puts the first of them, in field order, that holds something in the body, and the others in front matter as Markdown. It writes `_body`, after `id` and `_status`, only then, and only when the body isn't blank. Before v0.7.0, pull wrote such documents as JSON.
- A relationship is a slug, `ann`, or `authors/ann` when the field links several collections, or `{id: <uuid>}`. A list of them for `hasMany`.
- An upload field takes a path relative to the file, `media:<id>`, or `{id: <uuid>}`.
- `_status: draft` keeps a document a draft when you push with `--publish`.

`no`, `yes`, `on` and `off` stay strings, never booleans. `2026-10-28` stays a string too, which is what a date field with `dateOnly` takes; a date field without it needs a date and time, `2026-10-28T09:00:00Z`. `010` is the number 10 only in a number field; anywhere else it's the string you wrote.

A key that isn't a field fails the file before anything is sent, and so do the fields the server sets:

```text
✗ posts/tides.md: `subtitle` isn't a field of posts this key can see
✗ posts/tides2.md: status is set by publishing; rename the field
✗ posts/tides3.md: `createdAt` is set by the server
✗ posts/tides4.md: author: `authors/bob` isn't a document you can read
```

A `select` or `radio` value the schema doesn't list fails too, in a dry run as well, with the server's own words: `✗ features/admin.md: stage: expected one of: today, headed`. So does a required field left blank, in a collection without drafts: `is required`.

The file only sets what it names. Fields a file doesn't set are never sent, so an editor's work in them is safe. For a field the file does set, the file wins: push doesn't check whether someone changed it since the last push. Here an editor changes the lighthouse post's title and adds a summary (the Admin's token stands in for the editor), and the file has no `summary`:

```sh run
LIGHTHOUSE=$(curl -sg 'localhost:3000/api/posts?where[slug][equals]=lighthouse&draft=true' \
  -H "authorization: Bearer $TOKEN" | jq -r '.docs[0].id')
export LIGHTHOUSE
curl -s -X PATCH localhost:3000/api/posts/$LIGHTHOUSE -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Out to the lighthouse", "summary": "Two miles, there and back."}' > /dev/null
tachyon content push content
```

```text
= media/01a24088-9395-70bd-9efb-072c3a8d3848 (posts/img/harbour.jpg)
= authors/ann
= posts/hello-world
~ update posts/lighthouse: title
= posts/winter-hours
pushed 4: 0 created, 1 updated, 3 unchanged, 0 failed
```

The title went back to the file's. The summary stayed.

Take a key out of a file and the server keeps its value. To clear a field, set it to `null`. With `summary: null` in `lighthouse.md`, the editor's summary goes:

```text
~ update posts/lighthouse: summary
```

A blank body is different: it leaves the rich text field as it is.

A `.md` or `.json` file can be up to 2 MiB, and its front matter up to 64 KiB. A bigger file fails before anything is sent:

```text
✗ posts/big.md is over 2 MiB
```

## Images

Put an image next to your posts and point at it, as `![alt](img/harbour.jpg)` in the body or `cover: img/harbour.jpg` in front matter. Push uploads it to the field's upload collection and writes the post with a link to the upload. The alt text in the Markdown becomes the new upload's `alt`, when the collection has one. An upload that already exists keeps its own; change that in its [sidecar](#upload-folders). If a field rule keeps your key from setting `alt` on a new upload, the post fails before anything is uploaded: ``✗ posts/slipway.md: body: line 4: `b.png`: this key can't create `alt` in media``. Any other post naming the same file fails with it, saying the file wasn't uploaded.

An image is uploaded once. Push hashes the file and asks the server for an upload with the same bytes first, so `hello-world.md` naming `harbour.jpg` twice made one upload, and every push since prints `= media/<id> (posts/img/harbour.jpg)`. A colleague's clone finds the same upload. `media:<id>` written by hand passes through untouched.

Where a field takes uploads from several collections, push needs to know which one a new image goes to. From v0.7.0, an image inside one of those collections' folders, such as `photos/b.png`, goes to that collection, which is where `pull --files` puts them. For any other image, `--upload-to <collection>` says which. With neither, the file fails with `could go to media or photos; choose one with --upload-to, or put it in that collection's folder`.

An image with fields, such as a caption, is a [directive](/markdown-input#images) with the path where the id would go, new in v0.7.0:

```md
::media:../photos/b.png{caption="The harbour"}
```

Push uploads the file and writes `::media:photos/<id>{caption="The harbour"}`, keeping the fields. The fields are checked against the collection the file's folder names, `photos` here, or the field's first upload collection when the folder names none. Pull with `--files` writes it back as a path. Only the one-line form takes a path: the body form, `:::media:…`, which holds text, still needs an id, and a path there fails with ``a local file's directive stands alone: `::media:<path>{…}` ``.

Images come only from inside the folder you push. A path that climbs out, an absolute path, a symlink, or anything under a dot-name or `_`-name fails the file before anything is read. Here's a dry run of a post that says `![The tide table](../.env)`. The first line, counting what the walk skipped, only shows in a dry run:

```text
! 2 hidden names skipped (dot-files, _-names, node_modules)
✗ posts/tides.md: body: line 4: `.env` is hidden from content push; images can't come from dot-files or folders
```

An image over its collection's `filesizeLimit`, or 1 GiB where there's none, fails its file before it's read.

Links to local files that aren't images, like `[the brochure](./brochure.pdf)`, aren't uploaded yet:

```text
✗ posts/tides6.md: body: line 4: `./brochure.pdf`: links to local files aren't uploaded yet; upload it and link media:<id>, or use an upload field
```

### Upload folders

In an upload collection's folder, each file is a document. Its fields go in a sidecar beside it, named after it with `.json` on the end, as `pull --files` writes them. `media/card.png` with `media/card.png.json` holding `{"alt": "A rowing boat on the slipway"}`:

```text
+ upload media/card.png → media (50 KB)
pushed 1: 1 created, 0 updated, 0 unchanged, 0 failed; 1 upload
```

The sidecar is where you change an upload's fields. Edit its `alt` and push again:

```text
~ update media/01a24088-9df9-763a-a3b1-c205410435df: alt
pushed 1: 0 created, 1 updated, 0 unchanged, 0 failed
```

A file with no sidecar is pushed with no fields of its own. A `.md` or `.json` in an upload folder with no file beside it fails: an upload needs its file.

### Upload collections with drafts

When the upload collection has drafts too, `--publish` publishes each image before the posts that use it, since a published post can only link to a published image. Here `media` and `posts` both have drafts, and the key has `media:publish` as well as `posts:publish`:

```text
+ upload posts/img/boat.png → media (50 KB)
+ create posts/rock-pools             (posts/rock-pools.md)
^ publish media/01a24088-a414-7485-9dba-d251b40efeaf
^ publish posts/rock-pools
pushed 1: 1 created, 0 updated, 0 unchanged, 0 failed; 1 upload; 2 published
```

An image an editor has changed is held back like any document, when the change is in a field your files don't set. A post whose image has never been published waits with it. Here `gulls.md` brought a new image in a push without `--publish`, an editor then changed its `alt`, and the next push ran with `--publish`:

```text
= media/01a24088-a4f1-7275-8705-f69f05a56dc8 (posts/img/gull.png)
= media/01a24088-a414-7485-9dba-d251b40efeaf (posts/img/boat.png)
= posts/gulls
! media/01a24088-a4f1-7275-8705-f69f05a56dc8: not published; the draft and your files differ on alt
! posts/gulls: not published; its image media/01a24088-a4f1-7275-8705-f69f05a56dc8 isn't published
= posts/rock-pools
! media/01a24088-a414-7485-9dba-d251b40efeaf: not published; the draft and your files differ on alt
pushed 2: 0 created, 0 updated, 2 unchanged, 0 failed; 3 not published
```

The editor had changed the `alt` of `rock-pools`'s image too, so that image is held as well. `rock-pools` itself stays live: its image's published copy is still there to link to. Publish the image with `POST /api/media/{id}/publish`, or put its `alt` in your files, and push again.

## Check first, then publish

### Dry run

`--dry-run` shows what a push would do and changes nothing. Its lines are the real run's, with four differences:

- A publish it expects says so: `^ publish posts/lighthouse (forecast)`.
- On a server that doesn't take ids on create, a new document has no id to show yet: `+ create authors/ann (this server doesn't take ids on create)`.
- It adds a line counting the hidden names the walk skipped, when there are any.
- It can't see the server's own validation. Here `authors/cara.json` leaves the required `name` empty and a new post links it by id. The dry run passes, and the real run fails both:

```text
+ create authors/cara                 (authors/cara.json)
+ create posts/rock-pools             (posts/rock-pools.json)
pushed 2: 2 created, 0 updated, 0 unchanged, 0 failed
```

```text
✗ authors/cara.json: name: is required
✗ posts/rock-pools.json: author: `authors/cara` wasn't written: its file failed
pushed 2: 0 created, 0 updated, 0 unchanged, 2 failed
```

So a pull request check that runs `--dry-run` catches what push can see for itself (unknown fields, missing links, paths, scopes), and the exit code says so, but not a value the server will refuse.

### Publish

`--publish` publishes each document after its write, in collections with drafts. The key needs `posts:publish` (or `*:publish`) as well. Without it, push stops before writing anything:

```text
posts: this key can't publish; give it posts:publish (or *:publish)
```

With a key that has `["posts:write", "posts:publish", "authors:write", "media:write"]`, a dry run shows what would go live:

```sh run
TACHYON_API_KEY=$(curl -s -X POST localhost:3000/api/auth/keys -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name": "publisher", "scopes": ["posts:write", "posts:publish", "authors:write", "media:write"]}' | jq -r .key)
export TACHYON_API_KEY
tachyon content push content --dry-run --publish
```

```text
= media/01a24088-9395-70bd-9efb-072c3a8d3848 (posts/img/harbour.jpg)
= authors/ann
= posts/lighthouse
! posts/lighthouse: not published; the draft and your files differ on summary
= posts/hello-world
= posts/winter-hours
! posts/winter-hours: not published; its file says `_status: draft`
! posts/hello-world: not published; body links to a document that isn't published
pushed 4: 0 created, 0 updated, 4 unchanged, 0 failed; 3 not published
```

The real run prints the same lines:

```sh run
tachyon content push content --publish
```

 Three posts, three reasons, none of them a failure, and the exit code is still 0.

- Edits your files didn't make. An editor added a summary to the lighthouse draft, and the file doesn't set `summary`. Publishing would put the editor's unreviewed edit live under your name, so push leaves it. Publish it with `POST /api/{collection}/{id}/publish`, or add the field to the file.
- `_status: draft`. The file says it isn't ready.
- A link to something unpublished. A published document can only link to published ones, so `hello-world` waits for `lighthouse`.

A [scheduled](/scheduling) document isn't published either: the editor's schedule wins.

With the editor's `summary` added to `lighthouse.md`, one push publishes both. Push publishes `lighthouse` first, so `hello-world` has something live to link to:

```sh run
cat > content/posts/lighthouse.md <<'EOF'
---
title: The walk out to the lighthouse
author: ann
summary: Two miles, there and back.
---
Two miles along the breakwater, with the wind behind you on the way back.
EOF
tachyon content push content --publish
```

```text
= media/01a24088-9395-70bd-9efb-072c3a8d3848 (posts/img/harbour.jpg)
= authors/ann
= posts/lighthouse
^ publish posts/lighthouse
= posts/hello-world
^ publish posts/hello-world
= posts/winter-hours
! posts/winter-hours: not published; its file says `_status: draft`
pushed 4: 0 created, 0 updated, 4 unchanged, 0 failed; 2 published, 1 not published
```

A document whose draft already matches what's live prints `=` and isn't published again:

```sh run
tachyon content push content --publish
```

```text
= media/01a24088-9395-70bd-9efb-072c3a8d3848 (posts/img/harbour.jpg)
= authors/ann
= posts/lighthouse
= posts/hello-world
= posts/winter-hours
! posts/winter-hours: not published; its file says `_status: draft`
pushed 4: 0 created, 0 updated, 4 unchanged, 0 failed; 1 not published
```

### Drafts that link each other

A publish refuses a draft that links a document that isn't live yet, so two drafts that link each other can't go live one at a time. Push spots the loop and publishes them together, through [`POST /api/publish-batch`](/drafts#drafts-that-link-each-other). Here `tide-tables.md` links `harbour-walk` in its body, and `harbour-walk.md` links back:

```text
+ create posts/harbour-walk           (posts/harbour-walk.md)
+ create posts/tide-tables            (posts/tide-tables.md)
^ publish posts/harbour-walk (with 1 other)
^ publish posts/tide-tables (with 1 other)
pushed 2: 2 created, 0 updated, 0 unchanged, 0 failed; 2 published
```

Push says where each one stands only once the loop is settled, so these lines come after the rest of the run. The documents a loop links go first, and so do loops that other loops link. A draft that links into a loop without being on it gets its own publish once the loop is live.

It's all or none for each loop. If one member can't go live, because it also links a draft outside the loop, say, it keeps its `not published` line, and push tries the rest of the loop without it. A loop through more than 100 documents isn't sent: its members get `not published; on a loop of links through more than 100 documents`. `--dry-run` forecasts the same lines, ending `(with 1 other, forecast)`.

## Pull

`tachyon content pull <folder>` writes what's on the server to a folder that push reads back. The key needs read access; to get drafts it needs to read drafts too, which `posts:write` does. A key that reads only some drafts [skips the documents whose draft it can't read](#drafts-the-key-cant-read).

Say the editor has started on the lighthouse post again, so its draft now differs from what's live:

```sh run
curl -s -X PATCH localhost:3000/api/posts/$LIGHTHOUSE -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"title": "Out to the lighthouse and back"}' > /dev/null
```

### A backup in JSON

```sh run
tachyon content pull backup
```

```text
! media: an upload collection; pull it with --files
+ authors/ann.json
+ posts/hello-world.json
+ posts/winter-hours.json
+ posts/lighthouse.json
pulled 4: 4 written, 0 failed
```

JSON keeps everything exactly as stored: links as ids, rich text as its JSON tree, and for a document with unpublished edits, the published copy in `_published` beside the draft. `backup/posts/hello-world.json`, trimmed:

```json
{
  "id": "01a24088-93a3-70d0-85ad-f7d89a7a5027",
  "_status": "published",
  "title": "Hello world",
  "slug": "hello-world",
  "author": "01a24088-9398-76da-bec5-8048c2227d68",
  "cover": "01a24088-9395-70bd-9efb-072c3a8d3848",
  "body": {
    "content": [
```

Push a JSON pull straight back to the same server and nothing changes. When a file's `_published` differs from what's live, restoring it needs `--publish`, since push has to publish to restore it.

### Markdown to edit

`--markdown` writes documents you can edit, and `--files` brings the uploads with them:

```sh run
tachyon content pull moved --markdown --files
```

```text
+ media/harbour.jpg
+ media/harbour.jpg.json
+ authors/ann.json
+ posts/hello-world.md
+ posts/winter-hours.md
! posts/lighthouse.json: written as JSON; Markdown would lose the published copy, which differs from the draft
+ posts/lighthouse.json
pulled 5: 5 written, 0 failed
```

`moved/posts/hello-world.md`:

```md
---
id: 01a24088-93a3-70d0-85ad-f7d89a7a5027
_status: published
title: Hello world
slug: hello-world
author: ann
cover: ../media/harbour.jpg
---
We were back by six, with the boats tied up and the nets drying on the wall.

![Fishing boats in the harbour at dawn](../media/harbour.jpg)

The next post covers the [walk out to the lighthouse](doc:posts/lighthouse).
```

The upload sits in `media/harbour.jpg` with its fields beside it in `media/harbour.jpg.json`:

```json
{
  "id": "01a24088-9395-70bd-9efb-072c3a8d3848",
  "alt": "Fishing boats in the harbour at dawn",
  "focalX": 50,
  "focalY": 50
}
```

Pushed back to the same server, the folder writes nothing: five `=` lines.

```sh run
tachyon content push moved
```

Without `--files`, uploads stay as ids, `cover: media:media/<id>`, which only the server you pulled from knows. That's fine for editing and pushing back to the same server. To move a site, pull with `--markdown --files`.

### Why some files are JSON

`--markdown` never loses anything. Before writing a `.md`, pull reads it back the way push would, and when a field wouldn't come out as stored, it writes that document as JSON and says why. So a `--markdown` folder can hold both:

- A document with unpublished edits. A `.md` holds one copy, and the lighthouse post had a published copy and a different draft.
- Rich text Markdown can't say, such as a superscript: `! posts/winter-hours.json: written as JSON; Markdown would lose a superscript at content.0.content.1 in body`.
- A collection with no top-level rich text field, like `authors`. That one's written as JSON without a word. Before v0.7.0, a collection with two or more was too.

When a document moves between the two, pull removes the old file, as long as it carries that document's `id`, and prints a `-` line. After the lighthouse draft was published, the next pull wrote it as Markdown again:

```text
+ posts/lighthouse.md
- posts/lighthouse.json
```

Any other file is left alone. After a run, pull lists the files in the folders it pulled that it didn't write, with `?`. A file you wrote yourself, with no `id`, gets `? posts/stray.md: not written by this pull; left as it is`. Other files in a post folder, images mostly, are listed too: what pull writes points at upload folders or ids, never at them. Pull a site into the folder you pushed it from, and each original gets `? posts/img/boat.png: nothing this pull wrote points at it; left as it is`, so you can see what to clean up.

### Drafts the key can't read

New in v0.6.0. Some keys read drafts only where a rule lets them: an Author's key reads the drafts of their own documents, and a key under `"readDrafts": {"title": {"equals": "open"}}` reads only matching ones. Such a key can still read the published copy of a document whose draft is hidden from it. Pull skips that document rather than write the published copy as if it were the working copy, since someone may have a newer draft behind it. Here a key like that pulls `notes`:

```text
! notes: 2 skipped; their drafts are hidden from this key
+ notes/live.json
+ notes/fresh.json
? notes/edited.json: its draft is hidden from this key; left as it is
pulled 4: 2 written, 0 failed, 2 skipped
```

With one, the line is `! notes: 1 skipped; its draft is hidden from this key`. Skipping isn't a failure, so the exit code stays `0`. A key that reads every draft pulls as it always did. Pull tells which documents to skip from the [`_draftHidden`](/drafts#read-drafts-with-drafttrue) mark on the list it reads, so it costs no extra requests.

`notes/edited.json` came from an earlier pull, and pull leaves it as it is. It never writes, overwrites or removes a skipped document's file: any file holding the document's `id`, under any name and in any subfolder, and whatever sits at the name the document has now. Another document can't take those names either. Say a skipped note is live as `same`, and a note the key can read now has the slug `same` too. The readable one is written by its id instead:

```text
! notes/01a29693-6fd9-73fb-a9e1-350dff0d8753.json: another document already took same
+ notes/01a29693-6fd9-73fb-a9e1-350dff0d8753.json
```

If a file at its id's name holds the skipped note's `id` too, it isn't written at all, and that counts as a failure, with exit code `1`:

```text
✗ notes/01a29693-6fd9-73fb-a9e1-350dff0d8753.json: another document already took same, and this name too; not written
```

A file pull can't tie to the document, such as one under another name with its `id` removed, is treated like any other file pull didn't write.

To find those files, pull reads the collection's whole folder first. If it can't, it can't tell which files belong to the skipped documents, so it writes nothing of that collection, carries on with the rest and exits `1`:

```text
✗ notes: couldn't look for the files of the documents it skips, so none was written: can't read notes/locked: Permission denied (os error 13)
pulled 0: 0 written, 0 failed, 1 collection failed
```

Before v0.6.0, a draft list left these documents out altogether, so pull passed over them without a word and listed their files as `not on the server (or not readable with this key)`.

### What pull leaves out

Version history, schedules and the trash stay on the server. Users come only when you name them with `--collection users`, and then as JSON, without passwords; push skips a `users` folder. Upload collections come only with `--files`. Globals come with `--globals`, or when you name one.

Pull writes a file over 2 MiB, which push won't read back, and warns you. That mostly happens to a long document with unpublished edits, whose JSON carries both copies.

Pull lists a whole collection before it writes a file of it, so it holds the collection in memory: up to 100,000 documents, and 512 MiB once they're read. Past either, that collection fails and pull carries on with the rest. `--max-documents 250000` raises the count, and the memory allowed grows with it, 512 MiB for every 100,000.

### Between servers

A JSON file links by id, and ids belong to the server they came from. So JSON moves to another server only when that server keeps the ids it's sent, which needs [`allow_id_on_create`](/reference/config#top-level-keys) on there.

Without it, push checks every link by id before it writes, and a file that names a document the target doesn't have fails. Here a JSON pull from staging goes to production, which doesn't take ids on create. The dry run and the real run print the same lines:

```sh
tachyon content push jsonmove --dry-run --server http://localhost:3014
```

```text
✗ posts/hello-world.json: author: no document 01a24088-9398-76da-bec5-8048c2227d68 in authors here
✗ posts/hello-world.json: cover: no document 01a24088-9395-70bd-9efb-072c3a8d3848 in media here
✗ posts/hello-world.json: body: no document 01a24088-9395-70bd-9efb-072c3a8d3848 in media here
✗ posts/hello-world.json: body: `posts/lighthouse.json` wasn't written: its file failed
✗ posts/lighthouse.json: author: no document 01a24088-9398-76da-bec5-8048c2227d68 in authors here
✗ posts/winter-hours.json: author: no document 01a24088-9398-76da-bec5-8048c2227d68 in authors here
~ media/01a24088-9b19-7745-ab0a-b03c25b76692: matched by hash
= media/01a24088-9b19-7745-ab0a-b03c25b76692 (media/harbour.jpg)
~ authors/ann: matched by slug; its id here is 01a24088-9b1c-77bb-8775-25143b6b9d5b
= authors/ann
pushed 5: 0 created, 0 updated, 2 unchanged, 3 failed
```

`--markdown` moves by slug instead, so use `pull --markdown --files` to move a site, as in [From staging to production](#from-staging-to-production). Documents with unpublished edits still come as JSON: publish them first, or turn `allow_id_on_create` on at the other end. Before v0.7.0, uploads in a field or body that takes several upload collections stayed ids, and so did an upload node with fields, `::media:<collection>/<id>{…}`. Both are paths now, and the folder each file sits in tells push its collection.

With `allow_id_on_create` on, a JSON pull moves in one push, links by id and all, and with `--files` its uploads keep their ids too. Push writes each document before the ones that link to it, as it does for links by slug:

```text
+ upload media/harbour.jpg → media (16 KB)
+ create authors/ann                  (authors/ann.json)
+ create posts/lighthouse             (posts/lighthouse.json)
+ create posts/winter-hours           (posts/winter-hours.json)
+ create posts/hello-world            (posts/hello-world.json)
pushed 5: 5 created, 0 updated, 0 unchanged, 0 failed; 1 upload
```

Lists sort by `id DESC` by default, and the server's own ids grow with time, so that's newest first. Ids you bring with you don't, so those documents land in the list by their id, not by when they were made. Sort by `createdAt` when order matters.

## After upgrading

The server keeps two hashes of every upload, which is how push finds an image again. Files stored before the upgrade get theirs from a background job, and until it has finished, push can't find them by their bytes. What it does in the meantime depends on how the file is named.

A file in an upload folder with a sidecar `id`, as `pull --files` writes it, is found by that id. Push replaces the stored file in place with the same bytes, on its own document, so every post still points at it:

```text
~ replace media/card.png → media/01a24088-9df9-763a-a3b1-c205410435df (50 KB)
~ replace media/harbour.jpg → media/01a24088-9395-70bd-9efb-072c3a8d3848 (16 KB)
pushed 8: 0 created, 0 updated, 8 unchanged, 0 failed; 2 uploads
```

The next push prints `=` for each of them. Where the upload collection keeps [versions](/versions), the replace records one.

An image a post names by path has no id to go on. While the collection still has files the server hasn't hashed, push won't upload it, since it would make a second copy of a file that's already there:

```text
✗ posts/hello-world.md: cover: `img/harbour.jpg`: media still has files the server hasn't hashed; push again once it has, or this would upload a second copy
✗ posts/hello-world.md: body: line 8: `img/harbour.jpg`: media still has files the server hasn't hashed; push again once it has, or this would upload a second copy
```

The rest of the run goes on. A file the job gave up on, marked [`hashSkipped`](/uploads#files-stored-before-the-upgrade), doesn't hold push up, and nor does an upload document with no file. Once the job has finished, the same push uploads nothing and links the file that's there: `= media/01a24088-9395-70bd-9efb-072c3a8d3848 (posts/img/harbour.jpg)`. So after an upgrade, let the job finish before your first push.

One case doesn't match even then. An image first uploaded through the API before the upgrade, which the server changed on the way in (stripping its EXIF data, say), was hashed as stored. A copy of the original from your disk has different bytes, so push uploads it again as a second document. A file pulled with `--files` is the stored one, and matches.

## Renames and deletes

Push never deletes. A document with no file stays on the server.

Rename a file that has no `id` and push sees a new document:

```text
+ create posts/lighthouse-walk        (posts/lighthouse-walk.md)
```

That's a second post. To rename one, set `id:` in the front matter and change `slug:`, or delete the old document with `DELETE /api/posts/{id}`.

When the slug changes on the server, the next pull writes the new file and flags the old one:

```text
+ posts/lighthouse-walk.md
? posts/lighthouse.md: now written as posts/lighthouse-walk.md; delete the old file
```

Delete it before you push. Two files naming one document fail both:

```text
✗ posts/lighthouse-walk.md: `posts/lighthouse.md` names the same document
✗ posts/lighthouse.md: `posts/lighthouse-walk.md` names the same document
```

A document an editor moved to the [trash](/trash) comes back as a new document on the next push, as long as its file is still in the folder:

```text
+ create posts/winter-hours           (posts/winter-hours.md)
```

To delete a document, delete the file too.

A collection with no slug field, like a `folders` collection of names, can only be matched by id. Pull writes those files by id, and another server takes them only with `allow_id_on_create` on. Without it, push fails each file before writing, rather than create a copy it could never find again:

```text
✗ folders/01a24088-9661-7726-b319-e69f6561219d.json: this server doesn't take ids on create and folders has no slug field; turn on allow_id_on_create, or add a slug field
```

With it on, a trashed document in such a collection doesn't come back. Its id is taken, so the file fails until you give it a new id or remove it:

```text
✗ folders/01a24088-9661-7726-b319-e69f6561219d.json: that id is taken here (in use, trashed or deleted); give the file a new id or remove it
```

## Errors and exit codes

Each document gets one line. The symbol says what happened:

| Symbol | Command | Means | Stream |
|---|---|---|---|
| `+` | push | Created, or uploaded | stdout |
| `+` | pull | Written | stdout |
| `~` | push | Updated, naming the fields; a file replaced in place, `~ replace media/… → media/<id>`; or matched under another id | stdout |
| `=` | push | Unchanged, nothing sent | stdout |
| `^` | push | Published | stdout |
| `-` | pull | Removed: the same document's old `.md` or `.json` | stdout |
| `!` | both | Not published, written as JSON, or skipped. Not a failure. | stderr |
| `?` | pull | A file pull didn't write, left as it is | stderr |
| `✗` | both | Failed | stderr |

The last line counts it all, publishes included (`2 published, 1 not published`), and goes to stdout. A failure names the file and, where there is one, the field and line. Here the folder pushed was called `bad`:

```text
✗ posts/tides5.md: body: line 4: ../../.env is outside bad
```

One file failing doesn't stop the rest, but a file that links to it by id fails too, since its link would have nowhere to point:

```text
✗ authors/cara.json: name: is required
✗ posts/rock-pools.json: author: `authors/cara` wasn't written: its file failed
pushed 2: 0 created, 0 updated, 0 unchanged, 2 failed
```

Everything else goes on. For CI, the exit code is what to check:

| Exit | Means |
|---|---|
| `0` | Everything went through. `!` lines don't count, and neither does `--dry-run` finding changes. |
| `1` | Some file or collection failed; the rest went through. |
| `2` | The run stopped before writing. |

These are the common ones that stop the run with exit 2:

```text
set TACHYON_API_KEY to an API key (Settings > API keys)
set --server or TACHYON_SERVER to the server's address
http://localhost:3000 refused the key (401); check TACHYON_API_KEY
use https:// for the server; http:// is only for this machine
couldn't reach http://localhost:3999: Connection refused (os error 61)
--config is for the server's own commands
nowhere isn't a folder
posts: this key can't publish; give it posts:publish (or *:publish)
http://localhost:3099 doesn't look like a TachyonCMS server (GET /api/access answered 404)
```

So do a key that can't read the hashes of an upload collection, since every push would upload its images again: `this key can't read the file hashes in media; give it read on media's filename, sha256 and storedSha256, or every push would upload again`. And one that can't read drafts in an upload collection with drafts. Each line says what to give it.

Two new documents that link each other by id are created without those links, which go in once both exist. That takes the right to update as well as create. Here two new JSON posts link each other by id, and an [access rule](/access-rules) of `"update": false` on `posts` lets the key create posts but not update them. The run stops before anything is written:

```text
posts: this key can't update: its role or the collection's access rules don't let it
```

Reads are retried twice when the server can't be reached or answers 502, 503 or 504, and once on a 429. Writes never are. A push cut off halfway is safe to run again: it matches what got through by slug or hash and carries on.

## From staging to production

Pull from staging with one key, push to production with another:

```sh
TACHYON_API_KEY=$STAGING_KEY tachyon content pull release --markdown --files --server http://localhost:3013
```

```text
+ media/harbour.jpg
+ media/harbour.jpg.json
+ authors/ann.json
+ posts/hello-world.md
+ posts/winter-hours.md
+ posts/lighthouse.md
pulled 5: 5 written, 0 failed
```

A dry run first:

```sh
TACHYON_API_KEY=$PRODUCTION_KEY tachyon content push release --dry-run --publish --server http://localhost:3014
```

```text
+ upload media/harbour.jpg → media (16 KB; this server doesn't take ids on create)
+ create authors/ann (this server doesn't take ids on create)
+ create posts/lighthouse (this server doesn't take ids on create)
^ publish posts/lighthouse (forecast)
+ create posts/winter-hours (this server doesn't take ids on create)
! posts/winter-hours: not published; its file says `_status: draft`
+ create posts/hello-world (this server doesn't take ids on create)
^ publish posts/hello-world (forecast)
pushed 5: 5 created, 0 updated, 0 unchanged, 0 failed; 1 upload; 2 published, 1 not published
```

Then the real push:

```sh
TACHYON_API_KEY=$PRODUCTION_KEY tachyon content push release --publish --server http://localhost:3014
```

```text
+ upload media/harbour.jpg → media (16 KB; new id 01a24088-9b19-7745-ab0a-b03c25b76692; this server doesn't take ids on create)
+ create authors/ann (new id 01a24088-9b1c-77bb-8775-25143b6b9d5b; this server doesn't take ids on create)
+ create posts/lighthouse (new id 01a24088-9b1e-73b1-960b-b50ece954f67; this server doesn't take ids on create)
^ publish posts/lighthouse
+ create posts/winter-hours (new id 01a24088-9b26-72d4-9607-17727e21285e; this server doesn't take ids on create)
! posts/winter-hours: not published; its file says `_status: draft`
+ create posts/hello-world (new id 01a24088-9b29-752e-94b7-c947faba2a67; this server doesn't take ids on create)
^ publish posts/hello-world
pushed 5: 5 created, 0 updated, 0 unchanged, 0 failed; 1 upload; 2 published, 1 not published
```

Production picked its own ids, the image's included. Links followed by slug, and the image went up once. `winter-hours` was a draft on staging, so pull wrote `_status: draft` and it stays a draft on production.

Push the same folder again and nothing is written. Each file still carries staging's id, so push says how it matched each one:

```text
~ media/01a24088-9b19-7745-ab0a-b03c25b76692: matched by hash
= media/01a24088-9b19-7745-ab0a-b03c25b76692 (media/harbour.jpg)
~ authors/ann: matched by slug; its id here is 01a24088-9b1c-77bb-8775-25143b6b9d5b
= authors/ann
~ posts/lighthouse: matched by slug; its id here is 01a24088-9b1e-73b1-960b-b50ece954f67
= posts/lighthouse
~ posts/hello-world: matched by slug; its id here is 01a24088-9b29-752e-94b7-c947faba2a67
= posts/hello-world
~ posts/winter-hours: matched by slug; its id here is 01a24088-9b26-72d4-9607-17727e21285e
= posts/winter-hours
! posts/winter-hours: not published; its file says `_status: draft`
pushed 5: 0 created, 0 updated, 5 unchanged, 0 failed; 1 not published
```

A schedule set on production wins too. Here an editor scheduled the lighthouse post on production, and the next release changed its title. The other lines are as before:

```text
~ posts/lighthouse: matched by slug; its id here is 01a24088-9b1e-73b1-960b-b50ece954f67
~ update posts/lighthouse: title
! posts/lighthouse: not published; scheduled for 2027-01-04T09:00:00Z
pushed 5: 0 created, 1 updated, 4 unchanged, 0 failed; 2 not published
```

The new title waits in the draft for the schedule.

### Downloads from a bucket

With [storage](/storage) in a bucket, `pull --files` follows the server's redirect to the bucket once, without your API key. The link must be `https` and point at a public address; a link into a private network, a cloud metadata address or plain `http` is refused. Each download is checked against the hash the server stored for it.

Three limits to know:

- With `HTTPS_PROXY` or `ALL_PROXY` set, the proxy looks the bucket's name up itself, so checking the address it connects to is the proxy's job.
- `--server http://localhost:…` is trusted like your own machine, so its downloads may go to another local port, like a local MinIO. Through a port-forward to a remote server, that remote server gets the same trust.
- An IPv6 address under a NAT64 prefix your own network picked, inside `2000::/3`, is judged as plain IPv6, not by the IPv4 address inside it. The well-known prefix, `64:ff9b::/96`, is judged by its IPv4 address.
