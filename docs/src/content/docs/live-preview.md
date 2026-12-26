---
title: Live preview
description: Show a draft on your own site before it's published, redraw it with an editor's unsaved changes, and share it with someone who has no account. New in v0.4.0.
---

A draft is only half reviewed until you've seen it on the page. The headline that fits in the editor wraps to three lines on a phone; the cover photo crops someone's head off. Live preview closes that gap. The schema says where a document lives on your site, the server fills in the link from the draft, and short-lived tokens let your site read that one draft, or show it with changes nobody has saved yet. A share link does the same for someone without an account, for as long as you pick.

:::note[New in v0.4.0]
Everything on this page arrived in v0.4.0. v0.3.0 has no preview or share routes, and stops on a `[live_preview]` section as an unknown key.

This is the server half, plus the [packages](#listen-from-your-site) your site listens with. The admin's preview pane, which hands its tokens to your site, comes later. Until it lands, the routes below work, but nothing in the admin calls them for you.
:::

Here's the whole round trip, from asking for the links to your page redrawing. Step 1 is a request you can send yourself. Steps 2 and 3 are the admin's job, and its preview pane hasn't shipped, so for now nothing does them for you. Steps 4 and 5 work today, given the token from step 1:

![Someone signed in asks the preview route for the links and gets a live preview URL and a tcp_ token. Your page opens in a frame or window, posts ready, and receives the token by postMessage. Each unsaved change reaches your page by postMessage; your page sends it with the token to the live-preview route, which saves nothing and answers with the document as it would read after a save, and your page redraws. The next change goes round again.](../../assets/diagrams/live-preview.svg)

*Live preview, one change at a time. Nothing is saved until the editor saves.*

## Say where your site is

Templates in a schema are paths, never full addresses. The site they open on comes from the server's config, so one schema works in development, staging and production:

```toml
[live_preview]
site_url = "https://www.example.com"
```

`site_url` is an `http` or `https` address with no query or fragment. A path is kept, so `https://example.com/site` works too, and every template is added after it. One `site_url` serves every collection on a server. Without one, the preview and share routes answer `409 Set [live_preview] site_url to preview.` The variable is `TACHYON_LIVE_PREVIEW__SITE_URL`. [Configuration keys](/reference/config#live_preview) lists the rest of the section.

## Say where a document lives

Give a collection or a global an `admin` block in its schema:

```json
"admin": {
  "preview": {
    "url": "/preview/{collection}/{id}",
    "shareUrl": "/blog/{slug}?id={id}#token={token}"
  },
  "livePreview": {
    "url": "/{slug}",
    "breakpoints": [{"name": "mobile", "label": "Mobile", "width": 375, "height": 667}]
  }
}
```

| Option | Does |
|---|---|
| `admin.preview.url` | The page a preview opens: usually a route on your site that turns on its own draft mode. |
| `admin.preview.shareUrl` | The page a [share link](#share-links) opens. The only template that takes `{token}`. |
| `admin.livePreview.url` | The page shown beside the editor while it changes. |
| `admin.livePreview.breakpoints` | Sizes to show it at: 1 to 20, each with a unique `name`, a `label`, and a `width` and `height` from 1 to 10000 pixels. |

A placeholder is `{id}`, `{collection}`, `{locale}`, a top-level `text` or `slug` field, or `{token}`, which only `shareUrl` takes. `{locale}` fills in empty for now. `{collection}` and `{locale}` always mean the slug and the locale, so a template can't use them in a collection that has a field of that name; rename the field to put it in a URL.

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

A schema is refused with a `422` when you save it, naming the template. `shareUrl` gets the same checks as `url`, apart from `{token}`:

| Mistake | Message |
|---|---|
| Not a path | ``admin.preview.url: must be a path starting with /, such as /blog/{slug}`` |
| A `{` left open | ``admin.preview.url: a `{` is never closed`` |
| An unknown placeholder | ``admin.livePreview.url: `{nope}` must be {id}, {collection}, {locale} or a top-level text or slug field`` |
| `{token}` in a preview URL | ``admin.preview.url: Preview hands its token to the site by postMessage; `{token}` goes only in shareUrl`` |
| `{token}` in a live preview URL | ``admin.livePreview.url: `{token}` goes only in shareUrl; live preview gets its token by postMessage`` |
| A space, a control character or `\` | ``admin.preview.url: can't hold spaces, control characters or `\` `` |
| A `.` or `..` segment | ``admin.preview.url: can't have `.` or `..` segments`` |
| `{collection}` with a field called `collection` | ``admin.preview.url: `{collection}` is reserved for the collection the preview is for, so it can't name the field `collection`; rename the field to use it`` |
| No breakpoints, or more than 20 | `admin.livePreview.breakpoints: give 1 to 20 breakpoints` |
| A name used twice | ``admin.livePreview.breakpoints: `mobile` names more than one breakpoint`` |
| A size out of range | ``admin.livePreview.breakpoints: `mobile`: width and height are 1 to 10000 pixels`` |
| No name or label | `admin.livePreview.breakpoints: breakpoint 0 needs a name and a label` |

The same checks run on `[live_preview]`'s defaults when `tachyon serve` starts, with the message under `live_preview.url` or `live_preview.breakpoints`.

Earlier builds of `main` took `{token}` in `preview.url`. A schema saved then still loads, but its `{token}` fills with nothing, so `preview` comes back `null`. The server warns once at startup for each one, by name:

```text
`posts`: admin.preview.url has {token}, which no longer fills; Preview hands its token by postMessage
```

Take `{token}` out of `preview.url` to get the link back. If it was there for people without an account, move it to `shareUrl`.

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
  "preview": "https://www.example.com/preview/posts/0196f0b2-…"
}
```

The URLs fill only from fields you can read. A URL whose placeholder has no value is `null`, and so is a default naming a field this collection doesn't have. `livePreview` is `null` when neither the schema nor `[live_preview]` gives it a URL or breakpoints. The answer is never cached.

Only someone signed in may ask, with a session cookie or a session token, and only for a draft they can read (what's published, in a collection without drafts). An API key gets `403 Previews are for signed-in users, not API keys.`, and a preview token gets a `404`.

## Let your site read the draft

Your site can't read a draft on its own. Ask with `{"previewToken": true}` as the body and the answer carries a read token for this one document:

```json
{
  "preview": "https://www.example.com/preview/posts/0196f0b2-…",
  "previewToken": {"expiresAt": "2026-12-01T17:05:00Z", "token": "tcp_…"}
}
```

That's all it holds: no live preview token is minted with it. Leave `previewToken` out and no read token is minted at all. `previewToken` is `null` when there's no preview URL to use it with, and asking for it together with `rotate` is `400 rotate and previewToken can't be asked together.`

The token never goes in a URL. A URL gets forwarded, pasted into chat, and kept in browser history and server logs. A message to one window doesn't. So whoever asks for the token opens `preview` in a new window and hands the token over with `postMessage`. That's the admin's job, and its Preview button will do it once the preview pane lands. Nothing does it yet, so treat what follows as what the token reads, not a recipe you can run end to end today.

With the token, a server reads the draft:

```sh
curl 'localhost:3000/api/posts/0196f0b2-…?draft=true&depth=0' \
  -H "authorization: Bearer tcp_…"
```

That's the whole of it: a `GET` of that document or global, at the ID it was minted for, with `draft` and `depth`. Join fields come back unfilled, since the documents that link to this one aren't the token's to read. Another document, a list, a write, or any other query parameter (`select`, `populate`, `joins`, `format` and the rest) is a `404`, the same as a document that isn't there, so a token can't even tell which routes exist. It lasts five minutes, and anyone holding it can use it until then.

Mind `depth`. The token reads with your rights, not the site's, so the documents a draft links to come back as you see them, drafts and fields only you may see included. Leave `depth` out and you get the default of 1. Pass `depth=0` unless you need the linked documents. File URLs in the answer are a `404` for the token too.

For drafts your server reads on its own, give it a [`posts:read:drafts` key](/api-keys#read-drafts-keys), which reads drafts and can't change anything.

## Show unsaved changes

What makes live preview live is that your site redraws as the editor types, before anything is saved. It sends the form's unsaved values, and gets back the document as it would read after a save:

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/live-preview \
  -H "authorization: Bearer tcp_…" \
  -H 'content-type: application/json' \
  -d '{"data": {"title": "Not saved yet", "author": "0196f0b3-…"}, "depth": 1}'
```

Use `/api/globals/{slug}/live-preview` for a global. The token here is `livePreview.token` from the preview answer, which the admin's preview pane will hand to your page by `postMessage` once it lands. It reaches this route for its own document and nothing else, and lasts ten minutes. Send `{"rotate": true}` to the preview route before then and the answer is only a fresh one:

```json
{"livePreview": {"expiresAt": "2026-12-01T17:20:00Z", "token": "tcp_…"}}
```

Each token is `null` when there's no URL to use it with, and so is the rotate answer's `livePreview`. A live preview token reads whatever you can, so never put it in a URL. The schema won't let you: `{token}` in a live preview URL is refused.

Each top-level field in `data` replaces the draft's, `null` clears it, and anything you leave out keeps what's stored. Nothing is saved: no draft, no version, no job. The answer reads the way `GET ?draft=true` does, populated to `depth` (0 to 5, default 1) with the rights of whoever minted the token, so a field you can't read stays hidden even if `data` sends it. Join fields come back unfilled for a token, and for a global. File URLs in the answer are a `404` for the token, as they are for the read token: public files load fine in an `<img>`, and for the rest, use your site's `read:drafts` key or a public URL.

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

The live preview token for this document, or someone signed in who may read its draft. An API key gets `403 Previews are for signed-in users, not API keys.`, and a token gets a `404` anywhere but its own document's route. A document you can't read is a `404`, and that comes before the `409` for a missing `site_url`.

## Calling from the browser

Live preview's route is called from the page in the browser, so the two live preview routes, and only these, answer CORS, for the origin of `site_url` alone. A preflight from there gets `204` with `Access-Control-Allow-Methods: POST`, `Access-Control-Allow-Headers: authorization, content-type` and `Access-Control-Max-Age: 600`. Every answer to that origin carries `Access-Control-Allow-Origin`, errors included, so your page can read a `401` and wait for the next token. A `429` and a busy server's `503` carry it too, along with `Access-Control-Expose-Headers: retry-after`, so your page can read how long to back off. Every answer from these routes carries `Vary: Origin`. Any other origin gets no CORS headers at all.

There's never `Access-Control-Allow-Credentials`. The token is the credential, and cookies don't ride along. So call with the token in `authorization`, never with cookies. And don't add your site's origin to [`allowed_origins`](/configuration#auth) to quiet the `403 This request came from another site.` a cookie call gets: that would let your site make every cookie-signed write in the API.

Every other route answers no CORS, document reads included. A page can't read a draft from the browser with a read token or a share link; its own server has to.

## Listen from your site

You don't have to write the browser half yourself. Three packages wait for the admin's messages, send each change to the live preview route with the token, and hand you back the merged document:

| Package | For |
|---|---|
| [`@tachyoncms/live-preview`](/reference/packages/live-preview) | Any page. No framework and no dependencies. |
| [`@tachyoncms/live-preview-react`](/reference/packages/live-preview-react) | React 18 or later: the `useLivePreview` hook and `RefreshRouteOnSave`. |
| [`@tachyoncms/live-preview-vue`](/reference/packages/live-preview-vue) | Vue 3.3 or later: the `useLivePreview` composable. |

:::note[The admin's preview pane comes later]
The packages are on npm, version 0.1.0. The [admin](/admin) shipped in v0.5.0 without the preview pane that sends the messages they listen for ([#285](https://github.com/tachyon-cms/tachyoncms/issues/285)). Until it does, a page using them renders what you gave it and nothing more.
:::

```sh
npm install @tachyoncms/live-preview-react
```

Swap in `-vue`, or the plain `@tachyoncms/live-preview`. The framework packages bring the plain one with them.

Your server still needs [`site_url`](#say-where-your-site-is) set to your site. Without it, the browser blocks every request the packages make.

### React

Pass the hook the document as your page rendered it, and you get back the one with the editor's changes in. It runs in the browser, so in a framework with server components, such as Next.js, the file starts with `"use client"`:

```tsx
"use client";
import { useLivePreview } from "@tachyoncms/live-preview-react";

export function Post({ post }: { post: { id: string; title: string } }) {
  const { data, isLoading } = useLivePreview({
    serverURL: "https://cms.example.com",
    initialData: post,
    depth: 1,
  });
  return <h1>{data.title}</h1>;
}
```

`initialData` can be a new object on every render. What's been typed doesn't flicker back, because an answer stays for as long as `initialData` keeps the same `id`.

If your server reads drafts itself with a [`read:drafts` key](/api-keys#read-drafts-keys), you don't need the merged document. Render `RefreshRouteOnSave` instead, and it calls `refresh` after each create, save, autosave, publish and delete in the admin:

```tsx
"use client";
import { RefreshRouteOnSave } from "@tachyoncms/live-preview-react";
import { useRouter } from "next/navigation";

export function Refresh() {
  const router = useRouter();
  return <RefreshRouteOnSave serverURL="https://cms.example.com" refresh={() => router.refresh()} />;
}
```

It renders nothing, and it ignores events from any origin but `serverURL`'s. There's no Vue version. In Vue or plain JavaScript, listen for `message` yourself and check each event with `isDocumentEvent(event, serverURL)`.

### Vue

Call `useLivePreview` in `setup`. `serverURL`, `initialData`, `depth` and `apiRoute` each take a plain value, a ref or a getter. To follow a prop, pass a getter:

```vue
<script setup>
import { useLivePreview } from "@tachyoncms/live-preview-vue";

const props = defineProps(["post"]);
const { data, isLoading } = useLivePreview({
  serverURL: "https://cms.example.com",
  initialData: () => props.post,
  depth: 1,
});
</script>

<template>
  <h1>{{ data.title }}</h1>
</template>
```

`data` and `isLoading` are read-only refs. It listens from mount to unmount. When the value of `serverURL`, `depth` or `apiRoute` changes, it subscribes again. A getter that returns the same value as before doesn't.

### Without a framework

`subscribe` calls you back with each merged document, and returns what you pass to `unsubscribe`:

```js
import { subscribe, unsubscribe } from "@tachyoncms/live-preview";

const sub = subscribe({
  serverURL: "https://cms.example.com",
  depth: 1,
  callback: (post) => {
    document.querySelector("h1").textContent = post.title;
  },
});

// When the page is done with it:
unsubscribe(sub);
```

`unsubscribe` stops listening, clears any waiting change and aborts the request in flight.

### Options

The hooks and `subscribe` take the same options, apart from the first two rows:

| Option | Does |
|---|---|
| `callback` | `subscribe` only. Called with the document as it would read after a save. |
| `initialData` | The hooks only. The document as your page rendered it, shown until an answer for it comes back. |
| `serverURL` | Where the admin and the API are served, such as `https://cms.example.com`. Required. |
| `apiRoute` | The API's path on `serverURL`. Defaults to `/api`. |
| `depth` | How deep to fill in links, 0 to 5. Left out, the server's default of 1 applies. |
| `onError` | Called with each change that couldn't be merged. |
| `requestHandler` | Called as `(url, init)` in place of `fetch`, to add headers or send the request through a proxy. |

`serverURL` is an origin and nothing else: `http:` or `https:`, a host, maybe a port, and at most a trailing `/`. `https://cms.example.com/admin` is refused, because a path would still match the admin's messages but send every request to the wrong place. If your API sits under a prefix, put the whole of it in `apiRoute` instead: `apiRoute: "/cms/api"`.

`apiRoute` is a path starting with exactly one `/`. A backslash or a control character is refused, since a URL parser reads `/\evil.example.com` as another host. Trailing slashes are dropped, however many. Every request goes to `serverURL`'s origin, and one that would land anywhere else isn't sent.

`depth` isn't checked in the browser. Outside 0 to 5, the server answers every change with a `400`, and it goes to `onError`.

`onError` gets one of four things:

- a `LivePreviewError`, when the server refused the change. Its `status` says how. A `401` never arrives here: it only means the token ended, so the packages wait for the next one and send the latest change. Neither does a `429` or a `503`: the packages wait out `Retry-After`, then send the latest change again. A `Retry-After` of 1 to 60 seconds is used as given; anything outside is clamped to that range, and a missing or unreadable one counts as 5 seconds. Up to half a second of jitter is added, so editors refused together don't all return together. `retryAfter` on the error holds the seconds the server asked for, when it sent a readable value. A `503` while the server is still starting up isn't backed off, and reaches `onError` as a fetch error until the startup answer carries CORS.
- the error `fetch` threw, when no answer came, or a redirect, which isn't followed. A CORS block from an unset `site_url` looks like this.
- an `Error`, when the admin's message can't be routed: it names no document, or a slug or ID of `.` or `..`.
- a `SyntaxError`, when the server answers with something that isn't JSON.

Whichever it is, the page keeps the last answer until the next change. Nothing is logged unless you log it. The hooks also pass a bad `serverURL` or `apiRoute` to `onError`; see below.

### What `data` and `isLoading` hold

Until an answer for this document comes back, `data` is `initialData`, the latest you passed, and `isLoading` is `true`. After that, `data` is the server's answer and `isLoading` is `false`. On the server and on the first render, `isLoading` is `true`. On a page nothing frames or opened, it turns `false` once mounted. Nothing touches `window` before then, so server rendering is safe.

An answer counts only while its `id` matches `initialData`'s. A router that keeps the component mounted while you move to another post passes that post's `initialData`, so you see it, and not the last post's changes. If `initialData` has no `id`, as for a global before its first save or a query that leaves `id` out, every answer counts. Change `serverURL` and the old admin's answer goes too.

### Outside the admin

The hooks and `RefreshRouteOnSave` listen whenever your page is in a frame, any frame, or was opened by another window. That's how the admin's preview reaches it, but they can't tell the admin from anyone else who frames your page. They don't need to. A message still counts only when it comes from `serverURL`'s origin and from the window that frames or opened your page, so in someone else's frame they just stay on `initialData`, with `isLoading` `true`.

A normal visit, which is nearly every public one, has neither a frame nor an opener. Nothing will ever answer, so:

- the hooks don't listen, don't check their options, and render `initialData`. `isLoading` is `true` on the server and on the first render, and turns `false` once the component mounts. A missing `serverURL` in a production build can't break a public page.
- `RefreshRouteOnSave` doesn't listen.
- `subscribe` still checks its options and throws on a bad one, but nothing ever calls `callback`.

In a frame or an opened window, a bad `serverURL` or `apiRoute` makes `subscribe` throw a `TypeError` at once. The hooks never throw. They pass it to `onError`, or `console.error` if you gave none, once for each mount and again whenever one of those options changes, and render `initialData` with `isLoading` `false`. React's StrictMode mounts twice in development, so there you'll see it twice. `RefreshRouteOnSave` logs a bad `serverURL` with `console.error`.

### What they check for you

- A message counts only when it comes from `serverURL`'s origin, and from the window that frames or opened your page. Another tab or frame on the admin's origin, such as an uploaded HTML file, doesn't count. The `ready` message your page sends goes to that one window and that one origin, never `*`.
- The live preview token stays in memory, inside the subscription. It's sent as `authorization: Bearer`, never in a URL, storage or a log. Requests go without cookies and don't follow redirects, so neither the token nor the draft goes anywhere but `serverURL`.
- A change that arrives before a token waits for one, and goes out the moment the token lands. Once there's a token, changes are debounced by a tenth of a second, and a newer one aborts the request still in flight.
- Each collection slug, global slug and ID is encoded as one path segment, and `.` or `..` is refused.

### Smaller pieces

`@tachyoncms/live-preview` exports the parts `subscribe` is built from, for when you need one on its own:

| Export | Does |
|---|---|
| `originOf(serverURL)` | Returns the origin, or throws the `TypeError` `subscribe` would. Use it to check a `serverURL` up front, at build time say. |
| `ready(serverURL)` | Tells the admin your page is listening, so it sends the form and a token. `subscribe` already does this. |
| `isLivePreviewEvent(event, serverURL)` | `true` for a form change from the admin. |
| `isDocumentEvent(event, serverURL)` | `true` for a create, save, autosave, publish or delete from the admin. |
| `mergeData({serverURL, token, collection, id, data, ...})` | Makes one live preview request, with `global` in place of `collection` and `id` for a global. Also takes `apiRoute`, `depth`, `signal` and `requestHandler`. Throws a `LivePreviewError` for an error status. |

## How long tokens last

Both kinds start with `tcp_`. A read token lasts five minutes and a live preview token ten. Only a hash of each is stored, and they're never logged.

A token belongs to the session that asked for it, and stops working when that session ends: you sign out, end it from your sessions, or it runs past [`session_idle` or `session_absolute`](/reference/config#auth). Using a token doesn't keep its session alive. A new password, or deleting your account, ends every token you hold. Tokens read with your rights as they are at that moment, so losing `readDrafts` stops them at once. They never count as an Admin, whoever minted them.

Each session keeps its newest 200 tokens. Minting one more deletes the oldest, so with more than 200 out at once, the oldest stops working before its time.

A token that has expired, or whose session ended, is `401 This preview token isn't valid, or has expired.` A session that ends while a token is being minted gets `401 This session has ended. Sign in again.`

[Share links](#share-links) are the exception to all of this: they outlive the session on purpose.

## Share links

Some of the people who need to see a draft have no account: the client signing off a landing page, the freelancer checking their piece before it goes out. A share link shows them that one draft, for as long as you pick, and nothing else:

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/share \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"expiresIn": 604800, "note": "for the freelancer"}'
```

```json
{
  "expiresAt": "2026-12-09T17:00:00Z",
  "id": "0196f0c4-…",
  "note": "for the freelancer",
  "token": "tcl_…",
  "url": "https://www.example.com/blog/hello?id=0196f0b2-…#token=tcl_…"
}
```

The answer is a `201`, never cached. Use `/api/globals/{slug}/share` for a global. The body is optional:

| Key | Default | Takes |
|---|---|---|
| `expiresIn` | `900` (15 minutes) | Seconds, a whole number from 60 to 604800 (7 days). |
| `note` | none | Up to 200 characters to tell your links apart. Other people read it, so control characters, bidi controls and line separators are refused. It never goes in the URL. |

`null` for either is the same as leaving it out. `url` is your `shareUrl` filled in, or `null` when there's no `shareUrl` or it has no `{token}`. It's never `preview.url`, which leads to a route that trades read tokens.

### Who can share

Minting takes the right to publish that document, since whoever decides what goes live should decide who sees it early. An Editor can. An Author gets `403 Only someone who can publish this document can share it.`, even on their own draft, until a `publish` [rule](/access-rules) gives them the right.

- A document whose draft you can't read is a `404`, as if it weren't there. A global's is a `403`, since a global's existence is no secret.
- A collection or global without drafts has nothing to show before it's published, so that's a `400`.
- `users` and folders have no share route at all: a `404`, whoever asks.
- You can hold 200 live links. The 201st is `409 You have 200 live share links; revoke some first.` Nothing old is pushed out to make room, because somebody is holding it.
- Without a `site_url`, it's the `409` the preview routes give, after every other check.

Scripts mint with a [`posts:share` key](/api-keys#share-keys), or `*:share`, or `admin`. Any other key gets ``403 This API key can't share `posts`; it needs the posts:share scope.``

### Put the token in the fragment

Put `{token}` after a `#`, as in the example. A browser never sends the fragment to a server, so it stays out of your site's access logs, your CDN's and any `Referer` header. A token in the query sits in those logs for as long as the link lives.

The fragment needs a script, then, and that script has one job: send the token to your own server. Document routes answer no CORS, so the page can't read the draft from the browser itself. Your server reads it:

```sh
curl 'localhost:3000/api/posts/0196f0b2-…?draft=true' \
  -H "authorization: Bearer tcl_…" \
  -H 'tachyon-share: 1'
```

Send exactly one `Tachyon-Share: 1`. Without it, that's a `404`, and so is `0`, an empty value, `true` or the header twice. The header keeps a `tcl_` token from passing as a `tcp_` one. A route written for read tokens checks with a plain read, which gets the `404`, so a share link can never turn on that route's draft mode. It's also why such a route must build its own request to the server and never forward the visitor's headers.

### What a share link reads

The draft as it is now, not a copy from when you minted it, so the reviewer sees every save. Everything else comes back as anyone with your rights would see it published:

- What the draft links to comes back as published, never as a draft. A linked document that was never published comes back as its bare ID, the way a link you can't read does.
- Linked documents are populated under your read rules, user profiles you can read included.
- `depth` stops at 1: ask for 5 and you get 1.
- It reads with your rights at each request, narrowed by your key's scopes if a key minted it.
- Files load as they would for anyone without an account, so public media shows and the rest doesn't.

Everything else is a `404`: another document, a list, live preview's route, the file route, any other query parameter. A share link can't mint or revoke links either.

### What ends a link

A link ends at once when:

- it expires, or you revoke it;
- you're deleted, change your password or email or have them changed for you, or your role changes, up or down (changing it back doesn't revive the link);
- the key that minted it is revoked, rotated or expires. A key with a day left can't mint a week: the link's `expiresAt` is the key's own end;
- the document is trashed, deleted or unpublished. Restoring it from the trash brings no link back.

An email change keeps your API keys, so a `share` key can mint new links straight after.

Losing `read`, `readDrafts` or the right to publish through a rule or role edit is checked at every request instead. The link gets the `404` straight away, and works again if the right comes back before it ends. A mint that races any of these is refused, or its link is deleted with the rest, with two exceptions that change nothing. A mint that waits on an unpublish lands just after it, and its link works, as one minted a moment later would. A mint that races your own deletion leaves a row that never reads.

Signing out doesn't end a share link. A week-long link that died when you closed your laptop would be no use, so share links belong to no session, and ending every session you have leaves them working. If an account is compromised, reset its password: that ends its sessions, keys and share links together.

A dead link is `401 This preview token isn't valid, or has expired.`

### Revoke a link

```sh
curl -X DELETE localhost:3000/api/posts/0196f0b2-…/share/0196f0c4-… \
  -H "authorization: Bearer $TOKEN"
```

That revokes one link and answers `204`. `DELETE /api/posts/{id}/share` revokes every one you can reach on the document and answers with the count, `{"revoked": 3}`. Globals use `/api/globals/{slug}/share`.

You reach your own links, and someone with the right to publish the document reaches everyone's. A key reaches only its owner's. A link that isn't on this document, or isn't yours to revoke, is a `404`, and so is either route on a document you can't read.

Turning a collection's drafts off refuses its links, but doesn't strand them: you can still revoke your own, and an Admin can revoke everyone's. Revoking all leaves the editors' own preview tokens alone.

`GET /api/posts/{id}/share` lists the document's live links you can reach, newest first, with each one's `note`, who made it and when it expires, but never its token. `GET /api/auth/shares` lists your own across every document, and `DELETE /api/auth/shares` revokes them all, which is the quick way out if you shared too freely. See [Share links](/reference/http-api/drafts-and-history#share-links) in the reference.

## Errors

| Status | Detail | Cause |
|---|---|---|
| `400` | `depth must be between 0 and 5` | A live preview `depth` over 5. |
| `400` | ``unknown field `x`, expected `data` or `depth` `` | Another key in a live preview body. The preview route's body takes only `rotate` and `previewToken`. |
| `400` | `rotate and previewToken can't be asked together.` | Both in one preview body. |
| `400` | ``unknown query parameter `depth` `` | Any query parameter on the preview, live preview and share routes. |
| `400` | ``the answer would be over 32 MiB with its links, joins and virtual fields filled in; ask for a lower `depth`, fewer fields with `select` or `populate`, or `joins=false` `` | A live preview, or a token's read, that would copy in more than 32 MiB. |
| `400` | `The body must be a JSON object.` | A share body that isn't one. |
| `400` | `expiresIn can be 60 to 604800 seconds (7 days).` | A share `expiresIn` out of range, or not a whole number. |
| `400` | `note can be at most 200 characters, with no control or bidi characters.` | A share `note` too long, or holding a refused character. |
| `400` | `` `x` isn't asked here; send expiresIn and note. `` | Another key in a share body. |
| `400` | `` `posts` has no drafts, so there's nothing to share before publishing. `` | Sharing in a collection or global without drafts. |
| `401` | `Sign in first.` | No credentials. |
| `401` | `This preview token isn't valid, or has expired.` | A token or share link past its time, or ended. |
| `401` | `This session has ended. Sign in again.` | Signed out while a token was being minted. |
| `401` | `Sign in again.` | Your role, session or key changed while a share link was being minted. |
| `403` | `Previews are for signed-in users, not API keys.` | An API key on a preview or live preview route. |
| `403` | ``You don't have permission to preview the drafts of `posts`.`` | Signed in without `readDrafts` on that collection. |
| `403` | ``This API key can't share `posts`; it needs the posts:share scope.`` | A key without `share` or `admin` on a share route. |
| `403` | `Only someone who can publish this document can share it.` | Sharing without the right to publish. |
| `404` | none | No such collection or document, one you can't read, a share link that isn't yours to revoke, or a token or share link used anywhere it doesn't reach. |
| `409` | `You have 200 live share links; revoke some first.` | A 201st live share link. |
| `409` | `Set [live_preview] site_url to preview.` | No `site_url`. Checked after access and existence, so a `403` or `404` comes first. |
