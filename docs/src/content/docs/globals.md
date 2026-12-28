---
title: Globals
description: A global is a content type with exactly one document, for site settings, menus and anything a site has one of. Define it, read it, change it, publish it.
---

Your site has one name, one footer and one main menu. A collection would let someone make a second of each, and your front end would have to guess which one counts. A global can't have a second: it's a content type with exactly one document, read and changed at its own address, `/api/globals/{slug}`.

Everything else works as it does for a collection. A global has [fields](/fields), [access rules](/access-rules), [drafts](/drafts) and [versions](/versions), and the [admin](/admin) gives it an edit screen. What it doesn't have is a list, a create or a delete for its document, since there's only ever the one.

## Follow along

The examples run, in order, against a fresh server. This makes the first Admin and Ann, an Author. Setup needs the server's one-time token, so set `$SETUP_TOKEN` first, as [Install](/install#get-the-setup-token) shows:

```sh run
curl -s -X POST localhost:3000/api/setup -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}' > /dev/null
login() { curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d "{\"email\": \"$1\", \"password\": \"$2\", \"bearer\": true}" | jq -r .token; }
TOKEN=$(login you@example.com 'a long passphrase you will remember')
export TOKEN
curl -s -X POST localhost:3000/api/users -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"email": "ann@example.com", "name": "Ann", "role": "author", "password": "violet kettle under the stairs"}' > /dev/null
ANN_TOKEN=$(login ann@example.com 'violet kettle under the stairs')
export ANN_TOKEN
```

## Define a global

A global is a schema with `"kind": "global"`, made the way a collection is, with `POST /api/admin/collections`. This one keeps the site's name and tagline, with drafts on so a change can wait until you publish it:

```sh run
curl -s -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "site", "kind": "global", "versions": {"drafts": true}, "fields": [
        {"name": "siteName", "type": "text", "default": "My site"},
        {"name": "tagline", "type": "text"}
      ]}' \
  | jq '{kind: .schema.kind, versions: .schema.versions}'
```

```json
{
  "kind": "global",
  "versions": {
    "drafts": true,
    "maxVersions": 100
  }
}
```

