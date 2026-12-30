---
title: Uploads and the media library
description: "Turn a collection into a media library: upload over the API, get resized AVIF and WebP copies, crop, paste from a URL, and serve files under your access rules."
---

A blog needs cover images. A product page needs a PDF price list. A team page needs headshots that only staff can see until launch day. Each is a collection that holds files: give a collection `upload` and every document in it carries one file, with its name, type, size and, for images, its dimensions and resized copies.

Uploads arrived in v0.3.0. Before that, there were no uploads, and `media` was a reserved slug.

You can have as many upload collections as you like (`media`, `downloads`, `avatars`), each with its own fields, [access rules](/access-rules), storage and options. Where the files go is set in `tachyon.toml`; see [Storage](/storage). Everything on this page goes through the API. In the admin, each upload collection is a [media library](/admin/media-library).

## Make an upload collection

This `media` collection takes images only, makes a 400×300 thumbnail and a 768-pixel-wide card of each one, and has an `alt` field for the text that describes it:

```sh
curl -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "media", "upload": {
        "mimeTypes": ["image/*"],
        "imageSizes": [
          {"name": "thumbnail", "width": 400, "height": 300},
          {"name": "card", "width": 768}
        ],
        "adminThumbnail": "thumbnail"
      },
      "fields": [{"name": "alt", "type": "text"}]}'
```

The schema comes back with every upload option filled in, defaults included (trimmed to the first size):

```json
{
  "id": "01a1e0c1-67f2-7325-8e5d-7dcc38be6487",
  "schema": {
    "fields": [
      {
        "name": "alt",
        "type": "text"
      }
    ],
    "kind": "collection",
    "slug": "media",
    "upload": {
      "adminThumbnail": "thumbnail",
      "allowRestrictedFileTypes": false,
      "bulkUpload": false,
      "cacheTags": false,
      "constructorOptions": null,
      "crop": true,
      "disableLocalStorage": false,
      "displayPreview": false,
      "filenameCompoundIndex": null,
      "filesRequiredOnCreate": true,
      "filesizeLimit": null,
      "focalPoint": true,
      "formatOptions": null,
      "hideFileInputOnCreate": false,
      "hideRemoveFile": false,
      "imageSizes": [
        {
          "crop": null,
          "fit": "cover",
          "formatOptions": null,
          "height": 300,
          "name": "thumbnail",
          "width": 400,
          "withoutEnlargement": null
        },
        …
      ],
      "mimeTypes": [
        "image/*"
      ],
      "modifyResponseHeaders": {},
      "pasteURL": true,
      "resizeOptions": null,
      "skipSafeFetch": false,
      "staticDir": null,
      "storage": "default",
      "trimOptions": null,
      "withMetadata": false
    }
  },
  "schemaVersion": 1
}
```

