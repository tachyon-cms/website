---
title: Documents API
description: "The access, global and document endpoints in TachyonCMS: list, create, read, update and delete documents, choose their IDs, find references and edit globals."
sidebar:
  label: Documents
---

Part of the [HTTP API](/reference/http-api) reference. [Requests and responses](/reference/http-api#requests-and-responses) covers what every endpoint shares, and [Who can call what](/reference/http-api#who-can-call-what) explains the **Who** rows.

## Access

### `GET /api/access`

Says what the caller may do with each collection, global and field, and whether they may change schemas and manage users. Use it to decide what a front end shows.

| | |
|---|---|
| Who | Anyone. Signed out is an answer too. |
| Returns | `200` and `{"collections", "globals", "schemas", "users"}` |

Each answer is `true`, `false` or `"conditional"`: allowed for some documents and not others, depending on a rule or on who created them. A collection, global or field with nothing allowed is left out. For `users`, `read` is about profiles where documents link to them, and `create`, `update` and `delete` are about the [`/api/users`](/reference/http-api/users-and-roles#get-apiusers) routes. See [What am I allowed to do?](/access-rules#what-am-i-allowed-to-do).

As an Author, with the Author's token in `$AUTHOR_TOKEN`, trimmed to `posts` and the global:

```sh
curl localhost:3000/api/access -H "authorization: Bearer $AUTHOR_TOKEN"
```

```json
{
  "collections": {
    "posts": {
      "create": true,
      "delete": "conditional",
      "fields": {
        "title": {
          "create": true,
          "read": true,
          "update": true
        }
      },
      "read": true,
      "update": "conditional"
    }
  },
  "globals": {
    "site": {
      "fields": {
        "tagline": {
          "read": true,
          "update": false
        }
      },
      "read": true,
      "update": false
    }
  },
  "schemas": false,
  "users": false
}
```

The `fields` objects are trimmed to one field each.

A collection or global with [drafts](/drafts) also answers `readDrafts` and `publish`, and one with versions `readVersions`, each `true`, `false` or `"conditional"`. They're judged as their routes judge them before looking at a document. A `:publish` key answers `publish` by its owner's rights to read, as publishing does. See [Drafts and history answers](/access-rules#drafts-and-history-answers).

A caller who may create in some collection also gets `allowIDOnCreate`: whether a [create](#post-apicollection) keeps an `id` you send, as [`allow_id_on_create`](/reference/config#top-level-keys) says. Everyone else, signed out included, gets no such key, and no key means off. As an Admin on a server that keeps them, trimmed to it:

```json
{
  "allowIDOnCreate": true,
  "schemas": true,
  "users": true
}
```

### `GET /api/{collection}/{id}/access`

New in v0.5.0. Says what the caller may do with one document: the collection's entry in [`GET /api/access`](#get-apiaccess), `fields` included, with every `"conditional"` settled as `true` or `false` for this document. Each right is judged as its request would be: an update or delete by the document's owner and filter rules, a publish by the publish rules. `GET /api/users/{id}/access` answers for an account the same way.

| | |
|---|---|
| Who | Anyone who can read the document, in its draft or its published copy. |
| Returns | `200` and the same keys as the collection's entry in `/api/access` |
| Errors | `401`; `404` no such collection or document, or one the caller can't read |

Ben, an Author, asking about a note Ann wrote, trimmed with `jq` to leave out `fields`:

```sh
curl -s localhost:3000/api/notes/$NOTE/access -H "authorization: Bearer $BEN_TOKEN" | jq 'del(.fields)'
```

```json
{
  "create": true,
  "delete": false,
  "publish": false,
  "read": true,
  "readDrafts": false,
  "readVersions": false,
  "update": false
}
```

See [One document's answer](/access-rules#one-documents-answer).

### `GET /api/{collection}/access`

New in v0.6.0. [`GET /api/{collection}/{id}/access`](#get-apicollectionidaccess) for many documents in one request. Each answer is exactly what the one-document route gives for that id. Accounts have their own route, [`GET /api/users/access`](/reference/http-api/users-and-roles#get-apiusersaccess).

| | |
|---|---|
| Who | Anyone `/api/access` lists the collection for, signed out included where the collection is public. |
| Query | `ids`: document ids, comma-separated. Malformed ids are dropped and repeats are answered once, then at most 100 may remain. An empty `ids=` answers `{}`. |
| Returns | `200` and an object keyed by id, each value the same keys as the collection's entry in `/api/access` |
| Errors | `400` no `ids` parameter, or more than 100 different ids; `401`; `404` no such collection, or one `/api/access` leaves out for the caller; `405` any method but `GET` |

An id you can't read in either copy is left out of the answer, and so is one that doesn't exist or isn't an id. A document hidden from you looks the same as a missing one. Ben, an Author, asking about his own note and the one Ann wrote, with `fields` left out:

```sh
curl -s "localhost:3000/api/notes/access?ids=$MINE,$NOTE" -H "authorization: Bearer $BEN_TOKEN" \
  | jq 'map_values(del(.fields))'
```

```json
{
  "01a1aeda-6a10-7c2e-9d4b-1f0e3c5a7b21": {
    "create": true,
    "delete": true,
    "publish": false,
    "read": true,
    "readDrafts": true,
    "readVersions": true,
    "update": true
  },
  "01a1aeda-7b42-7d18-8e6f-2a9c4d1b0e35": {
    "create": true,
    "delete": false,
    "publish": false,
    "read": true,
    "readDrafts": false,
    "readVersions": false,
    "update": false
  }
}
```

More than 100 different ids:

```json
{
  "detail": "ids: at most 100 different ones at once",
  "requestId": "01a1aeda-8c55-7f03-a1d2-3b7e5f9c0d46",
  "status": 400,
  "title": "Bad request",
  "type": "about:blank"
}
```

Without the `ids` parameter, the `detail` is ``ids: list the document ids, comma-separated``.

The [admin](/admin/roles-in-the-admin#how-the-admin-knows) asks this for each page of a list where a right is `"conditional"`, so it sends one request for the page rather than one per row.

### `GET /api/globals/{slug}/access`

New in v0.5.0. The same for a global: its entry in `/api/access`, with every `"conditional"` settled against what's stored. A global nobody has saved yet answers too.

| | |
|---|---|
| Who | Anyone `/api/access` lists the global for. |
| Returns | `200` and the same keys as the global's entry in `/api/access` |
| Errors | `401`; `404` no such global, or one `/api/access` leaves out for the caller |

## Globals

### `GET /api/globals/{slug}`

Reads a global. Until it's first saved, it shows only its fields' defaults, with no `id` or timestamps.

| | |
|---|---|
| Who | Content: anyone, unless a read rule says otherwise. A key needs `slug:read`, `slug:write`, `*:read`, `*:write` or `admin`. |
| Query | `depth`, `select`, `populate` and `format`, as for [`GET /api/{collection}/{id}`](#get-apicollectionid), and `draft` |
| Returns | `200` and the global. With drafts on, what's published, or `{}` before the first publish. |
| Errors | `400`; `401`, `403` a read rule or key scope refuses; `404` no such global |

```sh
curl localhost:3000/api/globals/site
```

```json
{
  "createdAt": "2026-10-28T22:10:58.016665Z",
  "id": "01a18491-0157-76da-8f9a-ddbf1b56668a",
  "status": "published",
  "tagline": "Notes from the build",
  "title": "My site",
  "updatedAt": "2026-10-28T22:10:58.016665Z"
}
```

With `format`, rich text comes back as a string. Here `site` also has a `footer` rich text field (new in v0.2.0):

```sh
curl 'localhost:3000/api/globals/site?format=html'
```

```json
{
  "createdAt": "2026-11-05T08:03:18.571817Z",
  "footer": "<p>Made with <em>care</em>.</p>",
  "id": "01a1aabb-d346-7758-8c0a-9067df82acb5",
  "status": "published",
  "tagline": "Notes from the build",
  "title": "My site",
  "updatedAt": "2026-11-05T08:03:18.571817Z"
}
```

### `PATCH /api/globals/{slug}`

Changes a global, saving it the first time. Fields merge as for a [document `PATCH`](#patch-apicollectionid). With drafts on, it changes the draft, and the global goes live with [`POST /api/globals/{slug}/publish`](/reference/http-api/drafts-and-history#post-apiglobalsslugpublish). If the global's read or update rule is a filter, a global that has never been saved can't be saved this way, since there's no document for the rule to match.

| | |
|---|---|
| Who | Content: a role whose `content` is `all` (Editor and Admin), or the global's update rule. A key needs `slug:write`, `*:write` or `admin`. |
| Body | The fields to change. A `richText` field may be sent as [Markdown](/markdown-input), `{"format": "markdown", "value": "…"}`. |
| Query | `autosave=true`, as for a [document `PATCH`](#patch-apicollectionid). `skipUnchanged=true` too, as there. |
| Headers | `Tachyon-If-Updated-At`, new in v0.5.0: the `updatedAt` you last read, as RFC 3339. If what you're saving changed since, to the millisecond, nothing is written. See [Save only what you read](/drafts#save-only-what-you-read). |
| Returns | `200` and the global |
| Errors | `400` a `Tachyon-If-Updated-At` that isn't RFC 3339; `401`; `403` the role, a rule, a field rule or a key scope refuses; `404`; `409 This document changed since you read it.` (`code` `stale`); `422` |

```sh
curl -X PATCH localhost:3000/api/globals/site \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"tagline": "Notes from the build"}'
```

The response is the global, as for `GET`.

## Documents

`{collection}` is a collection's slug. `users` isn't served here: use [`/api/users`](/reference/http-api/users-and-roles#get-apiusers). A `{id}` that isn't a document ID is a `404`.

### `GET /api/{collection}`

Lists the documents you may read, a page at a time.

| | |
|---|---|
| Who | Content: anyone, unless a read rule says otherwise. A key needs `collection:read`, `collection:write`, `*:read`, `*:write`, `collection:read:drafts`, `*:read:drafts` or `admin`. |
| Returns | `200` and a page |
| Errors | `400` a bad parameter, including a field you can't read; `401`, `403` a read rule or key scope refuses; `404` no such collection |

| Parameter | Type | Default | Description |
|---|---|---|---|
| `where` | filter | none | Conditions to match. See [Filters and sorting](/reference/filters). |
| `sort` | string | newest first | One field; `-` in front for descending. |
| `limit` | integer | `10` | Documents per page, at least 1. Above 100 counts as 100. |
| `page` | integer | `1` | The page, from 1. Not with `after`. |
| `after` | cursor | none | A `nextCursor` from the previous page, with the same `sort`. |
| `count` | `true` or `false` | `false` | Add `totalDocs`. |
| `select` | object | every field | `select[field]=true` for each field to return. `id` always comes back. |
| `depth` | integer, 0 to 5 | `1` | How many levels of links to fill in. See [Relationships](/relationships#populate-with-depth). An answer that would copy in more than [32 MiB](/relationships#how-big-an-answer-can-get) is a `400`. |
| `populate` | object | none | `populate[collection][field]=true`: the fields of populated documents from that collection. |
| `joins` | `false` or object | on | `joins=false`, or `joins[field][option]=value` with `limit`, `page`, `sort`, `where` or `count`. See [Join options per request](/joins-and-virtual-fields#join-options-per-request). |
| `format` | `json`, `html`, `markdown` or `text` | `json` | New in v0.2.0. How every [rich text](/rich-text#read-it-as-html-markdown-or-text) field comes back, populated and joined documents included. Anything but `json` gives a string. |
| `draft` | `true` or `false` | `false` | New in v0.3.0. Read drafts instead of what's published, in a collection with drafts. Links read as drafts where you may read those. From v0.6.0, a document whose draft you can't read comes back as its published copy, if you may read that, marked `"_draftHidden": true`. `400` without drafts; `401` or `403` without `readDrafts`. See [Read drafts](/drafts#read-drafts-with-drafttrue). |

Any other parameter is a `400`.

| Response key | Type | Present | Description |
|---|---|---|---|
| `docs` | array | always | The documents. |
| `limit` | number | always | The page size used. |
| `page` | number | without `after` | The page number. |
| `hasNextPage` | boolean | always | Whether more documents follow. |
| `nextCursor` | string | when more follow | Pass it as `after` for the next page. |
| `totalDocs` | number | with `count=true` | How many documents match. |

```sh
curl -g 'localhost:3000/api/posts?select[title]=true&select[slug]=true&limit=1&count=true'
```

```json
{
  "docs": [
    {
      "id": "01a18491-016f-726b-a131-7ffee91892c7",
      "slug": "why-postgres",
      "title": "Why Postgres"
    }
  ],
  "hasNextPage": true,
  "limit": 1,
  "nextCursor": "5b6e756c6c2c2230316131383439312d303136662d373236622d613133312d376666656539313839326337222c22225d",
  "page": 1,
  "totalDocs": 2
}
```

### `POST /api/{collection}`

Creates a document.

| | |
|---|---|
| Who | Content: a signed-in role whose `content` is `all` or `own`, subject to the create rule. A key needs `collection:write`, `*:write` or `admin`. |
| Body | The document's fields. Fields left out take their `default`. A `richText` field may be sent as [Markdown](/markdown-input), `{"format": "markdown", "value": "…"}`. Also an `id`: see [Choosing the ID](#choosing-the-id). |
| Query | None. Any query parameter is a `400`; v0.2.0 ignored them. |
| Returns | `201` and the document, with links filled in to depth 1, or as a `depth=0` read shows it when that would be over the [32 MiB budget](/relationships#how-big-an-answer-can-get). If a read rule hides it from you, only `{"id"}`. With drafts on, it's the draft, `required` waits until publishing, and without `readDrafts` you get only `{"id"}`. |
| Errors | `401`; `403` the role, a rule, a field rule or a key scope refuses; `404` no such collection; `409` an `id` that's taken; `422` a value that doesn't validate, an unknown field, a link to a document that doesn't exist, or a `unique` value that's taken |

```sh
curl -X POST localhost:3000/api/posts \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Shipping v0.1.0", "category": "01a18491-0169-744b-b4c2-75708f5b1426", "tags": ["release"]}'
```

```json
{
  "category": {
    "createdAt": "2026-10-28T22:10:58.025187Z",
    "id": "01a18491-0169-744b-b4c2-75708f5b1426",
    "name": "Releases",
    "status": "published",
    "updatedAt": "2026-10-28T22:10:58.025187Z"
  },
  "createdAt": "2026-10-28T22:10:58.028741Z",
  "id": "01a18491-016c-7521-861e-dff9974d0737",
  "slug": "shipping-v0-1-0",
  "status": "published",
  "tags": [
    "release"
  ],
  "title": "Shipping v0.1.0",
  "updatedAt": "2026-10-28T22:10:58.028741Z"
}
```

#### Choosing the ID

New in v0.4.0. A create may send an `id`, to keep a document's ID when you move it from one server to another. Whether it's kept is the server's choice: [`allow_id_on_create`](/reference/config#top-level-keys), off by default. Off, a sent `id` is ignored, well-formed or not, and the server picks one; v0.3.0 answered it with a `422`. On, a UUID `id` is kept. Multipart creates take it in `_data`.

```sh
curl -X POST localhost:3021/api/posts \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"id": "4f1e2d3c-5b6a-4978-8a1b-2c3d4e5f6a7b", "title": "Rock pools"}'
```

```json
{
  "createdAt": "2026-12-04T08:53:41.190105Z",
  "id": "4f1e2d3c-5b6a-4978-8a1b-2c3d4e5f6a7b",
  "slug": "rock-pools",
  "status": "draft",
  "title": "Rock pools",
  "updatedAt": "2026-12-04T08:53:41.190105Z"
}
```

Send it again and the ID is taken:

```json
{
  "detail": "that id is taken; leave `id` out to get a new one",
  "requestId": "01a24042-5ee8-708d-8467-25ca873819f8",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

That one `409` covers every ID you can't have: one in use in any collection, one in the trash, one whose document was deleted, a collection's own ID, and the nil and max UUIDs. An ID a deleted document had stays taken, so nothing that still points at it can end up pointing at a stranger. The one gap is an ID held only inside JSON, such as a link in an old version, from a document deleted before the upgrade. Something that isn't a UUID is a `422`, `expected a UUID` at `id`.

Your own IDs don't grow with time the way the server's do, and lists sort by `id DESC` by default, so these documents land in a list by their ID, not by when they were made. Sort by `createdAt` when order matters. [`POST /api/users`](/reference/http-api/users-and-roles#post-apiusers) takes an `id` the same way; first-run setup never does.

### `GET /api/{collection}/{id}`

Reads one document.

| | |
|---|---|
| Who | Content, as for [`GET /api/{collection}`](#get-apicollection) |
| Query | `depth`, `select`, `populate`, `joins` and `format`, as for a list, and `draft`. Any other parameter is a `400`. |
| Returns | `200` and the document |
| Errors | `400`; `401`, `403` a read rule or key scope refuses; `404` no such document, or one a read rule hides |

A [preview token](/live-preview#let-your-site-read-the-draft) can read the one document it was minted for here, with `draft` and `depth` and no other parameter. So can a [share link](/live-preview#share-links), sent with exactly one `Tachyon-Share: 1` header; its `depth` stops at 1, and what the draft links to comes back as published. Anything else either sends is a `404`.

```sh
curl 'localhost:3000/api/posts/01a18491-016c-7521-861e-dff9974d0737?depth=0'
```

```json
{
  "category": "01a18491-0169-744b-b4c2-75708f5b1426",
  "createdAt": "2026-10-28T22:10:58.028741Z",
  "id": "01a18491-016c-7521-861e-dff9974d0737",
  "slug": "shipping-v0-1-0",
  "status": "published",
  "tags": [
    "release"
  ],
  "title": "Shipping v0.1.0",
  "updatedAt": "2026-10-28T22:10:58.028741Z"
}
```

### `PATCH /api/{collection}/{id}`

Changes a document. What you send is merged into what's stored: a field inside a group changes on its own, a list is replaced whole, and `null` clears a field. See [Updating](/fields#updating-send-only-what-changed).

| | |
|---|---|
| Who | Content: a role whose `content` is `all`, or `own` for documents you created, subject to the update rule. A key needs `collection:write`, `*:write` or `admin`. |
| Body | The fields to change. A `richText` field may be sent as [Markdown](/markdown-input), `{"format": "markdown", "value": "…"}`. |
| Query | `autosave=true`, in a collection that [autosaves](/versions#autosave): save the draft without recording a version. `wait=true`, in an upload collection: wait for the [image sizes](/uploads#wait-for-the-sizes). `skipUnchanged=true`: see [Writing only what changed](#writing-only-what-changed). Any other parameter is a `400`; v0.2.0 ignored them. |
| Headers | `Tachyon-If-Updated-At`, new in v0.5.0: the `updatedAt` you last read, as RFC 3339. If what you're saving changed since, to the millisecond, nothing is written. See [Save only what you read](/drafts#save-only-what-you-read). |
| Returns | `200` and the document, with links filled in to depth 1, or at depth 0 when that would be over the [32 MiB budget](/relationships#how-big-an-answer-can-get). If a read rule now hides it from you, only `{"id"}`. With drafts on, it's the draft. |
| Errors | `400` a query parameter, or a `Tachyon-If-Updated-At` that isn't RFC 3339; `401`; `403 You can only change documents you created.`, `403 An access rule doesn't let you change this document.`, or a field rule or key scope refuses; `404`; `409` the collection's fields changed during the request, a write that collided with another (`Another change to the same documents got in the way; try again.`), or `This document changed since you read it.` (`code` `stale`); `422` |

In a collection with drafts, a `PATCH` also needs `readDrafts`. Where you can read what's published but not the draft, it's a `403`; where you can read neither, a `404`. See [Changing a document needs its draft](/drafts#changing-a-document-needs-its-draft).

```sh
curl -X PATCH localhost:3000/api/posts/01a18491-016c-7521-861e-dff9974d0737 \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"tags": ["release", "rust"]}'
```

The response is the whole document, as for `POST`, with `tags` now `["release", "rust"]` and a new `updatedAt`.

#### Writing only what changed

New in v0.4.0. A `PATCH` records a version and moves `updatedAt` every time, even when it changes nothing. With `?skipUnchanged=true`, the server compares what you sent with what's stored, after validation and under the document's lock, and when nothing differs it writes nothing: no version, no new `updatedAt`. You get `200` and the stored document, as for any update. A sync job that sends every document on every run can use it to leave the history alone.

```sh
curl -X PATCH 'localhost:3020/api/posts/01a24041-bd88-76fe-94ff-8fc1209f3017?skipUnchanged=true' \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Tide tables"}'
```

```json
{
  "createdAt": "2026-12-04T08:52:59.912415Z",
  "id": "01a24041-bd88-76fe-94ff-8fc1209f3017",
  "slug": "tide-tables",
  "status": "draft",
  "title": "Tide tables",
  "updatedAt": "2026-12-04T08:52:59.912415Z"
}
```

`updatedAt` is still the create's, and the post has one version. The same request without the parameter answers `"updatedAt": "2026-12-04T08:52:59.990098Z"` and leaves two.

With drafts on, it's the draft you're compared with. Rows and blocks sent without their `id` take the stored one at the same position, so a hand-written list that matches what's stored counts as unchanged. A `PATCH` carrying a file or `uploadEdits`, or moving the focal point, is always written. So is one that writes a field you can't read, so the answer can't tell you whether it matched. Access is checked first, so a caller who may not update gets their `403` whether or not anything would change. `skipUnchanged=yes` is a `400`: `` `skipUnchanged` must be true or false ``. Without the parameter, nothing about an update changes, and the admin never sends it.

### `DELETE /api/{collection}/{id}`

Deletes a document. A document other documents link to can't be deleted until those links are removed. The document goes to [the trash](/trash), where it can be restored or deleted for good, and anything scheduled for it is cancelled.

| | |
|---|---|
| Who | Content, as for `PATCH`, subject to the delete rule |
| Query | None. Any query parameter is a `400`; v0.2.0 ignored them. |
| Returns | `204` |
| Errors | `401`; `403`; `404`; `409` other documents link here (`code` `linked`, new in v0.7.0) |

```sh
curl -X DELETE localhost:3000/api/posts/01a18491-016f-726b-a131-7ffee91892c7 \
  -H "authorization: Bearer $TOKEN"
```

A document something links to:

```json
{
  "code": "linked",
  "detail": "1 other document links to this one; remove that link first",
  "requestId": "01a18491-0194-77f6-a302-15a0e69572e9",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

### `GET /api/{collection}/{id}/references`

Lists the documents that link to this one, among those you can read, through fields you can read. Use it to find what blocks a delete.

| | |
|---|---|
| Who | Content, as for reading the document |
| Query | `limit`, links per page, default `10`, above 100 counts as 100; `page`, default `1` |
| Returns | `200` and `{"docs": [...]}`, each with `collection`, `id` and `path`, the field that holds the link, plus `limit`, `page` and `hasNextPage`, and each link has `copy`, `published` or `draft`: the copy of the linking document that holds it |
| Errors | `400` a `limit` or `page` below 1, or any other query parameter; `401`, `403` a read rule or key scope refuses; `404` no such document, or one you can't read |

This is a breaking change in v0.3.0. v0.2.0 returned every link at once. Now you get one page of them, 10 unless you ask for more, so follow `hasNextPage` until it's `false`:

```sh
curl 'localhost:3000/api/categories/01a18491-0169-744b-b4c2-75708f5b1426/references?limit=100'
```

```json
{
  "docs": [
    {
      "collection": "posts",
      "id": "01a18491-016c-7521-861e-dff9974d0737",
      "path": "category"
    }
  ],
  "hasNextPage": false,
  "limit": 100,
  "page": 1
}
```
