---
title: Content types API
description: The endpoints that list, create, change, preview and delete content types in TachyonCMS.
sidebar:
  label: Content types
---

Part of the [HTTP API](/reference/http-api) reference. [Requests and responses](/reference/http-api#requests-and-responses) covers what every endpoint shares, and [Who can call what](/reference/http-api#who-can-call-what) explains the **Who** rows.

## Content types

Collections, globals and shared blocks share these routes. A schema is a JSON object:

| Field | Type | Default | Description |
|---|---|---|---|
| `slug` | string | none | Required. Lowercase letters, digits and underscores, starting with a letter, up to 64 characters. Not `access`, `admin`, `auth`, `blocks`, `globals`, `search`, `graphql`, `plugins`, `setup` or `upload-instructions`, and `folders` is the built-in folders collection. Before v0.3.0, `media` was reserved too. |
| `kind` | string | `collection` | `collection`, `global`, or `block` for a [shared block](/blocks#shared-blocks) (new in v0.2.0). A shared block has no documents or routes of its own, and takes no `access`, `defaultPopulate` or `url`. |
| `fields` | array | none | Required. See [Field types](/reference/field-types). |
| `access` | object | none | Collection rules: `read`, `create`, `update`, `delete`, `readDrafts`, `readVersions` and `publish`, which need `versions`. See [Access rules](/access-rules). |
| `versions` | `true`, `false` or object | none | Collections and globals, new in v0.3.0. `true` keeps history; `{"drafts": true, "maxVersions": 100}` adds drafts, and `"drafts": {"autosave": {"interval": 2000}}` allows autosave too. `interval` is 100 to 600000 milliseconds; `maxVersions` defaults to 100, and 0 keeps every version. With drafts on, a top-level field can't be called `publishedAt`. See [Drafts and publishing](/drafts#turn-drafts-on). |
| `defaultPopulate` | object | none | A `select` for documents that populate a link to this collection. Not on globals. See [Relationships](/relationships#trim-populated-documents). |
| `url` | string | none | Collections only, new in v0.2.0. Where a document lives on your site, such as `/blog/{slug}`, with `{field}` naming a stored top-level `text` or `slug` field. Starts with `http://`, `https://`, `/` or `#`. Rich text links to these documents point here in [HTML output](/rich-text#html). |
| `labels` | object | made from the slug | `{"singular": "…", "plural": "…"}`. Shared blocks from v0.2.0, collections and globals from v0.5.0. From v0.7.0 every answer carries it, made from the slug where you left it out; see [Labels made from the slug](/content-types#labels-made-from-the-slug). |

Every response wraps a schema as `{"id", "schemaVersion", "schema"}`, with `builtin` and `dataOnly` beside it from v0.5.0 (see [List and read content types](/content-types#list-and-read-content-types)). `schemaVersion` goes up by one with each saved change, and a change to a shared block moves up every schema that uses it. From v0.6.0 a version is never reused: a collection made after another was deleted starts above the highest version the deleted one reached, so don't expect a new one to start at 1.

### `schemaVersion`

New in v0.6.0. Send the `schemaVersion` you last read with a change, its preview or a delete, and the server refuses it if someone saved the schema since, instead of overwriting their work. Leave it out and the last save wins, as before.

| Route | Where it goes |
|---|---|
| `PUT /api/admin/collections/{slug}` | `"schemaVersion"` in the body |
| `POST /api/admin/collections/{slug}/preview` | `"schemaVersion"` in the body |
| `DELETE /api/admin/collections/{slug}` | `?schemaVersion=` |

A version that's moved on is a `409` with `"code": "stale"`:

```json
{
  "code": "stale",
  "detail": "Posts changed since you opened it. Reload it and try again.",
  "requestId": "01a274c2-e83b-751c-868f-5e44d5e7f3e9",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

The schema is named by its plural label, or its slug when it has none.

### Refusal codes

New in v0.6.0. A refused schema create, change, preview or delete that a client might act on carries a `code`. Match on it rather than on the `detail`, whose wording can change.

| `code` | Status | When |
|---|---|---|
| `confirm` | `409` | The change or delete loses data and needs confirming. The body has a `preview`. |
| `queued` | `409` | A change to this schema is already waiting as a job. The body has its ID as `job`. |
| `taken` | `409` | A create whose slug exists, `users` included. |
| `drafts` | `409` | Turning drafts off while documents have unpublished drafts. No `confirm` overrides it. |
| `duplicates` | `422` | A new `unique` field whose stored values repeat. Each field is in `errors[].path`. |
| `referenced` | `409` or `422` | Another schema depends on what the change or delete takes away: a `409` for a delete, a shared block in use, or a collection that can't stop holding files while upload fields point at it; a `422` for a change that would break another schema's join, virtual field, link filter or access rule, or turn drafts off while another schema filters on its status. A delete's body lists them as `referrers`. |
| `stale` | `409` | The `schemaVersion` sent isn't the stored one. |

Other refusals, such as a schema that breaks a rule, have no `code`.

### Error paths

New in v0.6.0. A `422` about the schema you sent puts the place at fault in `errors[].path`, as a path into the JSON you sent: `fields.3.fields.1.maxLength`, `slug`, `url`. Refusals about another schema keep `"path": ""`.

### `GET /api/admin/collections`

Lists every collection and global, including `users`.

A caller without the `schemas` ability, or a key without the `admin` scope, gets only what they can read, pruned. See [List and read content types](/content-types#list-and-read-content-types).

| | |
|---|---|
| Who | Signed in |
| Returns | `200` and `{"docs": [...]}` |
| Errors | `401` |

```sh
curl localhost:3000/api/admin/collections -H "authorization: Bearer $TOKEN"
```

Trimmed to one of four:

```json
{
  "docs": [
    {
      "id": "01a18491-0157-76da-8f9a-ddbf1b56668a",
      "schema": {
        "fields": [
          {
            "default": "My site",
            "name": "title",
            "type": "text"
          },
          {
            "name": "tagline",
            "type": "text"
          }
        ],
        "kind": "global",
        "slug": "site"
      },
      "schemaVersion": 1
    }
  ]
}
```

### `POST /api/admin/collections`

Creates a collection or global. Its routes work straight away.

| | |
|---|---|
| Who | `schemas` ability |
| Body | A schema |
| Returns | `201`, `{"id", "schemaVersion", "schema"}`, with `"indexesPending": true` from v0.7.0 when an index is still [building](/content-types#indexes-that-are-still-building); for a `unique` or `filterable` field in a database of more than 100,000 documents, `202` with a `schema_create` [job](#get-apiadminjobsid) |
| Errors | `400` a schema that can't be read, such as an unknown field type; `401`; `403`; `409` `taken`, the slug exists or is `users`; `409` the server is [busy with another schema save](/content-types#when-the-server-is-busy); `422` a schema that breaks a rule, such as an unknown option, a `relationTo` that doesn't exist or a `blockRef` that doesn't match a shared block |

```sh
curl -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "categories", "fields": [{"name": "name", "type": "text", "required": true, "unique": true}]}'
```

```json
{
  "id": "01a18491-0144-716e-a613-dc3d992652d8",
  "schema": {
    "fields": [
      {
        "name": "name",
        "required": true,
        "type": "text",
        "unique": true
      }
    ],
    "kind": "collection",
    "slug": "categories"
  },
  "schemaVersion": 1
}
```

A schema that breaks a rule names the field, and from v0.6.0 says where it is:

```json
{
  "errors": [
    {
      "message": "field `title`: unknown option `maxLenght`",
      "path": "fields.0.maxLenght"
    }
  ],
  "requestId": "01a18491-014f-7193-a29c-2b1979a58087",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

### `GET /api/admin/collections/{slug}`

Reads one collection or global.

| | |
|---|---|
| Who | Signed in |
| Returns | `200`, `{"id", "schemaVersion", "schema"}`, pruned as for the list unless you have the `schemas` ability. |

New in v0.6.0, for a caller with the `schemas` ability, an entry here and in the list carries `pendingJob` while a change to it is queued or running, so a client can wait for it before offering another:

```json
{
  "id": "01a274c2-d730-767f-b40a-f6f4893e9814",
  "schemaVersion": 1,
  "pendingJob": {
    "id": "01a274c3-b821-7147-86e1-64b6bc3c45d1",
    "kind": "schema_change",
    "runAt": "2026-12-14T13:35:13.440805Z",
    "state": "queued"
  }
}
```

(Trimmed to `id`, `schemaVersion` and `pendingJob`.) Follow it with [`GET /api/admin/jobs/{id}`](#get-apiadminjobsid).
| Errors | `401`; `404`, including a collection you can't read |

```sh
curl localhost:3000/api/admin/collections/categories -H "authorization: Bearer $TOKEN"
```

The response has the same shape as [`POST /api/admin/collections`](#post-apiadmincollections).

### `PUT /api/admin/collections/{slug}`

Replaces a content type's schema. A change that keeps every value is saved at once. One that removes or retypes fields, or leaves documents that won't validate, is refused with `409 Confirmation required` until you send it again with `"confirm": true`. See [Change a content type](/content-types#change-a-content-type).

| | |
|---|---|
| Who | `schemas` ability |
| Returns | `200`, `{"collection": {"id", "schemaVersion", "schema"}, "preview": {...}}`, the collection with `"indexesPending": true` from v0.7.0 when an index is still [building](/content-types#indexes-that-are-still-building); past 2,000 rows, or building an index in a database of more than 100,000 documents, `202` with `{"job": {...}}` and a `Location` to poll with [`GET /api/admin/jobs/{id}`](#get-apiadminjobsid) |
| Errors | `400`; `401`; `403`; `404`; `409 Confirmation required`, `confirm`, with `preview`; `409` when the server is [busy with another schema save](/content-types#when-the-server-is-busy); `409` `queued`, while a change to this schema is already queued, naming its job; `409` `drafts`, turning drafts off while documents have unpublished drafts, which no `confirm` overrides; `409` `stale`; `422` an invalid schema; `422` `duplicates`, values that aren't unique for a new `unique`; `422` `referenced`, a change that would break another collection's join, virtual field, access rule or `filterOptions` |

| Field | Type | Default | Description |
|---|---|---|---|
| `schema` | object | none | Required. The whole new schema. |
| `renames` | object | `{}` | Fields to rename rather than remove and add, as `{"old": "new"}`. A field inside a block type names the type: `{"layout.hero.heading": "title"}`. For a shared block, name the field within the block: `{"note": "remark"}`. |
| `confirm` | boolean | `false` | Go ahead with a change that loses or retypes data. |
| `schemaVersion` | number | none | New in v0.6.0. The version you last read; see [`schemaVersion`](#schemaversion). |

The `preview` object:

| Key | Type | Description |
|---|---|---|
| `diff.changes` | array | Each field added, removed, renamed or changed. A change to `versions` is `{"type": "versionsChanged", "drafts": [before, after], "maxVersions": [before, after]}`. |
| `documents` | number | Documents in the collection. |
| `invalid` | number | Documents that won't validate against the new fields. |
| `examples` | array | Up to five of them. |
| `duplicates` | array | `unique` fields whose stored values repeat. |
| `cleared` | number | Documents that lose a link their relationship no longer allows. |
| `holding` | object | New in v0.6.0. For each change that can lose data, keyed by the path it names, the live documents it costs: those holding a value at a removed field or block type, a value a retyped field refuses, or a link a retarget clears. A document counts once whether its published copy, its draft or both lose it. |
| `holdingFiles` | number | Documents whose files go because the collection stops holding them. |
| `slugCopies` | object | Left out when empty. For each field the change gives a read rule that a slug was made from, the live documents that hold a slug copied from it. They keep it, so the change needs confirming. See [Hiding the source of a slug](/content-types#hiding-the-source-of-a-slug). |
| `pruned` | number | New in v0.3.0. Versions the change deletes: removing `versions`, or lowering `maxVersions` below what documents hold. |
| `indexes` | object | `create` and `drop`: indexes the change builds and removes. |
| `needsConfirmation` | boolean | Whether the change needs `"confirm": true`. |

```sh
curl -X PUT localhost:3000/api/admin/collections/categories \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schema": {"slug": "categories", "fields": [
        {"name": "name", "type": "text", "required": true, "unique": true},
        {"name": "posts", "type": "join", "collection": "posts", "on": "category"}]}}'
```

```json
{
  "collection": {
    "id": "01a18491-0144-716e-a613-dc3d992652d8",
    "schema": {
      "fields": [
        {
          "name": "name",
          "required": true,
          "type": "text",
          "unique": true
        },
        {
          "collection": "posts",
          "name": "posts",
          "on": "category",
          "type": "join"
        }
      ],
      "kind": "collection",
      "slug": "categories"
    },
    "schemaVersion": 2
  },
  "preview": {
    "cleared": 0,
    "diff": {
      "changes": [
        {
          "kind": "join",
          "path": "posts",
          "type": "added"
        }
      ]
    },
    "documents": 0,
    "duplicates": [],
    "examples": [],
    "indexes": {
      "create": [],
      "drop": []
    },
    "invalid": 0,
    "needsConfirmation": false
  }
}
```

### `POST /api/admin/collections/{slug}/preview`

Works out what a `PUT` with the same body would do, and saves nothing.

| | |
|---|---|
| Who | `schemas` ability |
| Body | As for [`PUT`](#put-apiadmincollectionsslug); `confirm` is ignored |
| Returns | `200` and the preview object; past 2,000 rows, `202` and a job, as for `PUT` |
| Errors | As for `PUT`, without the `409 Confirmation required` or the busy `409` |

Here `posts` would lose its `tags` field, so the change needs confirming (a run on v0.5.0, before `holding`):

```sh
curl -X POST localhost:3000/api/admin/collections/posts/preview \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schema": {"slug": "posts", "fields": [
        {"name": "title", "type": "text", "required": true, "maxLength": 120},
        {"name": "slug", "type": "slug", "from": "title"},
        {"name": "category", "type": "relationship", "relationTo": "categories"}]}}'
```

```json
{
  "cleared": 0,
  "diff": {
    "changes": [
      {
        "kind": "text",
        "path": "tags",
        "type": "removed"
      }
    ]
  },
  "documents": 2,
  "duplicates": [],
  "examples": [],
  "indexes": {
    "create": [],
    "drop": []
  },
  "invalid": 0,
  "needsConfirmation": true
}
```

From v0.6.0, `holding` says what each change costs. Here `subtitle` goes and `price`, renamed `priceUsd`, becomes a number. Three of the four posts have a subtitle, and none of the four prices is a number (trimmed to the counts):

```sh
curl -X POST localhost:3000/api/admin/collections/posts/preview \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schema": {"slug": "posts", "fields": [
        {"name": "title", "type": "text", "required": true},
        {"name": "priceUsd", "type": "number"}]},
       "renames": {"price": "priceUsd"},
       "schemaVersion": 1}'
```

```json
{
  "documents": 4,
  "holding": {
    "priceUsd": 4,
    "subtitle": 3
  },
  "invalid": 4,
  "needsConfirmation": true
}
```

For a [shared block](/blocks#shared-blocks), the preview adds `collections`: the same report for each schema that names the block, directly or through another shared block, with paths as that schema sees them. `documents` and `invalid` at the top add theirs up, and if any of them needs confirming, so does the change. Here `cta`'s `label` is renamed to `text`, and `pages` uses `cta`:

```sh
curl -X POST localhost:3000/api/admin/collections/cta/preview \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schema": {"slug": "cta", "kind": "block", "fields": [
        {"name": "text", "type": "text", "required": true},
        {"name": "href", "type": "text"}]},
       "renames": {"label": "text"}}'
```

```json
{
  "cleared": 0,
  "collections": {
    "pages": {
      "cleared": 0,
      "diff": {
        "changes": [
          {
            "from": "layout.cta.label",
            "to": "layout.cta.text",
            "type": "renamed"
          }
        ]
      },
      "documents": 1,
      "duplicates": [],
      "examples": [],
      "indexes": {
        "create": [],
        "drop": []
      },
      "invalid": 0,
      "needsConfirmation": false
    }
  },
  "diff": {
    "changes": [
      {
        "from": "label",
        "to": "text",
        "type": "renamed"
      }
    ]
  },
  "documents": 1,
  "duplicates": [],
  "examples": [],
  "indexes": {
    "create": [],
    "drop": []
  },
  "invalid": 0,
  "needsConfirmation": false
}
```

### `GET /api/admin/jobs/{id}`

New in v0.3.0. A schema create, change, preview or, from v0.6.0, delete that went to a job worker. See [Large changes run as a job](/content-types#large-changes-run-as-a-job).

| | |
|---|---|
| Who | `schemas` ability |
| Returns | `200`, `{"id", "kind", "state", "attempts", "runAt", "finishedAt", "result"}` |
| Errors | `401`; `403`; `404` an unknown ID, or a job that isn't a schema create, change, preview or delete |

| Key | Type | Description |
|---|---|---|
| `kind` | string | `schema_create`, `schema_change`, `schema_preview`, or `schema_delete` from v0.6.0. |
| `state` | string | `queued`, `running`, `done`, `failed` or `cancelled`. |
| `attempts` | number | Runs so far. A run that hits a deadlock or loses its worker runs again. |
| `result` | object or null | `null` until the job ends. On `done`, the body the request would have returned. On `failed`, `{"status", "problem"}`: the status and problem body it would have sent. A job that ran out of attempts fails with a `500`, ``the job ran out of attempts; queue the change again``. |

### `POST /api/admin/collections/{slug}/delete-preview`

New in v0.6.0. Says what deleting a collection or global would remove, and which other schemas depend on it. Nothing is deleted.

| | |
|---|---|
| Who | `schemas` ability |
| Returns | `200`, `{"documents", "trashed", "versions", "files", "referrers", "foldersWidened", "foldersWidenedInTrash"}` |
| Errors | `401`; `403`; `404` no such content type, or a shared block, which has no delete preview; `409` for the built-in `users` and `folders` |

| Key | Type | Description |
|---|---|---|
| `documents` | number | Live documents. |
| `trashed` | number | Documents in the trash. |
| `versions` | number | Their versions. |
| `files` | number | Stored files the collection holds. |
| `referrers` | array | Each schema that depends on it, as `{"slug", "path"}` for a field that names it, or `{"slug", "place", "message"}` for a rule or filter that would fail without it. While this isn't empty, the delete is refused. |
| `foldersWidened` | array | Names of folders limited to this collection alone, which would then hold any collection. |
| `foldersWidenedInTrash` | array | The same, for folders in the trash. |

```sh
curl -X POST localhost:3000/api/admin/collections/posts/delete-preview \
  -H "authorization: Bearer $TOKEN"
```

Here a `pages` relationship links to `posts`:

```json
{
  "documents": 5,
  "files": 0,
  "foldersWidened": [],
  "foldersWidenedInTrash": [],
  "referrers": [
    {
      "path": "featured",
      "slug": "pages"
    }
  ],
  "trashed": 0,
  "versions": 0
}
```

### `DELETE /api/admin/collections/{slug}`

Deletes a content type. A shared block goes once no schema names it, as since v0.2.0. From v0.6.0 a collection or global goes too, with everything it holds: its documents, live and trashed, their versions and links, its files, preview tokens and pending jobs. Its indexes are dropped after.

| | |
|---|---|
| Who | `schemas` ability |
| Query | `confirm=true` to go ahead when it holds anything; `schemaVersion`, the version you last read |
| Returns | `204`; past [`schema_inline_rows`](/reference/config#jobs) rows or files, `202` with a `schema_delete` [job](#get-apiadminjobsid) |
| Errors | `401`; `403`; `404` no such content type; `409` `referenced`, a schema still names the block, or other schemas depend on the collection or global; `409` `confirm`, it holds documents, versions or files, or folders that would then hold any collection, without `confirm=true`; `409` `stale`; `409` for the built-in `users` and `folders` |

A collection with two notes and their versions, without `confirm=true`:

```sh
curl -X DELETE 'localhost:3000/api/admin/collections/notes?schemaVersion=1' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "code": "confirm",
  "detail": "Deleting notes removes 2 documents, 2 versions and 0 files. Send it again with confirm=true to go ahead.",
  "preview": {
    "documents": 2,
    "files": 0,
    "foldersWidened": [],
    "foldersWidenedInTrash": [],
    "referrers": [],
    "trashed": 0,
    "versions": 2
  },
  "requestId": "01a274c3-819b-72da-892f-2620092790c0",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

Send it again with `&confirm=true` and it's a `204`. While other schemas depend on it, nothing deletes it, `confirm` or not:

```json
{
  "code": "referenced",
  "detail": "posts can't be deleted while other schemas depend on it: pages.featured links here. Change those first.",
  "referrers": [
    {
      "path": "featured",
      "slug": "pages"
    }
  ],
  "requestId": "01a274c3-1e73-76d3-baa9-a69fb1824d96",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

A shared block that a schema names:

```sh
curl -X DELETE localhost:3000/api/admin/collections/cta -H "authorization: Bearer $TOKEN"
```

```json
{
  "code": "referenced",
  "detail": "pages uses the shared block `cta`; remove it there first",
  "requestId": "01a1aaac-2e05-7207-a2e8-a6a02ee44b43",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

If several schemas name it, the detail names the first in slug order that names it directly, whether a collection, a global or another shared block.

A big delete is checked before it's queued, so a refusal comes straight back rather than in the job. While a delete runs, moving folders and filing documents into folders wait for it.

### `GET /api/admin/uploads`

New in v0.6.0. The storage names an upload collection can pick, and the server's upload limits, so a client can offer them. Nothing else of the storage setup: no adapters, keys or addresses.

| | |
|---|---|
| Who | `schemas` ability |
| Returns | `200`, `{"storages": [{"name", "local"}], "maxFileSize", "maxPixels"}` |
| Errors | `401`; `403` |

`maxFileSize` is [`[uploads] max_file_size`](/reference/config#uploads) in bytes and `maxPixels` is `max_pixels`. `local` says whether a storage is on the server's own disk.

```sh
curl localhost:3000/api/admin/uploads -H "authorization: Bearer $TOKEN"
```

```json
{
  "maxFileSize": 25000000,
  "maxPixels": 50000000,
  "storages": [
    {
      "local": true,
      "name": "default"
    }
  ]
}
```
