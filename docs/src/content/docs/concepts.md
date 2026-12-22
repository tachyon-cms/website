---
title: Concepts
description: Collections, globals, documents, fields, roles and access rules, and how the TachyonCMS API is laid out.
---

TachyonCMS has a small set of ideas. Once you have them, every route follows, and you can guess most of the API before you read the reference. The [glossary](/reference/glossary) has every term in one list.

## Collections and documents

A **collection** is a content type: `posts`, `categories`, `places`. Its **schema** names the collection with a `slug` and lists its **fields**. You create collections in the [admin](/admin/content-types), over the API, or from a file with `tachyon schema apply`.

A **document** is one entry in a collection, stored as JSON in Postgres. Every document carries four keys the server adds, five with drafts on, so your own top-level fields can't use these names:

| Key | What it is |
|---|---|
| `id` | A UUIDv7, so IDs sort by creation time. The server picks it, unless [`allow_id_on_create`](/reference/config#top-level-keys) is on and you send one of your own. |
| `createdAt`, `updatedAt` | UTC timestamps to the microsecond. |
| `status` | `"published"`, or `"draft"` in a collection or global with [drafts](/drafts) on. |
| `publishedAt` | When the published copy went live. Only with drafts on. |

Deleting a document moves it to the [trash](/trash): it disappears from every read and list, a unique value it held is free for other documents again, and you can restore it until someone deletes it for good.

![A POST creates the document, which every read gets. PATCH changes the fields you send. DELETE moves it to the trash, out of every read; from there it can be restored, or deleted for good.](../../assets/diagrams/document-lifecycle.svg)

*A document's life, from create to the trash and back. Drafts and versions, below, add to it.*

Each collection gets its own routes under `/api/{collection}`:

| Method and path | Does |
|---|---|
| `GET /api/posts` | Lists documents, newest first, 10 to a page. |
| `POST /api/posts` | Creates a document. |
| `GET /api/posts/{id}` | Reads one document. |
| `PATCH /api/posts/{id}` | Changes the fields you send and leaves the rest alone. |
| `DELETE /api/posts/{id}` | Deletes a document. |
| `GET /api/posts/{id}/references` | Lists the documents that link to this one. |

## Drafts and versions

Two options on a collection or global change what a save does. Both live under `versions` in its schema.

- **Versions.** Past versions are kept, so you can compare any two and restore an old one. Each document keeps 100 unless `maxVersions` says otherwise, and the oldest goes first. See [Version history](/versions).
- **Drafts.** Turned on with `versions.drafts`, so drafts always come with versions. Each document gets a draft copy beside the published one. Saves go to the draft, everyone else keeps reading the published copy, and nothing changes for them until you publish. You can also publish on a [schedule](/scheduling). See [Drafts and publishing](/drafts).

Both are off unless the schema turns them on. Without drafts, every save is live straight away.

## Globals

A **global** is a collection with exactly one document, such as site settings. You define it like a collection, with `"kind": "global"`, and read and change it at `/api/globals/{slug}`. See [Content types](/content-types#globals).

## Fields

Fields hold the data: text, numbers, dates, choices, links to other documents, map points, JSON, and groups and lists of other fields. Some fields only arrange the editing screen and don't change the data's shape. Two kinds are filled on every read instead of stored: **virtual fields**, which show a value from a linked document, and **join fields**, which list the documents linking here. See [Fields](/fields) and [Joins and virtual fields](/joins-and-virtual-fields).

## Who is asking

Each request comes from one of three callers:

- **Nobody.** No credentials. Content is open to read unless an access rule says otherwise; the user list never is. Writing is closed too, except where a write rule names `{"signedIn": false}` to let visitors in. See [Let visitors write](/access-rules#let-visitors-write).
- **A signed-in user**, with a session cookie from a browser or a `tcs_` bearer token. See [Sign-in](/sign-in).
- **An API key** (`tcy_`), which acts for the user who made it, narrowed by its scopes. See [API keys](/api-keys).

Credentials that are present but don't work get a `401`. TachyonCMS never quietly treats a broken token as nobody.

Here's what happens to every request, from the moment it arrives to the moment documents leave the database:

![First, who is asking: nobody, a signed-in user with a cookie or tcs_ token, or an API key starting tcy_, acting for its user within its scopes. Credentials that don't work get a 401. Then, may this caller do this here? If not, nobody gets a 401 and everyone else a 403. If so, the access rules on the collection and its fields apply, and a read's rules join the Postgres query, so only what this caller may read comes back.](../../assets/diagrams/request-path.svg)

*Who is asking decides what a request may do, and for a read, which rows the database returns.*

## Roles and access rules

A user's **role** sets their defaults: Viewers read, Authors change what they created, Editors change all content, and Admins also manage content types, users and roles. You can add roles of your own. See [Roles](/roles).

An **access rule** in a schema replaces the role default for one action on a collection, global or field. So a rule can tighten a default or open it up. `"update": true` lets everyone signed in edit, Viewers included; published posts for everyone, drafts for their authors and a salary field for HR only are rules too. Rules on reads become part of the database query, so a document you can't read never leaves Postgres. See [Access rules](/access-rules).

## Errors

Every error is [RFC 9457](https://www.rfc-editor.org/info/rfc9457/) `application/problem+json`, with a `requestId` that's also in the `x-request-id` response header. It's a fresh UUID, unless the request sent an `x-request-id` of its own, which is kept. There's no access log, so a request shows up in the server's logs only when something goes wrong on the server, and then under that ID. Validation errors name each field at fault by its path, down into groups and list rows:

```json
{
  "errors": [
    {
      "message": "is required",
      "path": "title"
    },
    {
      "message": "expected one of: article, note",
      "path": "kind"
    },
    {
      "message": "must be at most 60 characters",
      "path": "seo.title"
    },
    {
      "message": "expected an http or https URL",
      "path": "links.0.url"
    }
  ],
  "requestId": "01a1845f-afcb-7036-9452-7c91cfe02c2b",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

The status codes follow one pattern across the API:

| Status | Means |
|---|---|
| `400` | The request is malformed: an unknown query parameter, a filter on a field that doesn't exist. |
| `401` | Sign in first, or the credentials sent don't work. |
| `403` | You're signed in, but you may not do this. |
| `404` | It doesn't exist, or you can't read it. The two look the same on purpose. |
| `409` | A conflict: setup has already run, other documents link to this one, or a schema change needs confirming. |
| `413` | The body or file is too large. |
| `415` | An upload of a type the collection doesn't take. |
| `422` | Validation failed; `errors` lists each field. |
| `429` | Too many wrong passwords from one network, too many passwords being checked at once, or too many client uploads waiting to be used. `Retry-After` says when to try again. |
| `503` | The request took longer than 30 seconds (uploads get `[uploads] timeout`, 10 minutes by default), or the file storage can't sign a link right now, or a file is being rewritten as you download it. |

JSON request bodies are limited to 10 MiB. [Troubleshooting](/troubleshooting) has the common messages behind each status, and [Limits](/reference/limits) every number.
