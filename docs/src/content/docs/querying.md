---
title: Querying
description: Filter, sort and page through documents, and choose which fields come back.
---

`GET /api/{collection}` takes its options as query parameters. The examples here run against the `posts` collection from [Fields](/fields), plus a few more posts.

| Parameter | Does | Default |
|---|---|---|
| `where` | Filters documents. | none |
| `sort` | Orders them by a field. Prefix `-` for descending. | newest first |
| `limit` | Documents per page, up to 100. | 10 |
| `page` | Which page to return. | 1 |
| `after` | Continues from a `nextCursor`. | none |
| `count` | `true` adds `totalDocs`. | `false` |
| `select` | Returns only the fields you name. | every field |
| `depth`, `populate` | Fill in linked documents. See [Relationships](/relationships). One answer copies in [32 MiB at most](/relationships#how-big-an-answer-can-get). | `depth=1` |
| `joins` | Shapes join fields. See [Joins and virtual fields](/joins-and-virtual-fields). | on |
| `draft` | `true` reads drafts instead of what's published. See [Read drafts](#read-drafts). | `false` |

An unknown parameter is a `400`, so a typo can't silently return everything. The same goes for `POST`, `PATCH` and `DELETE` on documents, which v0.2.0 let through: they take no parameters, except `PATCH ?autosave=true` in a collection that [autosaves](/versions#autosave).

```json
{
  "detail": "unknown query parameter `filter`",
  "requestId": "01a18460-432c-76ad-9469-51f162519b54",
  "status": 400,
  "title": "Bad request",
  "type": "about:blank"
}
```

## Filter with `where`

A condition is `where[field][operator]=value`:

```sh
curl -g 'localhost:3000/api/posts?where[kind][equals]=note&select[title]=true&select[kind]=true'
```

```json
{
  "docs": [
    {
      "id": "01a18460-2e36-717f-b7a6-1104c8bd07c0",
      "kind": "note",
      "title": "A note on cursors"
    },
    {
      "id": "01a18460-2e13-7498-b01b-cacc0d6880ee",
      "kind": "note",
      "title": "Why Postgres"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

### Operators

| Operator | Matches | Works on |
|---|---|---|
| `equals`, `not_equals` | The exact value. | text, numbers, dates, checkboxes |
| `in`, `not_in` | Any of up to 100 comma-separated values: `where[kind][in]=article,note`. | text, numbers, dates |
| `gt`, `gte`, `lt`, `lte` | Greater or less than. | numbers, dates |
| `like` | Text that contains the value, ignoring case. | text |
| `contains` | A list that holds the value. | lists (`hasMany`, `multiple`) |
| `exists` | `true` when the field has a value, `false` when it doesn't. A list holding nothing, `[]`, counts as no value, and so does a stored `null`. | any field |
| `near` | Points by distance. See [Near a point](#near-a-point). | `point` |

"Text" covers every field stored as text: `text`, `textarea`, `email`, `url`, `select`, `radio`, `slug` and `code`. `id`, `createdAt` and `updatedAt` can be filtered too, though not with `like` or `exists`.

Before v0.7.0, `exists=true` also matched a list field holding `[]` or `null`, and so did a rich text or point field holding `null`. If you relied on that, such a query now returns fewer documents, and `exists=false` finds the documents whose list was cleared.

`createdAt` and `updatedAt` compare to the microsecond, as they're stored, so a value copied from a read finds its own document. Anything finer is cut off. In a URL, a raw `+` reads as a space, so send an offset like `+02:00` as `%2B02:00`. Forget, and the `400` says so: ``where[at][gt]: expected a date-time like 2026-10-12T09:30:00Z; if you sent this in a URL, a `+` there reads as a space, so write it as %2B``.

`like` finds the value anywhere in the text:

```sh
curl -g 'localhost:3000/api/posts?where[title][like]=note&select[title]=true'
```

```json
{
  "docs": [
    {
      "id": "01a18460-2e36-717f-b7a6-1104c8bd07c0",
      "title": "A note on cursors"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

`contains` looks inside a list:

```sh
curl -g 'localhost:3000/api/posts?where[tags][contains]=rust&select[title]=true&select[tags]=true'
```

```json
{
  "docs": [
    {
      "id": "01a18460-2e24-77e1-ae5a-a9f372117037",
      "tags": [
        "rust",
        "security"
      ],
      "title": "Access rules in SQL"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

An operator that doesn't fit the field is a `400` naming the parameter:

```json
{
  "detail": "where[kind][gt]: gt can't be used on this field",
  "requestId": "01a18460-4316-73ba-94e6-d3a5a7307070",
  "status": 400,
  "title": "Bad request",
  "type": "about:blank"
}
```

So is a field that doesn't exist:

```json
{
  "detail": "where[colour][equals]: unknown field `colour`",
  "requestId": "01a18460-4322-7565-b6c1-9e7a9b1737c3",
  "status": 400,
  "title": "Bad request",
  "type": "about:blank"
}
```

### Combine conditions

Several conditions in one `where` must all match. For "either", put numbered groups under `or`; `and` works the same way:

```sh
curl -g 'localhost:3000/api/posts?where[or][0][kind][equals]=note&where[or][1][publishedOn][gte]=2026-10-27&select[title]=true'
```

```json
{
  "docs": [
    {
      "id": "01a18460-2e36-717f-b7a6-1104c8bd07c0",
      "title": "A note on cursors"
    },
    {
      "id": "01a18460-2e13-7498-b01b-cacc0d6880ee",
      "title": "Why Postgres"
    },
    {
      "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
      "title": "Shipping v0.1.0"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

A filter can hold up to 50 conditions, nested up to 5 levels deep.

### Into groups, lists and links

Use a dotted path to reach a field in a group (`where[seo.title][like]=release`) or in every row of an array (`where[links.url][like]=github`). Through a relationship, the path continues into the linked document: `where[category.name][equals]=Releases`. See [Relationships](/relationships#filter-through-a-link).

### Near a point

`near` takes `longitude,latitude`, optionally followed by a maximum and a minimum distance in metres. Results come back nearest first. Here are the places within 5 km of Westminster:

```sh
curl -g 'localhost:3000/api/places?where[location][near]=-0.1246,51.5007,5000&select[name]=true'
```

```json
{
  "docs": [
    {
      "id": "01a18460-5b75-7571-b2b9-0d1e4e9c3092",
      "name": "Tate Modern"
    },
    {
      "id": "01a18460-5b82-74d8-94e8-3b935909d24c",
      "name": "British Museum"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Kew Gardens, about 12 km away, is left out. Page through `near` results with `page`, not `after`.

## Sort

`sort` takes one field; a leading `-` reverses it. Documents with no value for the field come last. Without `sort`, lists are newest first.

## Page through results

There are two ways to page.

**By page number.** `limit` sets the page size and `page` picks the page. Add `count=true` for the total:

```sh
curl -g 'localhost:3000/api/posts?sort=-publishedOn&limit=2&count=true&select[title]=true&select[publishedOn]=true'
```

```json
{
  "docs": [
    {
      "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
      "publishedOn": "2026-10-27",
      "title": "Shipping v0.1.0"
    },
    {
      "id": "01a18460-2e36-717f-b7a6-1104c8bd07c0",
      "publishedOn": "2026-10-25",
      "title": "A note on cursors"
    }
  ],
  "hasNextPage": true,
  "limit": 2,
  "nextCursor": "5b22323032362d31302d3235222c2230316131383436302d326533362d373137662d623761362d313130346338626430376330222c222d7075626c69736865644f6e225d",
  "page": 1,
  "totalDocs": 5
}
```

**By cursor.** Pass `nextCursor` back as `after`, with the same `sort`, to get the documents after the last one you saw. A cursor belongs to the sort it came from: send it with a different field, the other direction, or no `sort` at all, and you get a `400` ("after doesn't match this sort; start again without it"). Cursors stay correct when documents are added between requests, which page numbers can't promise:

```sh
curl -g 'localhost:3000/api/posts?sort=-publishedOn&limit=2&after=5b22323032362d31302d3235222c2230316131383436302d326533362d373137662d623761362d313130346338626430376330222c222d7075626c69736865644f6e225d&select[title]=true&select[publishedOn]=true'
```

```json
{
  "docs": [
    {
      "id": "01a18460-2e24-77e1-ae5a-a9f372117037",
      "publishedOn": "2026-10-24",
      "title": "Access rules in SQL"
    },
    {
      "id": "01a18460-2e13-7498-b01b-cacc0d6880ee",
      "publishedOn": "2026-10-20",
      "title": "Why Postgres"
    }
  ],
  "hasNextPage": true,
  "limit": 2,
  "nextCursor": "5b22323032362d31302d3230222c2230316131383436302d326531332d373439382d623031622d636163633064363838306565222c222d7075626c69736865644f6e225d"
}
```

Treat a cursor as opaque. `page` and `after` can't be combined.

## Choose the fields with `select`

`select[field]=true` returns only the fields you name, plus `id`. Every example on this page uses it to keep the responses short. For a field inside a group, nest the brackets: `select[seo][title]=true`.

To trim the documents a relationship fills in, use `populate`. See [Relationships](/relationships#trim-populated-documents).

## Read drafts

A collection with [drafts](/drafts) keeps a draft beside each published document. Lists and single reads stay on what's published unless you add `draft=true`:

```sh
curl -g 'localhost:3000/api/posts?draft=true&select[title]=true' -H "authorization: Bearer $ED_TOKEN"
```

Each document comes back as its draft where you may read the draft. New in v0.6.0, one whose draft you can't read comes back as its published copy, if you may read that, marked `"_draftHidden": true`; [Read drafts](/drafts#read-drafts-with-drafttrue) has an example. A `select` drops the mark, and `select[_draftHidden]=true` is a `400`, so leave `select` out when you need it. `where` and `sort` judge each row by the copy it came back as.

Everything else on this page works the same on drafts: `where`, `sort`, paging and `select`. Links inside a draft read as drafts where you may read them, and as what's published where you may not; [How links read inside a draft](/drafts#how-links-read-inside-a-draft) shows it.

`draft` takes `true` or `false`. It's a `400` on a collection without drafts, and a `403` (signed out, a `401`) without the right to read drafts. A site can also read one draft with a [preview token](/live-preview#let-your-site-read-the-draft) or a [share link](/live-preview#share-links), or every draft with a [`read:drafts` key](/api-keys#read-drafts-keys). In a collection with drafts, `select[publishedAt]=true` returns when each document went live; `publishedAt` can't be filtered or sorted on.

### Filter by state

New in v0.5.0. `_status` filters on where each document stands: `draft` (never published, or unpublished), `published` or `scheduled`. A published document whose draft has moved on is still `published`, and so is one with an update scheduled: only a draft with a publish scheduled is `scheduled`. Trashing a document cancels its schedule, so in the trash it reads as `draft`. Before v0.6.0, scheduling never made a document `scheduled`, so the filter and the admin's Scheduled tab found nothing ([#547](https://github.com/tachyon-cms/tachyoncms/issues/547)). Here are the posts that aren't live, counted:

```sh
curl -g 'localhost:3000/api/posts?draft=true&where[_status][in]=draft,scheduled&count=true&select[title]=true' \
  -H "authorization: Bearer $ED_TOKEN"
```

It takes `equals`, `not_equals` and `in`, and works inside `and` and `or` like any other condition. Without `draft=true` you only read what's published, so `where[_status][equals]=draft` finds nothing there. The admin's `All`, `Published`, `Drafts` and `Scheduled` tabs are this filter.

It's `_status`, with the underscore, because `status` can be one of your own fields in a schema saved before the name was reserved, and then `where[status]` filters on that field. Reads still give the state as `status`. Anything else is a `400` naming what's allowed:

- Another operator: ``where[_status][like]: `_status` takes equals, not_equals or in``.
- Another value: ``where[_status][equals]: `_status` is draft, published or scheduled``.
- A collection without drafts: `` `_status`: `users` has no drafts ``.
- Sorting: ``sort: `_status` can't be sorted``.
- An [access rule](/access-rules): `` `_status` can't be used in an access rule``.

Turning drafts off on a collection is refused while a join or a `filterOptions` elsewhere filters it on `_status`, naming each one, so those filters don't quietly stop matching.

## Filters and access

Filters never reveal what you can't read. A document an [access rule](/access-rules) hides from you isn't matched, even through a relationship, and filtering or sorting on a field you can't read is the `400` for an unknown field, as are `select` and `populate` on it (before v0.3.0, filtering or sorting on it was a `403`), and a filter into a collection you can't read is the `400` for one that doesn't exist.
