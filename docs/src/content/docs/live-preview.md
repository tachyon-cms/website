---
title: Live preview
description: Show a draft on your own site before it's published, and redraw it with an editor's unsaved changes. On main, arriving in the next release.
---

A draft is only half reviewed until you've seen it on the page. The headline that fits in the editor wraps to three lines on a phone; the cover photo crops someone's head off. Live preview closes that gap. The schema says where a document lives on your site, the server fills in the link from the draft, and your site gets a short-lived token to read that one draft, or to show it with changes nobody has saved yet.

:::note[On main]
Everything on this page is on `main`, arriving in the next release. v0.3.0 has no preview routes, and stops on a `[live_preview]` section as an unknown key.
:::

## Say where your site is

Templates in a schema are paths, never full addresses. The site they open on comes from the server's config, so one schema works in development, staging and production:

```toml
[live_preview]
site_url = "https://www.example.com"
```

`site_url` is an `http` or `https` address with no query or fragment. A path is kept, so `https://example.com/site` works too, and every template is added after it. One `site_url` serves every collection on a server. Without one, the preview routes answer `409 Set [live_preview] site_url to preview.` The variable is `TACHYON_LIVE_PREVIEW__SITE_URL`. [Configuration keys](/reference/config#live_preview) lists the rest of the section.

## Say where a document lives

Give a collection or a global an `admin` block in its schema:

```json
"admin": {
  "preview": {"url": "/preview/{slug}?token={token}"},
  "livePreview": {
    "url": "/{slug}",
    "breakpoints": [{"name": "mobile", "label": "Mobile", "width": 375, "height": 667}]
  }
}
```

| Option | Does |
|---|---|
| `admin.preview.url` | The page a preview opens: usually a route on your site that turns on its own draft mode. |
| `admin.livePreview.url` | The page shown beside the editor while it changes. |
| `admin.livePreview.breakpoints` | Sizes to show it at: 1 to 20, each with a unique `name`, a `label`, and a `width` and `height` from 1 to 10000 pixels. |

A placeholder is `{id}`, `{collection}`, `{locale}`, a top-level `text` or `slug` field, or `{token}`, which only `preview.url` takes. `{locale}` fills in empty for now. `{collection}` and `{locale}` always mean the slug and the locale, so a template can't use them in a collection that has a field of that name; rename the field to put it in a URL.

Each value is percent-encoded as one path segment, so `about/team` becomes `about%2Fteam`. A value that would fill in as `.` or `..`, alone or next to a dot or another placeholder, gives no URL at all, since a browser would read it as a step up the path and out of `site_url`.

`[live_preview]` can also hold a default `url` and `breakpoints` for the `collections` and `globals` it lists. A schema's own `livePreview` wins key by key:

```toml
[live_preview]
site_url = "https://www.example.com"
url = "/{slug}"
breakpoints = [{ name = "mobile", label = "Mobile", width = 375, height = 667 }]
collections = ["posts", "pages"]
globals = ["home"]
```

A slug in that list that doesn't exist only logs a warning, and its defaults apply once you make it. A default `url` naming a field one of those collections lacks gives that collection no live preview URL.

### When a template is refused

A schema is refused with a `422` when you save it, naming the template:

| Mistake | Message |
|---|---|
| Not a path | ``admin.preview.url: must be a path starting with /, such as /blog/{slug}`` |
| A `{` left open | ``admin.preview.url: a `{` is never closed`` |
| An unknown placeholder | ``admin.livePreview.url: `{nope}` must be {id}, {collection}, {locale} or a top-level text or slug field`` |
| `{token}` in a live preview URL | ``admin.livePreview.url: `{token}` can only go in a preview url, not a live preview one`` |
| A space, a control character or `\` | ``admin.preview.url: can't hold spaces, control characters or `\` `` |
| A `.` or `..` segment | ``admin.preview.url: can't have `.` or `..` segments`` |
| `{collection}` with a field called `collection` | ``admin.preview.url: `{collection}` is reserved for the collection the preview is for, so it can't name the field `collection`; rename the field to use it`` |
| No breakpoints, or more than 20 | `admin.livePreview.breakpoints: give 1 to 20 breakpoints` |
| A name used twice | ``admin.livePreview.breakpoints: `mobile` names more than one breakpoint`` |
| A size out of range | ``admin.livePreview.breakpoints: `mobile`: width and height are 1 to 10000 pixels`` |
| No name or label | `admin.livePreview.breakpoints: breakpoint 0 needs a name and a label` |

The same checks run on `[live_preview]`'s defaults when `tachyon serve` starts, with the message under `live_preview.url` or `live_preview.breakpoints`.

## Ask for the links

`POST /api/posts/{id}/preview`, or `/api/globals/{slug}/preview` for a global, answers with the URLs filled in from the draft:

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/preview \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "livePreview": {
    "breakpoints": [{"height": 667, "label": "Mobile", "name": "mobile", "width": 375}],
    "expiresAt": "2026-12-01T17:10:00Z",
    "token": "tcp_…",
    "url": "https://www.example.com/hello"
  },
  "preview": "https://www.example.com/preview/hello?token=tcp_…"
}
```

The URLs fill only from fields you can read. A URL whose placeholder has no value is `null`, and `livePreview` is `null` when neither the schema nor `[live_preview]` gives it a URL or breakpoints. The answer is never cached.

Only someone signed in may ask, with a session cookie or a session token, and only for a draft they can read (what's published, in a collection without drafts). An API key gets `403 Previews are for signed-in users, not API keys.`, and a preview token gets `403 A preview token can't do that.`

## Let your site read the draft

Your site can't read a draft on its own, and that's what `{token}` is for. Each answer fills it with a fresh read token for this one document:

```sh
curl 'localhost:3000/api/posts/0196f0b2-…?draft=true&depth=0' \
  -H "authorization: Bearer tcp_…"
```

That's the whole of it: a `GET` of that document or global, at the ID it was minted for, with `draft` and `depth`. Join fields come back unfilled, since the documents that link to this one aren't the token's to read. Another document, a list, a write, or any other query parameter (`select`, `populate`, `joins`, `format` and the rest) is `403 A preview token can't do that.`

It lasts five minutes, and anyone holding the link can use it until then. So have your preview route spend it straight away: read the draft once to check the editor may see it, set your own draft-mode cookie, and redirect. After that, your server reads drafts with its own [`posts:read:drafts` key](/api-keys#read-drafts-keys), which reads drafts and can't change anything.

Mind `depth` on that check read. The token reads with your rights, not the site's, so the documents a draft links to come back as you see them, drafts and fields only you may see included. Leave `depth` out and you get the default of 1. Pass `depth=0` unless you need the linked documents. File URLs in the answer are a `403` for the token too, so fetch draft files with the site's `read:drafts` key.

## Show unsaved changes

What makes live preview live is that your site redraws as the editor types, before anything is saved. It sends the form's unsaved values, and gets back the document as it would read after a save:

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/live-preview \
  -H "authorization: Bearer tcp_…" \
  -H 'content-type: application/json' \
  -d '{"data": {"title": "Not saved yet", "author": "0196f0b3-…"}, "depth": 1}'
```

Use `/api/globals/{slug}/live-preview` for a global. The token here is `livePreview.token` from the preview answer. It reaches this route for its own document and nothing else, and lasts ten minutes. Send `{"rotate": true}` to the preview route before then and the answer is only a fresh one, with no new read token:

```json
{"livePreview": {"expiresAt": "2026-12-01T17:20:00Z", "token": "tcp_…"}}
```

Each token is `null` when there's no URL to use it with, and so is the rotate answer's `livePreview`. A live preview token reads whatever you can, so never put it in a URL. The schema won't let you: `{token}` in a live preview URL is refused.

Each top-level field in `data` replaces the draft's, `null` clears it, and anything you leave out keeps what's stored. Nothing is saved: no draft, no version, no job. The answer reads the way `GET ?draft=true` does, populated to `depth` (0 to 5, default 1) with the rights of whoever minted the token, so a field you can't read stays hidden even if `data` sends it. Join fields come back unfilled for a token, and for a global. File URLs in the answer are a `403` for the token, as they are for the read token: public files load fine in an `<img>`, and for the rest, use your site's `read:drafts` key or a public URL.

### What `data` drops

Half-typed forms are the normal case here, so `data` is read leniently. A key is dropped, and the stored value kept, when it:

- names no field;
- names a field you aren't allowed to change;
- names one of the server's own fields: `id`, `createdAt`, `updatedAt` and `status`, and on uploads `filename`, `mimeType`, `filesize`, `width`, `height`, `sizes`, the `url`s and the focal point;
- has a value of the wrong type. Nothing is converted: `"2"` for a number is dropped, not read as 2;
- holds rich text a save would refuse;
- holds a link a save would refuse: not a document ID, a document you can't read, one in another collection, or one the field's [`filterOptions`](/relationships#limit-what-a-link-may-point-at) rules out;
- would take the links `data` adds past 1,000.

Each key is judged on its own, so one bad field never costs you the rest. Every link fills in its own copy of what it points at, which is why there's a cap. And the answer as a whole is held to the [32 MiB budget](/relationships#how-big-an-answer-can-get) of every read: past it, a live preview is a `400`, so ask for a lower `depth` or leave out the links that fill it.

The body itself is checked strictly: `data` must be an object, `depth` a whole number, no other key, no query parameters, and no more than the 10 MB of any write. A `depth` over 5 is `400 depth must be between 0 and 5`.

### Who can call it

The live preview token for this document, or someone signed in who may read its draft. An API key gets `403 Previews are for signed-in users, not API keys.`, and a token gets `403 A preview token can't do that.` anywhere but its own document's route. A document you can't read is a `404`, and that comes before the `409` for a missing `site_url`.

## Calling from the browser

Your site calls the live preview route from the browser, so these two routes, and only these, answer CORS, for the origin of `site_url` alone. A preflight from there gets `204` with `Access-Control-Allow-Methods: POST`, `Access-Control-Allow-Headers: authorization, content-type` and `Access-Control-Max-Age: 600`. Every answer to that origin carries `Access-Control-Allow-Origin`, errors included, so your page can read a `401` and wait for the next token. Every answer from these routes carries `Vary: Origin`. Any other origin gets no CORS headers at all.

There's never `Access-Control-Allow-Credentials`. The token is the credential, and cookies don't ride along. So call with the token in `authorization`, never with cookies. And don't add your site's origin to [`allowed_origins`](/configuration#auth) to quiet the `403 This request came from another site.` a cookie call gets: that would let your site make every cookie-signed write in the API.

## How long tokens last

Both kinds start with `tcp_`. A read token lasts five minutes and a live preview token ten. Only a hash of each is stored, and they're never logged.

A token belongs to the session that asked for it, and stops working when that session ends: you sign out, end it from your sessions, or it runs past [`session_idle` or `session_absolute`](/reference/config#auth). Using a token doesn't keep its session alive. A new password, or deleting your account, ends every token you hold. Tokens read with your rights as they are at that moment, so losing `readDrafts` stops them at once. They never count as an Admin, whoever minted them.

Each session keeps its newest 200 tokens. Minting one more deletes the oldest, so with more than 200 out at once, the oldest stops working before its time.

A token that has expired, or whose session ended, is `401 This preview token isn't valid, or has expired.` A session that ends while a token is being minted gets `401 This session has ended. Sign in again.`

## Errors

| Status | Detail | Cause |
|---|---|---|
| `400` | `depth must be between 0 and 5` | A live preview `depth` over 5. |
| `400` | ``unknown field `x`, expected `data` or `depth` `` | Another key in a live preview body. The preview route's body takes only `rotate`. |
| `400` | ``unknown query parameter `depth` `` | Any query parameter on these four routes. |
| `400` | ``the answer would be over 32 MiB with its links, joins and virtual fields filled in; ask for a lower `depth`, fewer fields with `select` or `populate`, or `joins=false` `` | A live preview, or a token's read, that would copy in more than 32 MiB. |
| `401` | `Sign in first.` | No credentials. |
| `401` | `This preview token isn't valid, or has expired.` | A token past its time, or whose session ended. |
| `401` | `This session has ended. Sign in again.` | Signed out while a token was being minted. |
| `403` | `Previews are for signed-in users, not API keys.` | An API key on any of the four routes. |
| `403` | `A preview token can't do that.` | A token used anywhere it doesn't reach. |
| `403` | ``You don't have permission to preview the drafts of `posts`.`` | Signed in without `readDrafts` on that collection. |
| `404` | none | No such collection or document, or one you can't read. |
| `409` | `Set [live_preview] site_url to preview.` | No `site_url`. Checked after access and existence, so a `403` or `404` comes first. |
