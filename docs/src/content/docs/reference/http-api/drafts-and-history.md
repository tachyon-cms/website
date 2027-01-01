---
title: Drafts and history API
description: The publish, schedule, version, diff and trash endpoints in TachyonCMS, new in v0.3.0, and the preview and share link endpoints, new in v0.4.0.
sidebar:
  label: Drafts and history
---

Part of the [HTTP API](/reference/http-api) reference. [Requests and responses](/reference/http-api#requests-and-responses) covers what every endpoint shares, and [Who can call what](/reference/http-api#who-can-call-what) explains the **Who** rows.

:::note[New in v0.3.0, v0.4.0 and v0.8.0]
Every endpoint on this page arrived in v0.3.0, except the [preview](#previews) and [share link](#share-links) ones, which arrived in v0.4.0, and [reading one trashed document](#get-apicollectiontrashid), new in v0.8.0. v0.2.0 answers them with a `404`, and so does v0.3.0 the preview and share link ones.
:::

The guides explain the ideas: [Drafts and publishing](/drafts), [Live preview](/live-preview), [Version history](/versions), [Scheduled publishing](/scheduling) and [The trash](/trash).

None of these endpoints take query parameters except where a **Query** row says so. An unknown one is a `400` that names it.

New in v0.8.0, the writes on this page that change a document or global take `Tachyon-If-Not-Locked: true` and `Tachyon-Lock-Token`, and answer `423` while someone else is editing: see [Writes that respect a lock](/reference/http-api/documents#writes-that-respect-a-lock).

## Rights

The **Who** rows name these rights. Each follows the role's `content` ability unless the schema's [`access`](/access-rules#rules-for-drafts-and-history) gives it a rule, and the read rule always applies on top.

| Right | `content: all` | `content: own` | `content: read`, signed out | Key scopes |
|---|---|---|---|---|
| `readDrafts` | every document | their own | no | `collection:write`, `*:write`, `admin`, `collection:read:drafts`, `*:read:drafts` |
| `readVersions` | every document | their own | no | `collection:write`, `*:write`, `admin` |
| `publish` | every document | no | no | `collection:publish`, `*:publish`, `admin` |
| `delete` | every document | their own | no | `collection:write`, `*:write`, `admin` |

A `:publish` key decides what it may publish by its owner's rights, and every answer it gets holds only `{"id"}`. Nobody created a global, so `own` reaches no global.

A document you can't reach is a `404`. Where you can read what's published but not the draft, a publish or schedule is a `403` instead. A global's existence is no secret, so a refused global is always a `403`.

## Publishing

### `POST /api/{collection}/{id}/publish`

Copies the draft over what's live, after full validation. It also cancels the document's pending [scheduled publish](/scheduling#publishing-or-unpublishing-by-hand), even when `skipUnchanged` finds nothing to publish. A scheduled unpublish stays.

| | |
|---|---|
| Who | `publish` and `readDrafts` on the document |
| Body | None, or optionally `{"updatedAt", "onlyFields", "skipUnchanged"}`: see [Publish only what you checked](/drafts#publish-only-what-you-checked). |
| Returns | `200` and the published document, links filled in to depth 1. A `:publish` key gets `{"id"}`. |
| Headers | New in v0.8.0, `Tachyon-If-Not-Locked: true` and `Tachyon-Lock-Token` |
| Errors | `400` the collection has no drafts, or a body or `Tachyon-If-Not-Locked` that doesn't read; `401`; `403`; `404`; `409 This document changed since you read it.` (`code` `stale`; before v0.5.0, `the draft changed since you read it`) or `409 the draft has changes outside onlyFields` (`code` `outside`); `422` a `required` field is missing, a link points at a document that isn't published or that you can't read (`code` `missing-link` when that's every error), or a `unique` value is taken by another published document; `423` someone else is editing it (`code` `locked`), checked before the body. See [the codes](/drafts#publish-only-what-you-checked). |

```sh
curl -X POST localhost:3000/api/posts/01a1aeda-247d-7036-8c3e-6858c3682b86/publish \
  -H "authorization: Bearer $TOKEN"
```

The response carries `publishedAt` and `"status": "published"`. See [Publish](/drafts#publish) for an example.

### `POST /api/{collection}/{id}/unpublish`

Takes the published copy down and leaves the draft as it was. It also cancels both sides of the document's [schedule](/scheduling#publishing-or-unpublishing-by-hand).

| | |
|---|---|
| Who | As for publishing |
| Returns | `200` and the draft, with `"status": "draft"`. A `:publish` key gets `{"id"}`. |
| Headers | New in v0.8.0, `Tachyon-If-Not-Locked: true` and `Tachyon-Lock-Token` |
| Errors | `400`; `401`; `403`; `404`; ``409 `{id}` isn't published``; `423` |

### `POST /api/globals/{slug}/publish`

Publishes a global's draft. As for a document, with a `403` rather than a `404` when you may not, and it cancels the global's pending scheduled publish the same way.

| | |
|---|---|
| Who | `publish` and `readDrafts` on the global |
| Body | As for a document |
| Returns | `200` and the published global |
| Headers | As for a document |
| Errors | `400`; `401`; `403`; `404` no such global; `409` as for a document; `422`; `423` |

### `POST /api/globals/{slug}/unpublish`

Takes a global down. Until it's published again, `GET /api/globals/{slug}` reads `{}`. It also cancels both sides of the global's [schedule](/scheduling#publishing-or-unpublishing-by-hand).

| | |
|---|---|
| Who | As for publishing a global |
| Headers | As for a document |
| Returns | `200` and the draft |
| Errors | `400`; `401`; `403`; `404`; `409`; `423` |

### `POST /api/publish-batch`

New in v0.4.0. Publishes up to 100 drafts in one transaction, all of them or none. A link from one to another counts as published, so drafts that link each other can go live together. See [Drafts that link each other](/drafts#drafts-that-link-each-other). From v0.5.0, each document's pending scheduled publish is canceled as it goes live, as on the [single publish](#post-apicollectionidpublish).

| | |
|---|---|
| Who | `publish` and `readDrafts` on every document, judged as the single publish judges each one |
| Body | `{"documents": [{"collection", "id", "updatedAt", "onlyFields"}, ...]}`: 1 to 100 entries, each document once. `updatedAt` and `onlyFields` work as on the [single publish](#post-apicollectionidpublish); `skipUnchanged` isn't taken. Globals aren't either. |
| Headers | New in v0.8.0, `Tachyon-If-Not-Locked: true`, and optionally a `Tachyon-Lock-Token`. Only a lock's own token gets past it, so a document you have open in an admin tab refuses too. |
| Returns | `200`, `{"docs": [{"id", "updatedAt", "publishedAt"}, ...]}` in the order sent, for every caller. Nothing is populated. |
| Errors | `400` a body that doesn't read, no entries, more than 100, or one document named twice; then, per entry and in the single publish's order, its `400`, `403`, `404`, `409` and `422`. Each of those carries `"documents": [i, ...]`, the entries it's about, counted from 0, and an error's `path` starts with its entry: `documents.1.body`. A link refusal names every entry it refused. A `409 Another change to the same documents got in the way; try again.` names none: nothing was published, so try again. New in v0.8.0, with `Tachyon-If-Not-Locked: true`, a `423` if anyone else is editing any entry, below. |

With `Tachyon-If-Not-Locked: true`, new in v0.8.0, the batch is refused whole while someone else holds a live lock on any of its documents, and nothing is published. The `423` lists every one in `entries`, by its place in the request, and its top-level `lockedBy` is the first entry's:

```json
{
  "code": "locked",
  "detail": "Ann is editing this document.",
  "entries": [
    {
      "collection": "posts",
      "id": "01a1aeda-247d-7036-8c3e-6858c3682b86",
      "index": 1,
      "lockedBy": {
        "id": "01a1aed9-aed3-7414-9852-db19d65bbe99",
        "name": "Ann"
      }
    }
  ],
  "lockedBy": {
    "id": "01a1aed9-aed3-7414-9852-db19d65bbe99",
    "name": "Ann"
  },
  "requestId": "01a2c4e2-3b7d-7f41-a0c6-58e9d2b1c3a4",
  "status": 423,
  "title": "Locked",
  "type": "about:blank"
}
```

A held entry is checked before any entry's body, so a batch with both gets the `423`. An entry you may publish but not change has `"lockedBy": null`.

## Scheduling

A schedule is one pending publish and one pending unpublish at most. Jobs run as whoever scheduled them, as they are when the time comes; see [Who can schedule](/scheduling#who-can-schedule).

### `PUT /api/{collection}/{id}/schedule`

Sets either side of the schedule, or both. A publish ships the draft as it is now, so it's checked now, as a publish would be.

| | |
|---|---|
| Who | `publish` and `readDrafts` on the document |
| Body | `publishAt`, `unpublishAt` or both: an RFC 3339 time in the future and within 10 years, or `null` to cancel that side. A side left out stays as it was. |
| Returns | `200` and `{"publishAt", "unpublishAt"}`, each a time or `null`. A caller who can't read the draft, such as a `:publish` key, gets `{"id"}`. |
| Headers | New in v0.8.0, `Tachyon-If-Not-Locked: true` and `Tachyon-Lock-Token` |
| Errors | `400` not an object, or a key other than those two; `401`; `403`; `404`; `409 the schedule changed at the same time; try again`; `422` a time that has passed, is more than 10 years away or isn't RFC 3339, or a draft that wouldn't publish. New in v0.5.0, also an unpublish at or before the publish, with a side left out read from what's scheduled: `publishAt: must be before unpublishAt` when you sent only `publishAt`, otherwise `unpublishAt: must be after publishAt`. `423` someone else is editing it (`code` `locked`). |

```sh
curl -X PUT localhost:3000/api/posts/01a1aeda-247d-7036-8c3e-6858c3682b86/schedule \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"publishAt": "2026-12-07T09:00:00Z", "unpublishAt": "2026-12-31T23:59:00Z"}'
```

```json
{
  "publishAt": "2026-12-07T09:00:00Z",
  "unpublishAt": "2026-12-31T23:59:00Z"
}
```

### `GET /api/{collection}/{id}/schedule`

Shows what's pending.

| | |
|---|---|
| Who | `readDrafts` on the document |
| Returns | `200` and `{"publishAt", "unpublishAt"}`; `{"id"}` for a caller who can't read the draft |
| Errors | `400`; `401`; `403`; `404` |

### `DELETE /api/{collection}/{id}/schedule`

Cancels both sides.

| | |
|---|---|
| Who | `publish` and `readDrafts` on the document |
| Headers | New in v0.8.0, `Tachyon-If-Not-Locked: true` and `Tachyon-Lock-Token` |
| Returns | `204`, no body |
| Errors | `400`; `401`; `403`; `404`; `423` |

### `PUT /api/globals/{slug}/schedule`

Schedules a global, as for a document.

| | |
|---|---|
| Who | `publish` and `readDrafts` on the global |
| Body | As for a document |
| Headers | As for a document |
| Returns | `200` and `{"publishAt", "unpublishAt"}` |
| Errors | As for a document |

### `GET /api/globals/{slug}/schedule`

Shows a global's pending schedule.

| | |
|---|---|
| Who | `readDrafts` on the global |
| Returns | `200` and `{"publishAt", "unpublishAt"}` |
| Errors | `400`; `401`; `403`; `404` |

### `DELETE /api/globals/{slug}/schedule`

Cancels both sides of a global's schedule.

| | |
|---|---|
| Who | `publish` and `readDrafts` on the global |
| Headers | As for a document |
| Returns | `204`, no body |
| Errors | `400`; `401`; `403`; `404`; `423` |

## Previews

New in v0.4.0. The routes behind [Live preview](/live-preview). They take no query parameters. The two live preview routes are the only ones in the API that answer CORS: for the origin of [`[live_preview] site_url`](/reference/config#live_preview) alone, never with credentials. Without a `site_url`, each is ``409 Set [live_preview] site_url to preview.``, checked after the `403` and `404`.

### `POST /api/{collection}/{id}/preview`

Fills the document's `admin.preview.url` and `admin.livePreview.url` from its draft, as you may read it, and mints the tokens they need. The tokens are for the admin to hand to your site's window by `postMessage`; the admin's preview pane that does it comes later.

| | |
|---|---|
| Who | Session: a session cookie or session token, with `readDrafts` on the document (read, in a collection without drafts). An API key gets ``403 Previews are for signed-in users, not API keys.``; a preview token or share link gets a `404`. |
| Body | None; `{"rotate": true}` for only a fresh live preview token; or `{"previewToken": true}` for only a read token |
| Returns | `200`, `Cache-Control: no-store`, and `{"preview", "livePreview"}`. `preview` is a URL or `null`. `livePreview` is `null`, or `{"url", "breakpoints", "token", "expiresAt"}`, with `token` and `expiresAt` `null` when `url` is. `livePreview.token` lasts ten minutes. With `rotate`, `{"livePreview": {"token", "expiresAt"}}` or `{"livePreview": null}`. With `previewToken`, `{"preview", "previewToken"}`, where `previewToken` is `{"token", "expiresAt"}`, a read token for five minutes, or `null` when `preview` is; no live preview token is minted. |
| Errors | `400` a query parameter, a body with another key, or ``rotate and previewToken can't be asked together.``; ``401 Sign in first.``; ``401 This session has ended. Sign in again.`` signed out while minting; `403` as above, or ``You don't have permission to preview the drafts of `posts`.``; `404` no such collection or document, or one you can't read; `409` no `site_url` |

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/preview \
  -H "authorization: Bearer $TOKEN"
```

Each session keeps its newest 200 tokens; minting more deletes the oldest. See [How long tokens last](/live-preview#how-long-tokens-last).

### `POST /api/globals/{slug}/preview`

The same, for a global.

| | |
|---|---|
| Who | As for a document, with the global's read rule too |
| Body | As for a document |
| Returns | As for a document |
| Errors | As for a document; `404` no such global |

### `POST /api/{collection}/{id}/live-preview`

The document as it would read with the form's unsaved `data` over its draft. Nothing is saved.

| | |
|---|---|
| Who | The `livePreview.token` minted for this document, or a session with `readDrafts` on it. An API key gets ``403 Previews are for signed-in users, not API keys.``; any other preview token or a share link gets a `404`. |
| Body | `{"data": {…}, "depth": n}`. `data` is required and an object; `depth` is 0 to 5, `1` by default. No other key. |
| Returns | `200` and the document, read as `GET ?draft=true` reads it, populated to `depth` with the minter's rights. Join fields are filled for a session, never for a token. |
| Errors | `400` a query parameter, a body of the wrong shape, ``depth must be between 0 and 5``, or an answer over the [32 MiB budget](/relationships#how-big-an-answer-can-get); `401`; `403`; `404`; `409` no `site_url`; `413` a body over 10 MB |

Each top-level key in `data` replaces the stored one, and `null` clears it. A key is dropped, keeping what's stored, when it names no field, a field you can't change, or one of the server's own; when its value is the wrong type, or rich text or a link a save would refuse; or when it would take the links `data` adds past 1,000. [What `data` drops](/live-preview#what-data-drops) has the whole list.

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/live-preview \
  -H "authorization: Bearer tcp_…" \
  -H 'content-type: application/json' \
  -d '{"data": {"title": "Not saved yet"}, "depth": 0}'
```

A preflight from `site_url`'s origin gets `204` with `Access-Control-Allow-Methods: POST`, `Access-Control-Allow-Headers: authorization, content-type` and `Access-Control-Max-Age: 600`. Every answer to that origin, errors included, carries `Access-Control-Allow-Origin`, and every answer carries `Vary: Origin`. Never `Access-Control-Allow-Credentials`.

### `POST /api/globals/{slug}/live-preview`

The same, for a global. A global's join fields are never filled.

| | |
|---|---|
| Who | The `livePreview.token` minted for this global, or a session with `readDrafts` on it |
| Body | As for a document |
| Returns | `200` and the global |
| Errors | As for a document; `404` no such global |

## Share links

New in v0.4.0. A share link shows one draft to someone without an account, until it expires or is revoked. See [Share links](/live-preview#share-links) for what one reads and everything that ends it. These routes take no query parameters, except `limit` and `page` on the lists, and a preview token or share link calling them gets a `404`.

A key needs `collection:share`, `*:share` or `admin` for the collection, or gets ``403 This API key can't share `posts`; it needs the posts:share scope.``, before anything else is checked. Its owner still needs the right to publish.

### `POST /api/{collection}/{id}/share`

Mints a share link to the document's draft.

| | |
|---|---|
| Who | A session, or a key with the `share` scope, whose user may publish the document. A draft you can't read is a `404`; one you can read but can't publish is ``403 Only someone who can publish this document can share it.`` |
| Body | None, or `{"expiresIn", "note"}`, either left out or `null`. `expiresIn` is a whole number of seconds from 60 to 604800, `900` by default. `note` is up to 200 characters, with no control, bidi or line-separator characters. |
| Returns | `201`, `Cache-Control: no-store`, and `{"id", "url", "token", "expiresAt", "note"}`. `url` is `admin.preview.shareUrl` filled in, or `null` without a `shareUrl` holding `{token}`. `token` starts `tcl_`. A key's link ends with the key, so `expiresAt` is never past the key's own. |
| Errors | `400` a query parameter, a body that isn't a JSON object, ``expiresIn can be 60 to 604800 seconds (7 days).``, ``note can be at most 200 characters, with no control or bidi characters.``, another key, or `` `posts` has no drafts, so there's nothing to share before publishing. ``; ``401 Sign in first.``; ``401 Sign in again.`` when your role, session or key changed while minting; `403` as above; `404` no such collection or document, one you can't read, `users` or folders; ``409 You have 200 live share links; revoke some first.``; `409` no `site_url`, checked last |

```sh
curl -X POST localhost:3000/api/posts/0196f0b2-…/share \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"expiresIn": 604800, "note": "for the freelancer"}'
```

The link reads its document with `GET`, `authorization: Bearer tcl_…` and exactly one `Tachyon-Share: 1`, taking `draft` and `depth`, with `depth` held to 1. See [Put the token in the fragment](/live-preview#put-the-token-in-the-fragment).

### `GET /api/{collection}/{id}/share`

Lists the document's live share links you can reach, newest first. Never their tokens.

| | |
|---|---|
| Who | As for revoking all, below |
| Query | `limit`, 1 to 200, `100` by default; `page`, from 1 |
| Returns | `200` and `{"docs", "totalDocs", "limit", "page"}`. Each link has `id`, `prefix`, `createdBy` (`{"id", "email"}`, the email where you may see it), `createdAt`, `expiresAt`, `note` and `viaKey`, whether a key minted it. |
| Errors | `400` another parameter, ``limit must be between 1 and 200``, ``page must be at least 1``; `401`; `403` a key without the scope; `404` no such collection or document, one you can't read, `users` or folders |

```sh
curl localhost:3030/api/posts/01a240fa-6e57-75f7-b3c9-2cb711349583/share \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "createdAt": "2026-12-04T12:14:43.833586Z",
      "createdBy": {
        "email": "you@example.com",
        "id": "01a240fa-3e1d-7343-9748-5b135f5d5ed9"
      },
      "expiresAt": "2026-12-04T12:29:43.833586Z",
      "id": "01a240fa-6e79-7489-913b-0ee747aac809",
      "note": "for legal",
      "prefix": "howkt3g0",
      "viaKey": false
    },
    {
      "createdAt": "2026-12-04T12:14:43.824001Z",
      "createdBy": {
        "email": "you@example.com",
        "id": "01a240fa-3e1d-7343-9748-5b135f5d5ed9"
      },
      "expiresAt": "2026-12-11T12:14:43.824001Z",
      "id": "01a240fa-6e70-7443-a4ff-9c5e13819dea",
      "note": "for the freelancer",
      "prefix": "8t7xd34x",
      "viaKey": false
    }
  ],
  "limit": 100,
  "page": 1,
  "totalDocs": 2
}
```

### `DELETE /api/{collection}/{id}/share`

Revokes every share link on the document you can reach.

| | |
|---|---|
| Who | A session, or a key with the `share` scope, that can read the document. You reach your own links; with the right to publish the document, everyone's. A key reaches only its owner's. Where drafts are off, a session reaches its own, and an Admin everyone's. |
| Returns | `200` and `{"revoked": n}`, the number revoked. Preview tokens are left alone. |
| Errors | `400` a query parameter; `401`; `403` a key without the scope; `404` no such collection or document, one you can't read, `users` or folders |

### `DELETE /api/{collection}/{id}/share/{shareId}`

Revokes one share link, by the `id` its mint answered with.

| | |
|---|---|
| Who | As for revoking all |
| Returns | `204` |
| Errors | As for revoking all; `404` a link that isn't on this document, or isn't yours to revoke |

```sh
curl -X DELETE localhost:3000/api/posts/0196f0b2-…/share/0196f0c4-… \
  -H "authorization: Bearer $TOKEN"
```

### `POST /api/globals/{slug}/share`

The same, for a global's draft.

| | |
|---|---|
| Who | As for a document. A global whose draft you can't read, or can't publish, is a `403`, since a global's existence is no secret. |
| Body | As for a document |
| Returns | As for a document |
| Errors | As for a document; `404` no such global |

### `GET /api/globals/{slug}/share`

Lists a global's live share links you can reach.

| | |
|---|---|
| Who | As for a document |
| Query | As for a document |
| Returns | As for a document |
| Errors | As for a document; `403` a global you can't read; `404` no such global |

### `DELETE /api/globals/{slug}/share`

Revokes every share link on a global you can reach.

| | |
|---|---|
| Who | As for a document |
| Returns | `200` and `{"revoked": n}` |
| Errors | As for a document; `403` a global you can't read; `404` no such global |

### `DELETE /api/globals/{slug}/share/{shareId}`

Revokes one share link on a global.

| | |
|---|---|
| Who | As for a document |
| Returns | `204` |
| Errors | As for a document; `403` a global you can't read; `404` no such global, or a link that isn't on it or isn't yours to revoke |

### `GET /api/auth/shares`

Lists your own live share links, across every document and global, newest first.

| | |
|---|---|
| Who | A session, or a key with a `share` scope. A key sees only its owner's links in the collections its scopes name. |
| Query | `limit`, 1 to 200, `100` by default; `page`, from 1 |
| Returns | `200` and `{"docs", "totalDocs", "limit", "page"}`, each link as for a document's list, plus its `collection` and `document` |
| Errors | `400`; ``401 Sign in first.``; ``403 This API key can't share; it needs a share scope, like posts:share.`` |

```sh
curl 'localhost:3030/api/auth/shares?limit=1' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "collection": "posts",
      "createdAt": "2026-12-04T12:14:43.833586Z",
      "createdBy": {
        "email": "you@example.com",
        "id": "01a240fa-3e1d-7343-9748-5b135f5d5ed9"
      },
      "document": "01a240fa-6e57-75f7-b3c9-2cb711349583",
      "expiresAt": "2026-12-04T12:29:43.833586Z",
      "id": "01a240fa-6e79-7489-913b-0ee747aac809",
      "note": "for legal",
      "prefix": "howkt3g0",
      "viaKey": false
    }
  ],
  "limit": 1,
  "page": 1,
  "totalDocs": 2
}
```

### `DELETE /api/auth/shares`

Revokes every one of your own live share links.

| | |
|---|---|
| Who | As for listing them |
| Returns | `200` and `{"revoked": n}` |
| Errors | `400` a query parameter; `401`; `403` as for listing them |

### `DELETE /api/auth/shares/{shareId}`

Revokes one of your own share links.

| | |
|---|---|
| Who | As for listing them |
| Returns | `204` |
| Errors | `400` a query parameter; `401`; `403` as for listing them; `404` a link that isn't yours, or is already gone |

## Versions

A collection or global with `versions` on records a version on every publish and every draft save that isn't an autosave, or on every update without drafts. See [What gets recorded](/versions#what-gets-recorded).

| Version key | Type | Description |
|---|---|---|
| `id` | string | The version's ID. |
| `kind` | string | `draft` or `published`: the copy it was taken from. |
| `createdAt` | string | When it was recorded. |
| `createdBy` | string or `null` | The user who saved it. |
| `createdByName` | string or `null` | New in v0.8.0. That user's `name`: `null` when they have none, when `createdBy` is `null`, or when a field rule on `users.name` keeps it from you. A deleted user keeps theirs. Never an email. |
| `createdByGone` | boolean | New in v0.8.0. `true` when that user's account has been deleted. |
| `data` | object | Its fields, as stored: links are IDs. Only in a single version, without fields you can't read. |

### `GET /api/{collection}/{id}/versions`

Lists a document's versions, newest first, without their data.

| | |
|---|---|
| Who | `readVersions` on the copy you may read. Versions that were drafts need `readDrafts` too, or they're left out. |
| Query | `limit`, from 1, 10 by default and at most 100; `page`, from 1; `count`, `true` or `false`, new in v0.8.0 |
| Returns | `200` and `{"docs", "limit", "page", "hasNextPage"}`, and with `count=true`, `totalDocs`: how many versions you can see in all |
| Errors | `400` the collection keeps no versions, or a bad `limit`, `page` or `count`; `401`; `403` a key's scopes; `404` |

```sh
curl 'localhost:3000/api/posts/01a1aeda-247d-7036-8c3e-6858c3682b86/versions?limit=1' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "createdAt": "2026-11-06T03:15:22.925459Z",
      "createdBy": "01a1aed9-afe9-7309-8877-0d2644b9e98b",
      "createdByGone": false,
      "createdByName": "Ed",
      "id": "01a1aeda-94b3-7352-bdb6-eedbd87d5e05",
      "kind": "published"
    }
  ],
  "hasNextPage": true,
  "limit": 1,
  "page": 1
}
```

### `GET /api/{collection}/{id}/versions/{vid}`

Reads one version, with its `data`.

| | |
|---|---|
| Who | As for listing. A version that was a draft needs `readDrafts`. |
| Returns | `200` and the version |
| Errors | `400`; `401`; `403`; `404` no such version, or one you can't read |

### `POST /api/{collection}/{id}/versions/{vid}/restore`

Writes a version back into the draft, or into what's live without drafts. It never publishes. The version replaces the copy whole, except fields you may not change, which keep their current value. The restore is recorded as a new version.

| | |
|---|---|
| Who | `update` on the document, and `readDrafts` with drafts, as for a [`PATCH`](/reference/http-api/documents#patch-apicollectionid); and the right to read the version |
| Returns | `200` and the copy written, links filled in to depth 1 |
| Headers | New in v0.8.0, `Tachyon-If-Not-Locked: true` and `Tachyon-Lock-Token` |
| Errors | `400`; `401`; `403`, also, on an [upload collection](/uploads#change-a-document), a version whose file would change a file field you may not change; `404`; `409` the file was renamed while the restore ran, ``its file was renamed while the version was being restored; try again``; `422` the version doesn't validate against today's schema, or a link no longer reaches a document you can read; `423` someone else is editing it (`code` `locked`), and no version is recorded |

### `GET /api/{collection}/{id}/diff`

Compares two sides of a document, field by field.

| | |
|---|---|
| Who | For each side: `readVersions` for a version ID, `readDrafts` for `draft`, `read` for `published` |
| Query | `from` and `to`, both required: a version ID, `draft` or `published` |
| Returns | `200` and `{"from", "to", "changes"}` |
| Errors | ``400 `to` is required: a version ID, `draft` or `published` ``; `400` `draft` where there are no drafts; `401`; `403`; `404` |

Each change:

| Key | Type | Description |
|---|---|---|
| `path` | string | The field, dotted as in errors: `seo.title`, `layout.1.heading`. |
| `op` | string | `added`, `removed` or `changed`. |
| `before`, `after` | any | The values on each side, `null` where there's none. |
| `rowId` | string or `null` | The `id` of the list or block row the change is in, or is. |

Rows are matched by `id`; a row that only moved is one change to the list, with row IDs as `before` and `after`. See [Compare two versions](/versions#compare-two-versions) for an example.

### `GET /api/globals/{slug}/versions`

Lists a global's versions. As for a document, with a `403` where you may not.

| | |
|---|---|
| Who | `readVersions` on the global |
| Query | `limit`, `page`, `count` |
| Returns | `200` and a page of versions |
| Errors | `400`; `401`; `403`; `404` |

### `GET /api/globals/{slug}/versions/{vid}`

Reads one version of a global.

| | |
|---|---|
| Who | As for listing |
| Returns | `200` and the version |
| Errors | `400`; `401`; `403`; `404` |

### `POST /api/globals/{slug}/versions/{vid}/restore`

Writes a version back into a global's draft, or into what's live without drafts.

| | |
|---|---|
| Who | `update` on the global, and the right to read the version |
| Headers | As for a document |
| Returns | `200` and the global |
| Errors | `400`; `401`; `403`; `404`; `422`; `423` |

### `GET /api/globals/{slug}/diff`

Compares two sides of a global.

| | |
|---|---|
| Who | As for a document's diff |
| Query | `from`, `to` |
| Returns | `200` and `{"from", "to", "changes"}` |
| Errors | `400`; `401`; `403`; `404` |

## Trash

`DELETE /api/{collection}/{id}` moves a document to the trash. These endpoints reach it. Globals have no trash, and `users` has none yet: both are a `404`.

### `GET /api/{collection}/trash`

Lists the trash, most recently deleted first, each document with `deletedAt`. With drafts, each shows its draft. Links stay IDs.

| | |
|---|---|
| Who | `delete`, and `readDrafts` with drafts; you see what those reach |
| Query | `limit`, `page`, `count`, `where`, `sort` and `select`, as for [a list](/reference/http-api/documents#get-apicollection). `sort=deletedAt` sorts by when it was deleted, oldest first; `-deletedAt` is the default. |
| Returns | `200` and a page |
| Errors | `400`; `401`; `403`; `404` no such collection |

### `GET /api/{collection}/trash/{id}`

New in v0.8.0. Reads one trashed document, exactly as the list shows it, `deletedAt` included.

| | |
|---|---|
| Who | As for listing the trash |
| Query | `select`. Anything else, `depth` included, is a `400`. |
| Returns | `200` and the document |
| Errors | `400`; `401`; `403`; `404` not in the trash, or one you can't reach |

### `POST /api/{collection}/trash/{id}/restore`

Takes a document out of the trash, both copies as they were. It doesn't check `Tachyon-If-Not-Locked`, since a trashed document has no lock.

| | |
|---|---|
| Who | As for listing the trash |
| Returns | `200` and the document |
| Errors | `401`; `403`; `404` not in the trash, or one you can't reach; `422` it doesn't validate against today's schema, a unique value is taken, or a link no longer reaches a document that's there and that you can read. With drafts, each message starts `the draft: ` or `the published copy: `. A refusal made only of links carries `code` `missing-link`, with drafts too from v0.8.0. |

### `DELETE /api/{collection}/trash/{id}`

Deletes one document for good, with its history.

| | |
|---|---|
| Who | As for listing the trash |
| Returns | `204` |
| Errors | `401`; `403`; `404` |

### `DELETE /api/{collection}/trash`

Deletes everything in the trash that you may delete, for good.

| | |
|---|---|
| Who | As for listing the trash |
| Returns | `200` and `{"deleted": n}` |
| Errors | `401`; `403`; `404` |

```sh
curl -X DELETE localhost:3000/api/posts/trash -H "authorization: Bearer $TOKEN"
```

```json
{
  "deleted": 2
}
```