The slug follows the rules every content type's does, and a global shares the slug space with collections: there can't be a `site` collection and a `site` global. In the admin, `Settings (one page, like Site settings)` on the [Content types screen](/admin/content-types#create-a-content-type) makes the same thing. A [schema file](/schema-files) holds globals beside collections, so `tachyon schema apply` makes them too.

## Read it

Nobody has saved it yet, and it already answers. Until a global is first saved, or with drafts on, first published, a read gives its defaults:

```sh run
curl -s localhost:3000/api/globals/site
```

```json
{"siteName": "My site"}
```

A global with no defaults reads `{}` until then. The exception is a `read` rule with a filter, or one that limits readers to the document's owner: there's nothing stored yet for it to match, so until the first save (with drafts on, the first publish), that read is a `404`.

Reads take the parameters a single document's read does: `depth`, `populate`, `select`, `format` and `draft`. [Menus and site settings with globals](/guides/globals-for-navigation) uses `populate` to read a menu with each page's title and URL filled in, in one request.

## Change it

`PATCH` changes only the fields you send. There's no `POST` and no `DELETE` on `/api/globals/{slug}`: the one document is made by the first save. Here drafts are on, so the change lands on the draft:

```sh run
curl -s -X PATCH localhost:3000/api/globals/site \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"siteName": "Harbour Notes", "tagline": "Notes from the build"}'
```

```json
{
  "createdAt": "2026-12-25T01:48:47.152755Z",
  "id": "01a2aae2-e838-7634-90e7-6e48de5b504b",
  "siteName": "Harbour Notes",
  "status": "draft",
  "tagline": "Notes from the build",
  "updatedAt": "2026-12-25T01:48:47.152755Z"
}
```

The document's `id` is the global's own ID, the one `GET /api/admin/collections/site` shows, which is how there can only be one.

Everyone else still reads the defaults, because nothing is published yet:

```sh run
curl -s localhost:3000/api/globals/site
```

```json
{"siteName": "My site"}
```

Publish it, and the draft goes live:

```sh run
curl -s -X POST localhost:3000/api/globals/site/publish \
  -H "authorization: Bearer $TOKEN" \
  | jq '{siteName, status}'
```

```json
{
  "siteName": "Harbour Notes",
  "status": "published"
}
```

Without drafts, every `PATCH` is live straight away. [Drafts and publishing](/drafts) covers the rest: `?draft=true` to read the draft, `unpublish`, and `skipUnchanged`.

## Who can read and change it

Anyone can read a global, signed in or not, unless an access rule says otherwise. Changing one needs a role whose `content` ability is `all`, which among the built-in roles means an Editor or an Admin. An Author can write their own posts, but the site's name is everyone's:

```sh run
curl -s -X PATCH localhost:3000/api/globals/site \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"tagline": "Ann was here"}'
```

```json
{
  "detail": "You don't have permission to do this.",
  "status": 403,
  "title": "Forbidden"
}
```

A global's `access` rules work as a collection's do, down to a single field. `read` and `update` are the ones that apply, along with `publish`, `readDrafts` and `readVersions` when drafts are on. `GET /api/globals/{slug}/access` tells the caller what they may do. [Access rules](/access-rules) has the details, and [Roles](/roles) the `content` ability.

## Everything else a global does

These work on a global as they do on a document, at the same path under `/api/globals/{slug}`:

| Route | Does | See |
|---|---|---|
| `GET`, `PATCH /api/globals/{slug}` | Read it, change it | Above |
| `POST …/publish`, `POST …/unpublish` | Publish the draft, or take the live copy down | [Drafts](/drafts) |
| `PUT`, `GET`, `DELETE …/schedule` | Publish or unpublish at a set time | [Scheduling](/scheduling) |
| `GET …/versions`, `GET …/versions/{vid}`, `POST …/versions/{vid}/restore`, `GET …/diff` | Past versions, compare any two, restore one | [Version history](/versions) |
| `POST …/preview`, `POST …/live-preview` | Preview the draft on your site | [Live preview](/live-preview) |
| `POST`, `GET`, `DELETE …/share`, `DELETE …/share/{id}` | Share links to the draft for people without an account | [Live preview](/live-preview#share-links) |
| `GET …/access` | What the caller may do with it | [Access rules](/access-rules) |

Rich text fields in a global take [Markdown](/markdown-input) on the way in, like any other.

## What a global can't do

The schema save refuses each of these with a `422` that says why:

- **Join fields.** `globals can't have join fields, since nothing links to a global`. A [relationship](/relationships) can't point at a global, so there'd be nothing to list.
- **`defaultPopulate`.** `globals are never populated, so they can't have one`, for the same reason.
- **Files.** `upload: only collections can hold files`. Keep images in an upload collection and link to them from the global with an `upload` field.
- **`"default": "$user.id"`.** It `names whoever creates the document, so it fits only a collection's own documents, not a global's or a user's`. See [Access rules](/access-rules).

And a few things aren't there for globals at all:

- **No trash.** You can't delete a global's document, so there's nothing to restore. [Trash](/trash) is for collections.
- **No list.** `/api/site` is a `404`; the address is always `/api/globals/site`.

Deleting the global itself, with everything it holds, is a schema change: `DELETE /api/admin/collections/{slug}`, confirmed, as in [Delete a collection or global](/content-types#delete-a-collection-or-global).

## Globals elsewhere

- **The admin** lists globals with no `admin.group` under `Settings` in the sidebar, by their `labels.singular`. Opening one goes straight to its edit screen. See [Find your way around](/admin#find-your-way-around).
- **Content as files.** `tachyon content push` reads globals from `content/globals/`, one file per global named by its slug, and `tachyon content pull --globals` writes them back. See [Content as files](/content-files).
- **The templates.** Each [admin template](/admin/templates) makes at least one global: a `site` global for settings, and in Business and Docs a menu as well.

The [Content types](/content-types#globals) page has the schema rules globals share with collections.
