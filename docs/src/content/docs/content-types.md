---
title: Content types
description: Create collections and globals over the API, change them later without losing documents, and delete them when they're done.
---

A content type is a schema: a `slug` and a list of fields. TachyonCMS has two kinds, **collections** with any number of documents, and **globals** with exactly one. From v0.2.0 a schema can also be a [shared block](/blocks#shared-blocks), with `"kind": "block"`: a block type that `blocks` and `richText` fields name, with no documents of its own. Changing content types needs the Admin role, or another role with the `schemas` ability.

This page works over the API. From v0.6.0 the admin does all of it on screen too: see [Content types in the admin](/admin/content-types).

The examples send `$TOKEN`, an Admin's bearer token from [Install](/install#sign-in-and-keep-a-token).

## Create a collection

`POST /api/admin/collections` with the schema as the body:

```sh
curl -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "posts", "fields": [
        {"name": "title", "type": "text", "required": true, "maxLength": 120},
        {"name": "publishedOn", "type": "date", "dateOnly": true}
      ]}'
```

```json
{
  "id": "01a1845f-6032-7525-9bef-be47fba72555",
  "schema": {
    "fields": [
      {
        "maxLength": 120,
        "name": "title",
        "required": true,
        "type": "text"
      },
      {
        "dateOnly": true,
        "name": "publishedOn",
        "type": "date"
      }
    ],
    "kind": "collection",
    "slug": "posts"
  },
  "schemaVersion": 1
}
```

The collection's routes exist straight away: `/api/posts` and `/api/posts/{id}`.

A slug starts with a lowercase letter and uses only lowercase letters, digits and underscores, up to 64 characters. These slugs are reserved for the server's own routes: `access`, `admin`, `auth`, `blocks`, `globals`, `upload-instructions`, `search`, `graphql`, `plugins` and `setup`. `media` is free for your own [upload collection](/uploads) (before v0.3.0 it was reserved), and `folders` is taken by the built-in [folders](/uploads#folders) collection, made at startup like `users`. If you made a collection called `folders` before v0.3.0, it stays yours and works as it did; built-in folders are then off on that server, and turning `folders` on for a collection is a `409`.

From v0.2.0 a collection can also take a `url`, such as `"/blog/{slug}"`, saying where its documents live on your site. Links to them in [rich text](/rich-text#add-a-rich-text-field) point there when read as HTML.

The schema is checked before it's saved. A misspelt option such as `maxLenght` is refused by name rather than ignored, and so is a field called `id`, `createdAt`, `updatedAt` or `status`, which the server adds to every document. In a collection with [drafts](/drafts) on, `publishedAt` is reserved too, since every published copy carries one. Turning drafts on while the schema has a top-level `publishedAt` field is a `422`, ``field name `publishedAt` is reserved``; collections without drafts keep any `publishedAt` field they already have.

## List and read content types

`GET /api/admin/collections` lists every collection and global with its schema, and `GET /api/admin/collections/{slug}` returns one. Any signed-in user can read them. Only a caller with the `schemas` ability (and, for a key, the `admin` scope) sees every schema whole. Anyone else signed in, or a key without the `admin` scope, sees only the collections and globals they can read, and the shared blocks those reach. Each is pruned to the fields they can read, without access rules, `defaultPopulate`, `url`, or a join's `where` and `defaultSort`. New in v0.5.0, `url` stays when they can read every field it names, so the admin can show a permalink; one naming a field they can't read is still left out, so the name doesn't leak. Links and joins into what they can't read are left out. A collection they can't read is a `404`. Trimmed to the first two:

```sh
curl localhost:3000/api/admin/collections -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "id": "01a1845f-6032-7525-9bef-be47fba72555",
      "schema": {
        "fields": [
          {
            "maxLength": 120,
            "name": "title",
            "required": true,
            "type": "text"
          },
          {
            "dateOnly": true,
            "name": "publishedOn",
            "type": "date"
          }
        ],
        "kind": "collection",
        "slug": "posts"
      },
      "schemaVersion": 1
    },
    {
      "id": "01a1845e-ede4-70db-9c0d-190e756dc5f8",
      "schema": {
        "fields": [
          {
            "name": "name",
            "required": true,
            "type": "text"
          }
        ],
        "kind": "collection",
        "slug": "users"
      },
      "schemaVersion": 1
    }
  ]
}
```

New in v0.5.0, each entry also says `"builtin": true` for the server's own `users` and `folders`, and `false` for the rest, and lists `dataOnly`: the fields a document carries that aren't in `fields`, such as an upload's `filename`, `url` and `sizes`, or `folder`. Each of those has `"builtin": true`, and the ones the server fills in on every read, like `url` and `thumbnailURL`, also have `"computed": true`. They sit beside `schema`, not in it, so they're never exported, and a schema read and sent back never carries them.

### The users collection

`users` is built in. It holds each person's profile, starting with a required `name`. You can add profile fields to it with `PUT /api/admin/collections/users`, but you can't create or remove it. Email, role and password aren't profile fields: they live in the account and change through [`/api/users`](/roles#manage-users).

## Globals

A global is a schema with `"kind": "global"`. Use one for things there's only one of, such as site settings:

```sh
curl -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "site", "kind": "global", "fields": [
        {"name": "tagline", "type": "text"},
        {"name": "footer", "type": "textarea"}
      ]}'
```

Read it at `/api/globals/site`. Until someone saves it, it's empty:

```sh
curl localhost:3000/api/globals/site
```

```json
{}
```

Change it with `PATCH`. Like documents, only the fields you send change:

```sh
curl -X PATCH localhost:3000/api/globals/site \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"tagline": "Notes from the build"}'
```

```json
{
  "createdAt": "2026-10-28T21:17:29.248235Z",
  "id": "01a18460-0b03-764c-8145-31a0291ad0ec",
  "status": "published",
  "tagline": "Notes from the build",
  "updatedAt": "2026-10-28T21:17:29.248235Z"
}
```

Anyone can read a global unless an access rule says otherwise. Changing one needs a role whose `content` ability is `all` (Editor and Admin by default). Globals can't have join fields or a `defaultPopulate`, since nothing links to a global. [Globals](/globals) covers the rest: drafts, publishing, access and every route a global has.

## Labels and list settings

New in v0.5.0. A collection or global can say how the [admin](/admin) should name it and list it. `labels` names it, and `admin` holds the rest. The API stores them, exports them with the schema and checks them, and otherwise ignores them:

```json
{
  "slug": "posts",
  "labels": {"singular": "Post", "plural": "Posts"},
  "admin": {
    "useAsTitle": "title",
    "defaultColumns": ["title", "status", "updatedAt"],
    "listSearchableFields": ["title", "excerpt"],
    "group": "Blog",
    "description": "Articles for the blog.",
    "pagination": {"defaultLimit": 20, "limits": [20, 50, 100]}
  },
  "versions": {"drafts": true},
  "fields": [
    {"name": "title", "type": "text", "required": true},
    {"name": "excerpt", "type": "textarea"}
  ]
}
```

| Key | Does |
|---|---|
| `labels` | `singular` and `plural`, both keys when you write them: "Edit post", the "Posts" menu item. Leave `labels` out, or a value blank, and the server makes it from the slug; see [Labels made from the slug](#labels-made-from-the-slug). |
| `admin.useAsTitle` | The field that names a document in lists, links and headings. A top-level `text`, `textarea`, `email`, `slug`, `number`, `date` or `select` field, or a virtual field, holding one value. |
| `admin.defaultColumns` | The list's columns, in order: top-level fields, or `id`, `createdAt`, `updatedAt` and `status`. |
| `admin.listSearchableFields` | The fields the list's search box looks in: stored top-level `text`, `textarea`, `email`, `url`, `code` or `slug` fields. |
| `admin.group` | The sidebar heading it's listed under. |
| `admin.description` | A line under its name on the list. |
| `admin.hidden` | `true` leaves it out of the sidebar. A link to it still works. |
| `admin.hideAPIURL` | `true` drops the link to a document's JSON from its edit screen. |
| `admin.pagination` | `defaultLimit` and `limits`, each from 1 to 100, for the list's page sizes. When both are set, `defaultLimit` must be one of `limits`. |

Each name is checked when you save, and a bad one is a `422` that says which, at its path:

```json
{
  "errors": [
    {
      "message": "`bogus` must be a top-level field, id, createdAt, updatedAt or status",
      "path": "admin.defaultColumns.1"
    }
  ],
  "status": 422,
  "title": "Validation failed"
}
```

### Labels made from the slug

New in v0.7.0. Every schema the API answers with carries `labels`, and so does every block type in it. Where you didn't write them, or left one blank, the server makes them from the slug:

| Slug | Kind | `singular` | `plural` |
|---|---|---|---|
| `notes` | collection | Note | Notes |
| `blog_posts` | collection | Blog post | Blog posts |
| `news` | collection | News | News |
| `site_settings` | global | Site settings | Site settings |
| `hero` | block type or shared block | Hero | Heroes |

A collection's slug names many things, so it's the plural, made singular for `singular`. A global's names one thing, so it's both. Before v0.7.0 the answer had `labels` only where you'd written them, and the admin turned the slug into words for both, which is how a `notes` collection read "You can view this notes but not change it."

Labels equal to the made ones aren't stored, including ones you write out in full, so they follow any later change to how labels are made. So sending a schema back as you read it changes nothing, and [`tachyon schema export`](/schema-files) leaves them out. Write your own and they're kept as written.

[Renaming a field](#rename-a-field) renames it in these settings too. Removing a field they still name is refused, so change the settings in the same save. A reader who can't read a field doesn't see its name in them either: `GET /api/admin/collections` leaves it out of `useAsTitle`, `defaultColumns` and `listSearchableFields`.

## Change a content type

Send the whole new schema to `PUT /api/admin/collections/{slug}`. Changes that keep every value, such as adding fields, go straight through. The response has the saved collection and a `preview` of what changed.

Changes that would lose or retype data come back first as a `409` with the same preview, and only go through when you send them again with `"confirm": true`. That covers removing a field, changing its type, and anything that leaves documents that won't validate.

### Rename a field

Renaming a field without saying so looks like removing one field and adding another, and the old values would be lost. List the rename in `renames`, as `{"old": "new"}`, and the values move across.

Here `posts` has the fields from the [Fields](/fields) page. The change renames `title` to `headline` and removes `summary`. Save it as `change.json`:

```json
{
  "schema": {
    "slug": "posts",
    "fields": [
      {"name": "headline", "type": "text", "required": true, "maxLength": 120},
      {"name": "publishedOn", "type": "date", "dateOnly": true},
      {"name": "kind", "type": "select", "default": "article",
       "options": [{"label": "Article", "value": "article"}, {"label": "Note", "value": "note"}]},
      {"name": "tags", "type": "text", "hasMany": true, "maxRows": 5},
      {"name": "seo", "type": "group", "fields": [
        {"name": "title", "type": "text", "maxLength": 60},
        {"name": "description", "type": "textarea"}
      ]},
      {"name": "links", "type": "array", "fields": [
        {"name": "label", "type": "text", "required": true},
        {"name": "url", "type": "url", "required": true}
      ]}
    ]
  },
  "renames": {"title": "headline"}
}
```

```sh
curl -X PUT localhost:3000/api/admin/collections/posts \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d @change.json
```

Removing `summary` deletes data, so TachyonCMS asks first:

```json
{
  "detail": "This change removes or retypes fields, or leaves documents that won't validate. Send it again with \"confirm\": true to go ahead.",
  "preview": {
    "cleared": 0,
    "diff": {
      "changes": [
        {
          "from": "title",
          "to": "headline",
          "type": "renamed"
        },
        {
          "kind": "textarea",
          "path": "summary",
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
  },
  "requestId": "01a1845f-f1bd-7502-af9e-ab7ba7548e9c",
  "status": 409,
  "title": "Confirmation required",
  "type": "about:blank"
}
```

The preview tells you what you're agreeing to:

| Key | Means |
|---|---|
| `diff.changes` | Each field added, removed, renamed or changed. |
| `documents` | How many documents the collection holds. |
| `invalid`, `examples` | How many documents won't validate against the new fields, with up to five examples. |
| `duplicates` | `unique` fields whose values aren't unique across the documents. |
| `cleared` | Documents that lose a link because the relationship no longer allows its collection. |
| `holding` | New in v0.6.0. Per changed path, the documents that lose something: a value at a removed field, a value a retyped field refuses, a link a retarget clears. |
| `slugCopies` | Only when there are some. Per field the change gives a read rule, the live documents holding a slug copied from it. See [Hiding the source of a slug](#hiding-the-source-of-a-slug). |
| `indexes` | Indexes the change creates and drops. |
| `needsConfirmation` | Whether the change needs `"confirm": true`. |

Add `"confirm": true` to `change.json` and send it again. The documents keep their values under the new name:

```sh
curl -g 'localhost:3000/api/posts?select[headline]=true'
```

```json
{
  "docs": [
    {
      "headline": "Shipping v0.1.0",
      "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc"
    },
    {
      "headline": "Hello, world",
      "id": "01a1845f-604d-76c4-952d-ed9cb379a8f6"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

### Preview without changing anything

`POST /api/admin/collections/{slug}/preview` takes the same body as `PUT` and returns only the preview. Nothing is saved.

### Don't overwrite someone else's change

New in v0.6.0. Two people can read a schema, change it and send it back. Without anything more, the second save wins and the first person's change is gone. Send the `schemaVersion` you read alongside the change, and the server refuses yours if the schema has moved on since:

```json
{
  "schema": {"slug": "posts", "fields": [{"name": "title", "type": "text", "required": true}]},
  "schemaVersion": 3
}
```

```json
{
  "code": "stale",
  "detail": "Posts changed since you opened it. Reload it and try again.",
  "status": 409,
  "title": "Conflict"
}
```

Read the schema again, apply your change to it, and send it with the new version. The preview and the delete take `schemaVersion` too; [`schemaVersion`](/reference/http-api/collections#schemaversion) has where each one goes.

### Match refusals by `code`

New in v0.6.0. Refusals a client acts on, such as `confirm`, `queued`, `stale` and `referenced`, carry a `code` beside the `detail`. Match on the code: the detail is written for people and may change. [Refusal codes](/reference/http-api/collections#refusal-codes) lists them all.

### When the server is busy

Each server runs one schema create or change at a time by default, so a burst of them can't take the database connections that requests need. A save that can't start within 5 seconds is a `409`, ``another schema change or index build is running; try again in a moment``. Nothing was saved, so send it again shortly. Raising `database_pool` above its default of 10 connections lets more run at once.

The same `409` comes after up to 20 seconds when the save needs a unique index on a collection that another change or index build is working on. A bigger pool doesn't help there. Wait for the other change to finish.

### Indexes that are still building

New in v0.7.0. A `filterable` field gets an index, and a save builds it before answering. (A `unique` field's index is built before the save commits; see the `409` above.) If another schema change or index build holds the turn for more than 3 seconds, or this collection is already waiting for a build, the save stops waiting: the change is already saved, so it answers anyway, with `"indexesPending": true` on the collection, and the index follows in the background. Before v0.7.0 the save kept waiting, and could time out after the change had been saved.

```json
{
  "collection": {
    "builtin": false,
    "dataOnly": [],
    "id": "01a2aaef-bcb5-76a1-9285-0b620f49d4f9",
    "indexesPending": true,
    "schema": {"slug": "posts", "...": "..."},
    "schemaVersion": 2
  },
  "preview": {"...": "..."}
}
```

A create carries it beside `id`. Without it, every index the change asked for was built before the answer. Lists are right while an index is missing, only slower. A build that fails also answers with `indexesPending`, is logged as `couldn't build indexes; startup will retry`, and is tried again when a server next starts. A change run as a `202` [job](#large-changes-run-as-a-job) builds its indexes in the job, so its result never carries it.

### Large changes run as a job

New in v0.3.0. A request gets 30 seconds, and carrying tens of thousands of documents across a change can take longer. So past 2,000 rows (documents, trashed ones too, and their versions) a change or a preview goes to a [job worker](/scheduling#the-workers) instead. From v0.6.0, [`[jobs] schema_inline_rows`](/reference/config#jobs) sets that number.

Building an index counts too. A change that makes a field `unique` or `filterable` reads every document in the database, however small the collection it's for, so once the database holds more than 100,000 documents across all collections, that change goes to a worker whatever its own row count. So does creating a collection with a `unique` or `filterable` field: its job's `kind` is `schema_create`, and on `done` its `result` is the `201` body. A preview builds nothing, so only its 2,000 rows count.

Either way, you get `202 Accepted` straight away:

```http
HTTP/1.1 202 Accepted
location: /api/admin/jobs/01a1be49-e220-733a-9878-bb827c8a47e3
```

```json
{
  "job": {
    "attempts": 0,
    "finishedAt": null,
    "id": "01a1be49-e220-733a-9878-bb827c8a47e3",
    "kind": "schema_change",
    "result": null,
    "runAt": "2026-11-09T03:11:15.488599Z",
    "state": "queued"
  }
}
```

Poll the `location`. Once `state` reads `done` or `failed`, `result` holds what the request would have answered: on `done`, the same body as the `200`, or the `201` for a create; on `failed`, the `status` and `problem` it would have sent back.

Nothing is taken on trust from when you asked. The job checks everything again, as you, against the data as it is when it runs. A change that loses data without `"confirm": true` fails with the `409` and a fresh `preview`, so you can look before you send it again:

```json
{
  "state": "failed",
  "result": {
    "status": 409,
    "problem": {
      "title": "Confirmation required",
      "status": 409,
      "detail": "This change removes or retypes fields, or leaves documents that won't validate. Send it again with \"confirm\": true to go ahead.",
      "preview": {"documents": 2001, "needsConfirmation": true, "...": "..."}
    }
  }
}
```

One change per schema waits at a time. Send another while one is queued, large or small, and you get a `409` naming the job ahead of it. From v0.6.0 it has `"code": "queued"` and the job's ID as `job`, and reading the schema shows the job as `pendingJob`:

```json
{
  "code": "queued",
  "detail": "a change to `posts` is already queued; wait for job 01a274c3-b821-7147-86e1-64b6bc3c45d1",
  "job": "01a274c3-b821-7147-86e1-64b6bc3c45d1",
  "status": 409,
  "title": "Conflict"
}
```

While a change runs, writes to that collection's documents wait for it to finish. Somebody has to run the job, too: at least one server needs `workers` above 0, or use [`tachyon schema apply`](/cli/tachyon-schema-apply), which has no time limit.

### Hiding the source of a slug

A [slug](/reference/field-types#slug) made `from` a field holds a copy of its text, so a field with a read rule can't be a slug's source: the save is refused. To hide a field a slug was made from, move the slug's `from` to another field and add the rule in the same save.

That works, with one catch. Documents that already hold a slug copied from the field keep it. So do their old versions and trashed copies. The rule hides the field, not the copies, and everyone who reads the slug still reads them until you edit or clear them. So the preview counts the live documents in `slugCopies`, `needsConfirmation` turns `true`, and the save needs `"confirm": true`. Without it the `409` says how many: `2 documents already have slugs copied from title. The read rule doesn't change them: they stay visible to everyone who reads the slug until they're edited or cleared.` The admin's review sends the confirmation once you confirm the review.

### Changes that are refused

Some changes are refused whatever you confirm, with a `422` that says why. For example, a change that would break another collection's [join or virtual field](/joins-and-virtual-fields), or remove a profile field an [access rule](/access-rules) reads. So is renaming or dropping a field that an upload field's `filterOptions` in another collection names, and a [relationship's](/relationships#limit-what-a-link-may-point-at) too. From v0.6.0 these carry `"code": "referenced"`.

## Delete a collection or global

New in v0.6.0. Deleting a collection or global takes everything in it: documents, the ones in the trash, their versions, and its files. There's no undo, so ask first what it would take:

```sh
curl -X POST localhost:3000/api/admin/collections/notes/delete-preview \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "documents": 2,
  "files": 0,
  "foldersWidened": [],
  "foldersWidenedInTrash": [],
  "referrers": [],
  "trashed": 0,
  "versions": 2
}
```

:::caution[Export what you might need first]
A deleted collection's documents and files are gone for good. If you may want them back, export the schema with [`tachyon schema export`](/cli/tachyon-schema-export) and the content with [`tachyon content pull`](/cli/tachyon-content-pull) before you delete.
:::

Then delete it. While it holds anything, the server wants `confirm=true`, and without it answers `409` with `"code": "confirm"` and the same counts. Send the `schemaVersion` you read, so you don't delete a schema someone has just changed:

```sh
curl -X DELETE 'localhost:3000/api/admin/collections/notes?schemaVersion=1&confirm=true' \
  -H "authorization: Bearer $TOKEN"
```

That's a `204`. A delete past [`schema_inline_rows`](/reference/config#jobs) rows or files runs as a job, like a large change.

A collection that other schemas depend on can't be deleted, `confirm` or not. A relationship pointing at it, a join, a virtual field or an access rule that reads it all count. `referrers` in the preview lists them, and the delete's `409` names them:

```json
{
  "code": "referenced",
  "detail": "posts can't be deleted while other schemas depend on it: pages.featured links here. Change those first.",
  "referrers": [{"path": "featured", "slug": "pages"}],
  "status": 409,
  "title": "Conflict"
}
```

The built-in `users` and `folders` can't be deleted. A [shared block](/blocks#delete-a-shared-block) is deleted the same way, once no schema names it.

## Keep content types in files

To keep schemas in version control and apply them from a deploy script, use [`tachyon schema`](/schema-files). It runs the same checks and the same rename and confirm steps.