`"upload": true` takes every default: any file type, no sizes, the `default` storage. Every option is listed under [Upload options](#upload-options).

### The fields it adds

An upload collection gets these fields on top of your own. You can't remove them or give them another type, though you can add a field of the same name to give it a `label`, `admin` hints or [field rules](/access-rules#field-rules).

| Field | Holds | Set by |
|---|---|---|
| `filename` | The file's name, unique in the collection. A clash gets `-1`, `-2` and so on. | The server, from the uploaded name |
| `mimeType` | The type, read from the file's first bytes | The server |
| `filesize` | Bytes | The server |
| `width`, `height` | Pixels, for images; `null` for other files | The server |
| `focalX`, `focalY` | The point a crop keeps in view, as a percentage from the left and from the top, `0` to `100`. `50` and `50` unless you set them. Only with `focalPoint`, which is on by default. | You |
| `url` | Where to fetch the file. Not stored. | Worked out on every read |
| `thumbnailURL` | The `adminThumbnail` size's URL, or the file's own until that size is made | Worked out on every read |
| `sizes` | One entry per `imageSizes` size | The size jobs |
| `blurhash` | A short placeholder string for images, for a blurred preview while the picture loads | The server |
| `sha256`, `storedSha256` | New in v0.4.0: SHA-256 hashes, as hex, of the file as it was sent and as it's stored. See [Find a file by its bytes](#find-a-file-by-its-bytes). | The server |
| `hashSkipped` | New in v0.4.0: `true` when the job that hashes [files stored before the upgrade](#files-stored-before-the-upgrade) gave up on this one, and absent otherwise. Readable wherever `sha256` is. | The server |

Sending a server-set field with a value other than the stored one is a `422` at that field, `set by the server`. Sending it back unchanged is fine, so a document you read can be sent straight back. `url`, `thumbnailURL` and every URL inside `sizes` are dropped from writes.

A name counts as taken when another file is served under it, as its original or as one of its sizes. Upload `hero-40x30.png` beside a `hero.png` whose 40×30 size already has that name, and yours is stored as `hero-40x30-1.png`. Sizes keep clear the same way: upload `logo.bmp` after `logo.png`, and its thumbnail is `logo-40x30-1.png`, its WebP copy `logo-40x30-1.webp`.

`filename` is for display and URLs. It never reaches the disk or the bucket as a path: the file is stored under a key the server makes, `{collection}/{id}/{filename}`, with path separators, control characters, leading dots and reserved Windows names taken out of the name first, and the name cut to 255 bytes.

## Upload a file

Send `multipart/form-data` with the file under `file` and every other field, as JSON, under `_data`:

```sh
curl -X POST localhost:3000/api/media \
  -H "authorization: Bearer $TOKEN" \
  -F file=@harbour.jpg \
  -F '_data={"alt": "Boats in the harbour at dawn"}'
```

```json
{
  "alt": "Boats in the harbour at dawn",
  "blurhash": "LOGJg|SSEksF0@s9YNNfy:o{-zx?",
  "createdAt": "2026-11-15T19:48:59.983571Z",
  "filename": "harbour.jpg",
  "filesize": 305749,
  "focalX": 50,
  "focalY": 50,
  "height": 1600,
  "id": "01a1e0c1-7fd2-759e-9f5e-e53ebe463fa3",
  "mimeType": "image/jpeg",
  "sizes": {
    "card": null,
    "thumbnail": null
  },
  "status": "published",
  "thumbnailURL": "http://localhost:3000/api/media/file/harbour.jpg",
  "updatedAt": "2026-11-15T19:48:59.983571Z",
  "url": "http://localhost:3000/api/media/file/harbour.jpg",
  "width": 2400
}
```

The `filesize` is a little under what was sent, because the photo's metadata was taken out. EXIF, GPS positions included, is stripped unless the collection sets `withMetadata: true`. A photo whose EXIF says it's turned on its side is turned upright first, so it never shows sideways once the metadata has gone; `width` and `height` are always the picture as it shows.

The body takes only `file` and `_data`. Any other part is a `400`, ``unknown part `title`; send `file` and `_data` ``. A part's headers may take up to 16 KiB.

Creating a document without a file is a `422` at `file`, `a file is required`, unless the collection sets `filesRequiredOnCreate: false`. Then a plain JSON create works, and the file can come later.

### What happens to the bytes

Before anything is saved, the upload goes through these steps, in order:

1. It's streamed to a temporary file, never held in memory. Past the size limit, it's cut off with a `413`.
2. The other fields are checked against your rights. A key that names no field is a `422`, `unknown field`, before the file is looked at, so it never turns into a `415` for the file's type. A field you can't see gets the same answer.
3. Its type is read from its first bytes. The name and the `Content-Type` the client sent are ignored, so a renamed executable is still an executable.
4. The type is checked against `mimeTypes` and against the [restricted list](#the-restricted-list). A refusal is a `415`.
5. An image is decoded on its own thread, under the [pixel cap](/storage#uploads). A bigger one is a `422` before decoding starts.
6. Metadata is stripped, and `trimOptions`, `resizeOptions` and `formatOptions` are applied to the stored file.
7. An SVG is cleaned: scripts, event handlers, `foreignObject` and references to anything outside the file are removed.
8. The blurhash is made, the file is stored, and the document is saved through the same access checks and validation as any other write.

If the save fails, at step 8 or anywhere before, nothing is left behind. The stored object is removed after the request ends, and anything a crash leaves part-way is tidied up about an hour later.

### Find a file by its bytes

New in v0.4.0. Every new upload records two hashes: `sha256`, of the bytes you sent, and `storedSha256`, of the bytes the server stored. They're the same unless the server changed the file on the way in, by stripping a JPEG's metadata or applying `resizeOptions`, say. A script that wants to know whether a file is already there can hash it and ask, instead of uploading it again:

```sh
shasum -a 256 harbour.png
```

```text
fc682df49924cff8d176f27c91dc68d132c2d1a046c5431b4b644f73af9a9ebf  harbour.png
```

```sh
curl -g 'localhost:3020/api/media?where[sha256][equals]=fc682df49924cff8d176f27c91dc68d132c2d1a046c5431b4b644f73af9a9ebf&select[filename]=true' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "filename": "harbour.png",
      "id": "01a24042-28aa-74ec-ad47-ab56b3bc1b99"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

To match a file whichever copy it is, ask for either: `where[or][0][sha256][equals]=…&where[or][1][storedSha256][equals]=…`. Both are indexed. A focal point change keeps the hashes, since the bytes don't change. After a crop, both are the cut file's. Like the other server-set fields, sending a different value is a `422`, `set by the server`.

The hashes are as public as the file. Anyone who can read an upload reads its hashes too. To hide them, add a `text` field of the same name with its own read [field rule](/access-rules#field-rules). A field of your own already called `sha256` or `storedSha256` becomes this read-only one, and the server overwrites what you stored in it; so does a `checkbox` called `hashSkipped`. One of another type (`sha256` and `storedSha256` are text, `hashSkipped` a checkbox) fails the schema save until you rename it.

#### Files stored before the upgrade

Uploads from before the upgrade have no hashes at first. A background job, `hash_files`, reads each stored file once and fills them in, without a new version or a new `updatedAt`. The bytes first sent are gone by then, so both hashes are the stored file's: a JPEG whose metadata the server stripped won't match a hash of your original. It's done when this reaches zero:

```sql
SELECT count(*) FROM files WHERE state = 'live' AND stored_sha256 IS NULL AND hash_skipped_at IS NULL
```

The same query with `hash_skipped_at IS NOT NULL` lists the files it passed over: an object missing from storage, or one that kept failing or came back a different size from its recorded one after five tries. Every running server checks every 10 minutes and queues the job again while files are left and none is queued. When the job gives up on a file, it marks the document `hashSkipped: true`, so a client waiting for hashes knows to stop: `where[sha256][exists]=false&where[hashSkipped][exists]=false` lists only the files still waiting. A new file, or a hash written later, takes the mark away. To retry the ones an outage caught, set their `hash_skipped_at` back to `NULL`; no restart is needed.

Three things to plan for:

- On a bucket, the job downloads every stored original once, which your provider bills as egress.
- Finish the rollout before editing media. Until every replica runs the new version, an old one answers `422` "`sha256`: unknown field" to an update of an upload that has been hashed. Nothing is lost; the edit has to wait.
- On first start, each upload collection gets two to four new indexes, built `CONCURRENTLY`, and each build reads every document in the database once. Once the database holds more than 100,000 documents, creating an upload collection answers `202` and runs as a job, because it builds those indexes.

### The size limit

Each collection's limit is `filesizeLimit`, in bytes; without one, it's `[uploads] max_file_size`, 25 MB unless you set it. Past it:

```json
{
  "detail": "the file is over this collection's limit of 5000000 bytes",
  "requestId": "01a1e0c7-1637-7690-a24c-6b26505d0a2a",
  "status": 413,
  "title": "Content too large",
  "type": "about:blank"
}
```

Upload requests get their own time limit, `[uploads] timeout`, 10 minutes unless you set it, instead of the 30 seconds other requests get. [Storage](/storage#uploads) has both settings.

## Sizes

Resizing a large photo three ways, in three formats, takes longer than anyone wants to wait for a save. So the upload answers first, and `sizes` fills in afterwards: each entry is `null` until a job worker has made it. A second later the document reads like this:

```json
{
  "alt": "Boats in the harbour at dawn",
  …
  "sizes": {
    "card": {
      "filename": "harbour-768x512.jpg",
      "filesize": 33891,
      "formats": {
        "avif": {
          "filename": "harbour-768x512.avif",
          "filesize": 8194,
          "height": 512,
          "mimeType": "image/avif",
          "url": "http://localhost:3000/api/media/file/harbour-768x512.avif",
          "width": 768
        },
        "webp": {
          "filename": "harbour-768x512.webp",
          "filesize": 15484,
          "height": 512,
          "mimeType": "image/webp",
          "url": "http://localhost:3000/api/media/file/harbour-768x512.webp",
          "width": 768
        }
      },
      "height": 512,
      "mimeType": "image/jpeg",
      "url": "http://localhost:3000/api/media/file/harbour-768x512.jpg",
      "width": 768
    },
    "thumbnail": {
      "filename": "harbour-400x300.jpg",
      "filesize": 15237,
      "formats": {
        "avif": { … },
        "webp": { … }
      },
      "height": 300,
      "mimeType": "image/jpeg",
      "url": "http://localhost:3000/api/media/file/harbour-400x300.jpg",
      "width": 400
    }
  },
  "thumbnailURL": "http://localhost:3000/api/media/file/harbour-400x300.jpg",
  "url": "http://localhost:3000/api/media/file/harbour.jpg",
  "width": 2400
}
```

Each size comes in the original's format, or the size's own `formatOptions` format, plus AVIF and WebP copies under `formats`. A reader that ignores `formats` and `blurhash` sees the usual `sizes` shape, one entry per size with `url`, `width`, `height`, `mimeType`, `filesize` and `filename`.

A size larger than the image isn't made: its entry comes back with every key `null`. A 32-pixel-wide picture gets no 768-pixel card. Set the size's `withoutEnlargement` to `false` to scale small images up instead.

The jobs run on the same [workers](/scheduling#the-workers) as scheduled publishing, so a server needs `[jobs] workers` above 0, or another server on the same database that has some. While a job runs it keeps about three temporary files per size under `[uploads] temp_dir`.

### Wait for the sizes

When the caller needs the sizes in the response, say a script that uploads a cover and immediately writes its thumbnail URL somewhere, add `?wait=true`:

```sh
curl -X POST 'localhost:3000/api/media?wait=true' \
  -H "authorization: Bearer $TOKEN" \
  -F file=@pier.jpg \
  -F '_data={"alt": "The pier"}'
```

The request waits for the job, up to its time limit less a second. Past that it answers anyway, with the sizes made so far and the rest still `null`. The status is the same as without `wait`: `201` for a create, `200` for an update. `wait` works on creates, updates and `uploadEdits`.

### Changing the sizes later

Add, change or remove an entry in `imageSizes`, or turn `focalPoint` on or off, and every file in the collection is resized in the background, in batches of 100. Until a file's job lands, reads show its old sizes; a size you just added isn't in `sizes` at all yet. Objects for sizes that are gone or changed are deleted once each file is redone.

## Change a document

A JSON `PATCH` changes fields and leaves the file alone:

```sh
curl -X PATCH localhost:3000/api/media/01a1e0c1-7fd2-759e-9f5e-e53ebe463fa3 \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"alt": "Fishing boats in the harbour at dawn", "focalX": 30, "focalY": 60}'
```

Moving `focalX` or `focalY` makes the sizes again around the new point, so they read `null` until the job is done.

To replace the file, send the same multipart form as a create, to the document:

```sh
curl -X PATCH localhost:3000/api/media/01a1e0c1-b2c8-71ea-81e5-200c95d1465f \
  -H "authorization: Bearer $TOKEN" \
  -F file=@pier-at-noon.jpg
```

The document keeps its fields and takes the new file's `filename`, type, dimensions and blurhash, with every size `null` until it's made again. The old file isn't deleted while anything still holds it: a [version](/versions) from before the replacement, or the published copy while a [draft](/drafts) has the new one. Restoring that version brings its file back. A file nothing holds any more, after a replace, a version pruned past `maxVersions` or a document [purged from the trash](/trash), is deleted from storage once the change is saved, and the delete is retried until it succeeds. A document in the trash keeps its file, so restoring it brings the file back too.

If another file has taken its name, or one of its sizes' names, in the meantime, a file that comes back this way gets the next free one: `a.png` comes back as `a-1.png`. Restoring a version is judged like replacing the file. If the version's file would change `filename`, `mimeType` or another file field you may not change, the restore is a `403`, so restoring an older version is no way round a field rule on `filename`. A restore that leaves those fields as they are works as before.

### Crop and focal point

`uploadEdits` crops the stored file, moves the focal point, or both, without uploading it again:

```sh
curl -X PATCH 'localhost:3000/api/media/01a1e0c1-7fd2-759e-9f5e-e53ebe463fa3?wait=true' \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"uploadEdits": {"crop": {"x": 10, "y": 0, "width": 80, "height": 100, "unit": "%"}, "focalPoint": {"x": 40, "y": 50}}}'
```

That keeps the middle 80% of the width, all of the height, and puts the focal point 40% in from the left of what's left. The 2400×1600 photo comes back 1920×1600 (trimmed to the file's fields):

```json
{
  "filename": "harbour.jpg",
  "filesize": 157186,
  "width": 1920,
  "height": 1600,
  "focalX": 40,
  "focalY": 50,
  "url": "http://localhost:3000/api/media/file/harbour.jpg",
  …
}
```

The card is now `harbour-768x640.jpg`, made from the cropped picture. Crops happen before any resizing.

- `unit` is `px`, the default, or `%`. A `%` value is a share of the width for `x` and `width`, and of the height for `y` and `height`. Every value, in either unit, is rounded to the nearest pixel on its own, halves away from zero, so a fractional `px` value is rounded rather than refused.
- Coordinates are on the picture as it shows, upright, the same frame `width` and `height` describe. That holds for a photo stored with `withMetadata` and its EXIF still saying it's turned.
- A crop of a moving GIF or WebP cuts every frame, and the result still moves.
- A crop that reaches past the edge, starts on it, or has no area is a `422` naming the key.
- Each edit stores a new file, so an older version keeps the picture it had.
- If the file changes while the edit runs, because someone replaced or edited it at the same moment, the edit is a `409` and nothing changes. Read the document again and retry.

`crop: false` and `focalPoint: false` on the collection turn each part off. Sending it then is a `422`, `this collection's images can't be cropped` or `this collection's images have no focal point`. Without `focalPoint`, the collection has no `focalX` or `focalY` at all: they're left out of every response, and sending one is a `422`, `unknown field` at `focalX`. Turning `focalPoint` off on a collection that has documents removes both fields and their values, so it's a `409` that needs `"confirm": true`, like any change that loses data. Turning it on adds them at 50.

## Paste from a URL

Instead of the bytes, `file` can be a URL for the server to fetch, in a JSON body or inside `_data`:

```sh
curl -X POST localhost:3000/api/screenshots \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"file": {"url": "https://example.com/release.png"}}'
```

The fetched file goes through the same checks as an upload, and the size limit applies while it streams in. Only `http` and `https` URLs are fetched, with up to 5 redirects. Every address the name resolves to is checked, at every redirect, and private, loopback, link-local and cloud metadata addresses are refused, Azure's WireServer at `168.63.129.16` among them:

```json
{
  "errors": [
    {
      "message": "this URL points at a private address",
      "path": "file.url"
    }
  ],
  "requestId": "01a1e0c3-b65d-731a-822f-8927fdb98c8c",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

`pasteURL` is on by default. `"pasteURL": false` turns it off, and an `allowList` limits it to the places you name:

```json
{"slug": "screenshots", "upload": {
  "mimeTypes": ["image/*"],
  "pasteURL": {"allowList": [
    {"protocol": "https", "hostname": "*.githubusercontent.com"},
    {"protocol": "http", "hostname": "127.0.0.1", "port": "8099"}
  ]},
  "skipSafeFetch": [{"protocol": "http", "hostname": "127.0.0.1", "port": "8099"}]
}, "fields": []}
```

A URL that matches no entry gets ``this URL isn't on this collection's pasteURL allowList`` at `file.url`. Each entry needs a `hostname` and takes `protocol`, `port`, `pathname` and `search`:

- `protocol` is `https` when you leave it out.
- `*.example.com` matches one level of subdomain, and `**.example.com` any number.
- `pathname` takes `*` within one segment and `**` across several. `search` must match exactly. An entry without a `port` matches the protocol's default port only, 80 for `http` and 443 for `https`, so `{"protocol": "http", "hostname": "127.0.0.1"}` doesn't match `http://127.0.0.1:8099/`.

`skipSafeFetch` turns the private-address check off, for every URL (`true`) or for the URLs matching its list. That's for a development machine fetching from itself, as above. It lifts the check on every hop, so a skipped URL that redirects can reach any private address too. Don't set it on a server people can reach.

It also needs the host's say-so. Anyone who can write schemas can set `skipSafeFetch` over the API, and one stolen password with that right shouldn't be enough to point your server at its own cloud metadata address. So the option does nothing until whoever runs the server sets `allow_skip_safe_fetch = true` under [`[uploads]`](/reference/config#uploads), or `TACHYON_UPLOADS__ALLOW_SKIP_SAFE_FETCH=true`. It's off by default, in the Docker image too, and no request can change it. The example above needs it on. With it off:

- Every paste goes through the private-address check, whatever the schema says, for `true` and for a list, on the first request and on every redirect.
- Saving a schema that sets or changes `skipSafeFetch` is a `422` at `upload.skipSafeFetch`, ``The server doesn't allow skipSafeFetch. Set [uploads] allow_skip_safe_fetch on the host to use it.`` Creating, updating or previewing a collection, a schema-change job and [`tachyon schema apply`](/schema-files) all check. `tachyon schema` reads the setting from the same config as the server, so run it with the same file or variables.
- A value that's already stored and left unchanged still saves, so you can edit other settings. It stays inert. Clearing it is always allowed.
- The first paste that a skip would have let through logs a warning, once per collection: `skipSafeFetch on screenshots is ignored: set [uploads] allow_skip_safe_fetch to allow it`.

## Read a file

Every file is served at `GET /api/{collection}/file/{filename}`, and each size and format at its own filename. `HEAD` works too. The file route applies the collection's read rule and field rules to the document that holds the file, so a file is readable exactly when its document and its `filename` are:

```sh
curl -I localhost:3000/api/media/file/harbour.jpg
```

```text
HTTP/1.1 200 OK
etag: "644ee6a88e41bd5d-harbour.jpg-993861afe3448018"
last-modified: Sun, 15 Nov 2026 23:03:51 GMT
cache-control: public, no-cache
content-type: image/jpeg
content-disposition: inline; filename="harbour.jpg"; filename*=UTF-8''harbour.jpg
accept-ranges: bytes
content-length: 305749
x-request-id: 01a1e173-e51f-74e3-ae7e-717295c5724c
x-content-type-options: nosniff
referrer-policy: no-referrer
date: Sun, 15 Nov 2026 23:03:51 GMT
```

- A file anyone signed out may read is `public, no-cache`: caches keep it but check back each time, and the `ETag` makes that check a cheap `304`. It isn't marked to keep for a year, because a filename freed by a deleted document can be used again by a new file. A CDN in front can still override it.
- Any other file is `private, no-store`, and so is every refusal.
- Sizes and formats have an `ETag` but no `Last-Modified`, since a size can be made again under the same name within the same second.
- `Range` requests work, one range at a time: `range: bytes=0-99` gets a `206` with `content-range: bytes 0-99/305749`.
- SVG, HTML, XML and any other text are served with `content-security-policy: sandbox`, so nothing in them runs as your site. So is any `+xml` type, whatever it's filed under. Raster images, audio, video and PDF are served without it.
- A file that would open as a page when someone visits its URL is served as a download, `content-disposition: attachment`, as well as sandboxed. That's HTML, XHTML, XML (`text/xsl` and `text/rdf` too) and any `+xml` type, SVG among them. It holds for whole files, ranges, `HEAD`, `304`s and every size. An `<img>` ignores the disposition, so an SVG in an `<img>` still shows. Other text, such as a `.txt` file, stays inline, sandboxed.
- Files can be framed. Every other response carries `x-frame-options: DENY`, but a file doesn't, so a PDF in an `<iframe>` shows on your site. Set `{"x-frame-options": "SAMEORIGIN"}` in `modifyResponseHeaders` to stop that.
- `modifyResponseHeaders` adds headers of your own, such as `{"access-control-allow-origin": "*"}`. It can't set the headers the server sets itself (`content-type`, `content-security-policy`, `cache-control`, `etag` and the like); saving one is a `422`.

A file you can't read is a `404`, the same as one that doesn't exist, whether the document is hidden by a rule, is a draft you can't read or is in the trash. Signed out, on a collection that needs a sign-in, it's a `401`, whatever the filename.

When `filenameCompoundIndex` lets two documents share a name, add `?id=<document id>` to pick one.

### Drafts

In a collection with [drafts](/drafts), the draft and the published copy share one file until the draft replaces it. A file only a draft holds is never public: signed out, it's a `404`. The document's `url` then carries `?draft=true`, and that request is always `private, no-store`, whoever makes it. A new image in a `gallery` with drafts, as its uploader reads it back (trimmed):

```json
{
  "id": "01a1e0c5-50f1-72a3-b092-577cbf244ef5",
  "status": "draft",
  "url": "http://localhost:3000/api/gallery/file/sunrise.jpg?draft=true",
  …
}
```

On a collection without drafts, `?draft=true` is a `400`, `` `draft`: `media` has no drafts ``, as it is on document reads. Without `?draft=true`, the published copy's file comes first. A caller who may read the draft still gets a draft-only file, privately. After publishing, the same file is `public, no-cache` at its plain URL. A file that only an old version holds is never served.

### Straight from the bucket

When a collection's files sit in a bucket with a `public_url`, its `url` can point at the bucket instead of the file route, and so can every size's. That only happens when all of these hold, because the bucket can't check anyone's access:

- the signed-out `read` rule lets every document through, with no condition;
- no field rule hides `filename` or `sizes`;
- the collection has no drafts, so a draft's file never gets a public address;
- the storage doesn't sign its downloads.

```json
{
  "filename": "launch.webp",
  "mimeType": "image/webp",
  "url": "https://media.example.com/site/covers/01a1e0c3-686a-71b0-ad8f-24b6315ab7c9/launch.webp",
  …
}
```

The file route still serves those files too. In a bucket, a file the file route would sandbox, such as HTML, XML or other text, is stored as a download, with `content-disposition: attachment`, so the bucket's own URL never shows it as a page. A cleaned SVG is the exception. [Storage](/storage#public-buckets) has the settings.

## Folders

`"folders": true` on a collection, upload or not, gives its documents a `folder` field that links into the built-in `folders` collection. Folders are documents like any other, with a `name`, an optional parent `folder` and the `collections` they may hold:

```sh
curl -X POST localhost:3000/api/folders \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name": "Blog covers", "collections": ["media"]}'
```

```json
{
  "collections": [
    "media"
  ],
  "createdAt": "2026-11-15T19:51:53.958851Z",
  "id": "01a1e0c4-2767-737b-899b-bab54b60d1fc",
  "name": "Blog covers",
  "status": "published",
  "updatedAt": "2026-11-15T19:51:53.958851Z"
}
```

File a document with `PATCH {"folder": "<folder id>"}`. List a folder with `where[folder][equals]=<id>`, and the top level with `where[folder][exists]=false`. A folder inside another names it as `folder`.

Deleting a folder that still holds anything is a `409`, `1 other document links to this one; remove that link first`. Add `?moveContentsTo=<folder id>` to move what's in it first, or `?moveContentsTo=root` to take it to the top level; the delete is then a `204`.

A folder can be read by whoever can read the collections it holds, and each document inside keeps its own rules. `folders` is made when the server starts, as `users` is. You can add fields to it with `PUT /api/admin/collections/folders`, but you can't create another collection called `folders`, and it can't hold files.

## Refusals

| Status | When |
|---|---|
| `400` | A part other than `file` and `_data`, two `_data` parts, or a `_data` that isn't JSON; `?draft=true` on the file route of a collection without drafts. |
| `401` | Signed out, on a collection or file that needs a sign-in. |
| `403` | A field you may not change, including a version restore that would change the file's fields. |
| `404` | A file that doesn't exist or that you can't read. |
| `409` | The file changed while an `uploadEdits` crop or a version restore ran, a folder still holds documents, or a `filenameCompoundIndex` change would leave two documents sharing a name. |
| `413` | The file is over the collection's limit. |
| `415` | The type isn't in `mimeTypes`, or is on the restricted list. |
| `422` | A key that names no field, no file on a create, an image over the pixel cap, a file that can't be decoded, a server-set field with a new value, a bad crop, or a URL that can't be pasted. |

A wrong type names what the file turned out to be:

```json
{
  "detail": "this file is application/pdf; this collection takes image/*",
  "requestId": "01a1e0c2-4faa-703e-8d7c-e7ccef3e9110",
  "status": 415,
  "title": "Unsupported media type",
  "type": "about:blank"
}
```

### The restricted list

Executables and scripts are refused in every collection unless it sets `allowRestrictedFileTypes: true`, even one with no `mimeTypes`. The check looks at both the type read from the bytes and the name's extension. Windows and macOS programs and installers (`.exe`, `.dll`, `.msi`, `.dmg`, `.pkg`, `.app`), Linux packages, Java archives, shortcuts, PowerShell, VBScript and Windows Script Host files, HTML, PHP, JavaScript, ASP and JSP pages, Python, Ruby, Perl and shell scripts are all on it:

```json
{
  "detail": "this file is text/x-shellscript, named `notes.txt`; this collection doesn't take executables or scripts",
  "requestId": "01a1e0c2-6b0f-77c1-b12a-d722f0d28dd7",
  "status": 415,
  "title": "Unsupported media type",
  "type": "about:blank"
}
```

### The pixel cap

An image that would decode to more than `[uploads] max_pixels`, 50 million unless you set it, is refused before it's decoded. Every frame of an animation counts:

```json
{
  "errors": [
    {
      "message": "this image is 100000000 pixels, all its frames counted; the limit is 50000000",
      "path": "file"
    }
  ],
  "requestId": "01a1e0c7-3390-74f5-b551-8eeeffd3ea38",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

A collection can lower it with `constructorOptions.limitInputPixels`, but not raise it past `max_pixels` or turn it off.

## Formats

| Format | Read | Sizes made |
|---|---|---|
| JPEG, PNG, GIF, WebP, AVIF, TIFF, BMP, ICO | Yes | Yes |
| SVG | Yes, cleaned | No, served as it is |
| Anything else, such as PDF, video or audio | Yes, as it is | No |

HEIC is refused for now. A moving GIF or WebP keeps its animation; its sizes come from the first frame. A WebP of 16384 pixels or more on a side is read as 0×0 and refused. Video and audio aren't transcoded.

Making a file has limits of its own. A WebP can't be wider or taller than 16,383 pixels, a JPEG, GIF or AVIF than 65,535, an icon than 256, so converting a wider picture to one of them is a `422` at `file` naming the limit: `this image can't be made into a WebP: it's 16400 pixels across; the limit is 16383`. AVIF is also slow to encode: above 16 megapixels it's encoded at `effort` 1 at most, whatever the collection asks, so a picture at the 50-megapixel cap takes up to about half a minute on 12 cores instead of a minute. A 49-megapixel photo took 16 seconds here.

AVIF files carry a structure of boxes and items, and a hostile one can make that structure expensive to read. These caps keep it bounded. Real encoders stay far below them, and a file past any one is refused as corrupt:

| What | At most |
|---|---|
| Items in `iinf`, `iloc` or `ipma` | 4,096 |
| References in `iref` | 4,096 |
| Property associations in `ipma` | 16,384 |
| Alpha (`auxl`) references | 16 |
| `auxC` bytes, counted once per association | 64 KiB |
| Top-level boxes | 64 |
| `mdat` boxes | 8 |
| Boxes in `meta` | 64 |
| Properties in `ipco` | 4,096 |
| EXIF and XMP items | 64 |
| Extents for one item, and in all | 1,024, and 65,536 |

An `iinf`, `iloc`, `iref`, `iprp`, `ipma` or `ipco` box that appears twice, an item ID listed twice in `iloc`, or extents that add up to more than the file are refused too. Of the thumbnails an AVIF may embed, only one is kept.

## Upload options

Every option the collection's `upload` takes:

| Option | Default | Does |
|---|---|---|
| `storage` | `"default"` | The `[storage.<name>]` its files go to. See [Storage](/storage). |
| `mimeTypes` | any | Types it takes, such as `image/*` or `application/pdf`. |
| `filesizeLimit` | `[uploads] max_file_size` | The largest file, in bytes. |
| `imageSizes` | none | Sizes to make of each image: `name`, `width`, `height`, `fit` (`cover`, `contain`, `fill`, `inside`, `outside`), `position`, `withoutEnlargement`, `formatOptions`, `crop`. With only a `width` or a `height`, the other follows the picture's shape. |
| `adminThumbnail` | none | The size `thumbnailURL` points at. |
| `crop` | `true` | Allows `uploadEdits.crop`. |
| `focalPoint` | `true` | Adds `focalX` and `focalY`, allows `uploadEdits.focalPoint`, and makes cropped sizes keep the focal point in view. Turning it off removes both fields. |
| `formatOptions` | none | Converts the stored file: `{"format": "webp", "options": {"quality": 80}}`. Formats are `jpeg`, `png`, `webp`, `avif` and `gif`; options are `quality`, `lossless`, `effort` and `progressive`. |
| `resizeOptions` | none | Resizes the stored file: `width`, `height`, `fit`, `position`, `withoutEnlargement`. |
| `trimOptions` | none | Trims a plain border off the stored file: `background`, `threshold`. |
| `withMetadata` | `false` | Keeps EXIF and other metadata. |
| `constructorOptions` | none | `limitInputPixels`, at most `[uploads] max_pixels`, and `failOn` (`none`, `truncated`, `error`, `warning`). |
| `staticDir` | none | A folder inside the storage for this collection's files. |
| `disableLocalStorage` | `false` | Refuses a local storage, so the files must go to a bucket. |
| `filesRequiredOnCreate` | `true` | A create needs a file. |
| `filenameCompoundIndex` | none | Fields whose values, with `filename`, must be unique together, so two documents can share a name. |
| `pasteURL` | `true` | `false`, `true`, or `{"allowList": [...]}`. See [Paste from a URL](#paste-from-a-url). |
| `skipSafeFetch` | `false` | `true`, or a list of URL patterns the private-address check skips. Development only, and ignored unless the host sets [`allow_skip_safe_fetch`](/reference/config#uploads). |
| `allowRestrictedFileTypes` | `false` | Takes executables and scripts. |
| `modifyResponseHeaders` | none | Headers added to every file response. |
| `bulkUpload`, `displayPreview`, `hideFileInputOnCreate`, `hideRemoveFile`, `cacheTags` | `false` | For the admin screens. Stored and returned; the API doesn't act on them. The [media library](/admin/media-library) follows all but `cacheTags`, new in v0.5.0. |

`position` takes sharp's names: `centre` (or `center`), `top`, `right top`, `right`, `right bottom`, `bottom`, `left bottom`, `left` and `left top`, or the compass names `north`, `northeast` and so on. Left unset on a cropping size, the crop keeps the focal point in view.

Anything else is refused by name when you save: ``upload: unknown option `handlers` ``.

### Differences you'll notice

If you've used another headless CMS's uploads, most of this will look familiar, and the option names and the document's shape are meant to. A few things work differently on purpose:

- **Options that took a function take data here.** There's no JavaScript in a schema, so `withMetadata` is `true` or `false`, `modifyResponseHeaders` is a map of headers, signed downloads are chosen by type in the [storage settings](/storage#signed-downloads), and upload handlers, header filters and custom size names aren't available. Plugins will cover what data can't say.
- **Sizes are made after the response.** A create answers before its sizes exist, with `?wait=true` for when you need them.
- **Options that only mean something to sharp are refused**, never ignored. The `attention` and `entropy` positions, `constructorOptions` other than `limitInputPixels` and `failOn`, and `limitInputPixels: false` are each a `422` naming the option: ``upload.imageSizes.0.position: `attention` is a strategy only sharp has; name a position such as centre or top``.
- **There's no Vercel Blob or Uploadthing storage.** They'll come as plugins. Every S3-compatible store, Azure and Google Cloud Storage work today; see [Storage](/storage).

## Collections that hold files

- `media` is an ordinary slug now, free for your own collection. `upload-instructions` is reserved, for [client uploads](/storage#client-uploads).
- Changing `filenameCompoundIndex`, by adding, changing or removing it, works out every file's scope again. If two documents would then share a file name, the change is a `409`, ``upload.filenameCompoundIndex: with this change, documents would share the file names `harbour.jpg`; replace or delete the files that share each name first``, and its preview lists up to 10 of them under `nameClashes`. `confirm` doesn't override it.
- Removing `upload` from a collection that has documents is a `409`, `1 document holds files; they'll be removed`, and goes through when you send it again with `"confirm": true`. Their files are then deleted. While an `upload` field or a rich text field still points at the collection, it's a `409` naming those fields, `confirm` or not.
- From v0.6.0, [deleting a collection](/content-types#delete-a-collection-or-global) that holds files deletes its files with it.

## Next

- [Storage](/storage): local disk, S3, R2, Azure and Google Cloud Storage, signed downloads and client uploads.
- [The `upload` field](/fields#upload): link documents to files.
- [Rich text](/rich-text#upload-nodes): put images in the text.
