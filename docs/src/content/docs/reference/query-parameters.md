---
title: Query parameters
description: Every query parameter the TachyonCMS v0.7.0 API takes, on which routes, with its default, its limits and the error a bad value gets.
---

Every parameter a route takes, with its default, its limits and what a bad value gets back. [Querying](/querying) explains filtering and paging with worked examples; this page is for looking things up.

Three rules hold everywhere:

- **Unknown parameters are refused**, with a `400` naming them, so a typo can't be silently ignored. Each route's list is in [Which routes take what](#which-routes-take-what).
- **There's no list syntax.** Send a parameter twice and you get ``conflicting parameter `limit` ``. Where a parameter takes several values, as `in` does, they're one comma-separated value.
- **Square brackets nest.** `where[author.name][equals]=Ann` is a filter on `author.name`. In curl, add `-g` so it doesn't read the brackets as a pattern.

At most 100 parameters fit in one request, nested at most 16 brackets deep.

## Try them

The examples below run, in order, against a fresh server. This sets one up: an Admin, an `authors` collection with a join that lists each author's posts, and five posts by Ann priced 5 to 25. Setup needs the server's one-time token, so set `$SETUP_TOKEN` first, as [Install](/install#get-the-setup-token) shows:

```sh run
curl -s -X POST localhost:3000/api/setup -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}' > /dev/null
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": true}' | jq -r .token)
export TOKEN
api() { curl -s --fail-with-body -X "$1" "localhost:3000/api/$2" -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d "$3" > /dev/null; }
api POST admin/collections '{"slug": "authors", "fields": [{"name": "name", "type": "text", "required": true}]}'
api POST admin/collections '{"slug": "posts", "fields": [
  {"name": "title", "type": "text", "required": true}, {"name": "price", "type": "number"},
  {"name": "author", "type": "relationship", "relationTo": "authors"}, {"name": "body", "type": "richText"}]}'
# A join needs the collection it lists to exist, so it's added once posts does.
api PUT admin/collections/authors '{"schema": {"slug": "authors", "fields": [
  {"name": "name", "type": "text", "required": true},
  {"name": "posts", "type": "join", "collection": "posts", "on": "author"}]}}'
ANN=$(curl -s -X POST localhost:3000/api/authors -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"name": "Ann"}' | jq -r .id)
export ANN
for n in 1 2 3 4 5; do
  api POST posts "{\"title\": \"Post $n\", \"price\": $((n * 5)), \"author\": \"$ANN\",
    \"body\": {\"format\": \"markdown\", \"value\": \"Post **$n**.\"}}"
done
```

## Paging

### `limit`

How many documents a page holds. **Default** 10. **Range** 1 to 100; above 100 is quietly cut to 100, below 1 is ``limit must be at least 1``, and anything but a whole number is `limit must be a whole number`.

### `page`

Which page, counting from 1. **Default** 1. Below 1 is `page must be at least 1`. Can't be sent with `after`.

### `after`

A cursor: the `nextCursor` of the page before. Cursors don't shift when documents are added in front of you, as page numbers do, so use them to walk a whole collection. Treat the value as opaque.

- With `page` as well: `use either page or after, not both`.
- A value that isn't a cursor: `after isn't a valid cursor`.
- A cursor made under a different `sort`: `after doesn't match this sort; start again without it`.

```sh run
curl -sg 'localhost:3000/api/posts?limit=2&select[title]=true'
```

```json
{
  "docs": [
    { "id": "01a24823-905a-70bb-98eb-0a933c81824a", "title": "Post 5" },
    { "id": "01a24823-904e-760d-81f8-cfd1e3de135e", "title": "Post 4" }
  ],
  "hasNextPage": true,
  "limit": 2,
  "page": 1
}
```

That answer also holds `nextCursor`, a long hex string, left out above. Pass it back as `after`:

```sh run
CURSOR=$(curl -sg 'localhost:3000/api/posts?limit=2&select[title]=true' | jq -r .nextCursor)
curl -sg "localhost:3000/api/posts?limit=2&select[title]=true&after=$CURSOR"
```

```json
{
  "docs": [
    { "id": "01a24823-903d-76b7-b698-1021d5127c2e", "title": "Post 3" },
    { "id": "01a24823-9028-7469-8d6a-9f05b403b19a", "title": "Post 2" }
  ],
  "hasNextPage": true,
  "limit": 2
}
```

A page fetched with `after` has no `page` in its answer.

### `count`

`true` adds `totalDocs`, the number of documents that match, at the cost of one more query. **Default** `false`.

```sh run
curl -sg 'localhost:3000/api/posts?limit=2&page=3&count=true&select[title]=true'
```

```json
{
  "docs": [{ "id": "01a24823-9019-752b-bbb7-2abf734bb4dc", "title": "Post 1" }],
  "hasNextPage": false,
  "limit": 2,
  "page": 3,
  "totalDocs": 5
}
```

### What a list answers

| Key | When |
|---|---|
| `docs` | Always. |
| `limit` | Always: the limit used, after any cut to 100. |
| `hasNextPage` | Always. |
| `page` | Unless the request used `after`. |
| `nextCursor` | When there's another page, unless the list is ordered by distance (`near`). Page-number requests get one too, so you can switch to cursors at any point. |
| `totalDocs` | Only with `count=true`. |

## Filtering and sorting

### `where`

`where[field][operator]=value`. Several conditions are all required; `where[or][0][…]` and `where[and][0][…]` group them. A dotted path reaches into groups, lists and blocks (`seo.title`, `links.url`), and through relationships (`author.name`). Every error message starts with the parameter at fault, such as `where[price][gt]: expected a number`.

| Operator | Value |
|---|---|
| `equals`, `not_equals` | One value. |
| `in`, `not_in` | Up to 100 comma-separated values. |
| `gt`, `gte`, `lt`, `lte` | A number or a date. |
| `like` | Text that appears anywhere in the value, in any case. |
| `contains` | One value that a list (`hasMany`) holds. |
| `exists` | `true` or `false`. |
| `near` | `longitude,latitude[,maxDistance[,minDistance]]`, in meters, on a `point` field. |

[Filters](/reference/filters) has which operators each field type takes. Limits:

| Limit | Error |
|---|---|
| 50 conditions in all | `too many conditions (max 50)` |
| `and` and `or` nested 5 deep | `is nested too deeply` |
| 3 relationships in one path | `` `{path}` reaches through too many relationships (3 at most) `` |
| 3 nested lists in one path | `` `{path}` reaches into too many nested lists (3 at most) `` |

`id`, `createdAt` and `updatedAt` can be filtered on as well as your fields. `status` can't. New in v0.5.0, `_status` can, on a collection with drafts: `draft`, `published` or `scheduled`, with `equals`, `not_equals` and `in`. See [Filter by state](/querying#filter-by-state). A field the caller can't read is reported as unknown, the same as one that doesn't exist.

```sh run
curl -sg 'localhost:3000/api/posts?where[price][gte]=15&where[author.name][equals]=Ann&sort=price&select[title]=true&select[price]=true'
```

```json
{
  "docs": [
    { "id": "01a24823-903d-76b7-b698-1021d5127c2e", "price": 15, "title": "Post 3" },
    { "id": "01a24823-904e-760d-81f8-cfd1e3de135e", "price": 20, "title": "Post 4" },
    { "id": "01a24823-905a-70bb-98eb-0a933c81824a", "price": 25, "title": "Post 5" }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Either of two conditions, cheapest last:

```sh run
curl -sg 'localhost:3000/api/posts?where[or][0][price][lt]=10&where[or][1][title][like]=post%205&sort=-price&select[title]=true'
```

```json
{
  "docs": [
    { "id": "01a24823-905a-70bb-98eb-0a933c81824a", "title": "Post 5" },
    { "id": "01a24823-9019-752b-bbb7-2abf734bb4dc", "title": "Post 1" }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Dates are `2026-10-12T09:30:00Z`, or `2026-10-12` on a date-only field. A `+` in a URL reads as a space, so write a time-zone offset as `%2B01:00`.

### `sort`

One field, ascending, or descending with a `-` in front: `sort=price`, `sort=-createdAt`. **Default** newest first. Documents with no value sort last either way, and ties fall back to newest first.

You can sort by `id`, `createdAt`, `updatedAt` and any field holding one value, including inside groups (`sort=seo.title`). Not by more than one field (`sorting by more than one field isn't supported yet`), and not by a list, rich text, a point, a join, a virtual field or a path through a relationship; each has its own message.

### `near`

Not a parameter of its own but an operator: `where[location][near]=-0.1276,51.5072,5000` finds documents within 5 km of that point. With no `sort`, results come nearest first, and you page with `page`: `after` is refused (`results near a point are ordered by distance; page through them with page, not after`) and there's no `nextCursor`. Add a `sort` and `near` only filters. It can't reach through a relationship or into a list.

### `linkedFrom`

New in v0.7.0. `linkedFrom=posts.category` on a list of the collection that `posts.category` links to ANDs that field's `filterOptions` into the list, so it holds only documents a save of the link accepts. A field inside a group, array or block is named by its data path, with a block's slug as a step: `layout.gallery.file`. It goes with every other list parameter.

Only someone who could save the link may ask. Anyone else gets the `400` a collection or field that doesn't exist gets, such as `` `linkedFrom`: there's no collection or global `posts` ``. A field without `filterOptions` changes nothing. See [List only what a link will take](/relationships#list-only-what-a-link-will-take) for an example and every message.

## Shaping the answer

### `select`

Which fields come back. `select[title]=true` returns only those named, plus `id`; `select[body]=false` returns everything but those named. Use `true` or `false` throughout, not both (`select: use either true or false throughout, not both`). It nests into groups, lists and blocks: `select[seo][title]=true`. Inside blocks, `id` and `blockType` always come back.

You can name your fields and `id`, `createdAt`, `updatedAt` and `status`, plus `publishedAt` where drafts are on. A join field left out isn't filled, which saves its query.

```sh run
curl -sg 'localhost:3000/api/posts?limit=1&select[body]=false&select[author]=false'
```

```json
{
  "docs": [
    {
      "createdAt": "2026-12-05T21:36:59.994654Z",
      "id": "01a24823-905a-70bb-98eb-0a933c81824a",
      "price": 25,
      "status": "published",
      "title": "Post 5",
      "updatedAt": "2026-12-05T21:36:59.994654Z"
    }
  ],
  "hasNextPage": true,
  "limit": 1,
  "page": 1
}
```

### `depth`

How many levels of relationships are filled in with the documents they point at. **Default** 1. **Range** 0 to 5, else `depth must be between 0 and 5`. At `0`, links are IDs. A relationship's own `maxDepth` stops it going deeper, whatever a request asks for.

```sh run
curl -sg 'localhost:3000/api/posts?limit=1&depth=0&select[author]=true'
```

```json
{
  "docs": [{ "author": "01a24823-900d-7284-b54b-e9b8429084fa", "id": "01a24823-905a-70bb-98eb-0a933c81824a" }],
  "hasNextPage": true,
  "limit": 1,
  "page": 1
}
```

### `populate`

`select` for the documents links fill in, by their collection: `populate[authors][name]=true` trims every populated author to its name. It takes the same `true` and `false` rules as `select`, and doesn't change `depth`. An unknown or unreadable collection is `populate[{slug}]: no such collection`. A collection's `defaultPopulate` sets the same trim once in the schema.

```sh run
curl -sg 'localhost:3000/api/posts?limit=1&select[title]=true&select[author]=true&populate[authors][name]=true'
```

```json
{
  "docs": [
    {
      "author": { "id": "01a24823-900d-7284-b54b-e9b8429084fa", "name": "Ann" },
      "id": "01a24823-905a-70bb-98eb-0a933c81824a",
      "title": "Post 5"
    }
  ],
  "hasNextPage": true,
  "limit": 1,
  "page": 1
}
```

### `joins`

Join fields are filled on every read unless you say otherwise. `joins=false` leaves them all out. `joins[field][option]=value` sets one join field's paging, per request; a join inside a group goes by its path, `joins[meta.recent]` or `joins[meta][recent]`.

| Option | Takes |
|---|---|
| `limit` | 1 to 100. Default: the join field's `defaultLimit`, which is 10 unless the schema says otherwise. |
| `page` | 1 or more. |
| `sort` | As [`sort`](#sort), on the joined collection. Default: the join field's `sort`, else newest first. |
| `where` | As [`where`](#where), on the joined collection, except `near`. |
| `count` | `true` adds `totalDocs` to the join. |

One join field loads at most 1,000 documents for a whole page of results, so on a page of 100, each document's join gets up to 10. `hasNextPage` tells you there are more.

```sh run
curl -sg 'localhost:3000/api/authors?select[name]=true&select[posts]=true&joins[posts][limit]=2&joins[posts][sort]=title&joins[posts][count]=true&populate[posts][title]=true'
```

```json
{
  "docs": [
    {
      "id": "01a24823-900d-7284-b54b-e9b8429084fa",
      "name": "Ann",
      "posts": {
        "docs": [
          { "id": "01a24823-9019-752b-bbb7-2abf734bb4dc", "title": "Post 1" },
          { "id": "01a24823-9028-7469-8d6a-9f05b403b19a", "title": "Post 2" }
        ],
        "hasNextPage": true,
        "totalDocs": 5
      }
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

### `format`

How rich text fields come back: `json` (the default), `html`, `markdown` or `text`. Anything else is `format must be json, html, markdown or text`. See [Rich text](/rich-text).

```sh run
curl -sg 'localhost:3000/api/posts?limit=1&select[body]=true&format=html'
```

```json
{
  "docs": [{ "body": "<p>Post <strong>5</strong>.</p>", "id": "01a24823-905a-70bb-98eb-0a933c81824a" }],
  "hasNextPage": true,
  "limit": 1,
  "page": 1
}
```

### The 32 MiB cap

Every populated link, joined document and virtual value is a copy, and one answer copies in at most 32 MiB, counting copies inside copies. Past that, a read is a `400`: ``the answer would be over 32 MiB with its links, joins and virtual fields filled in; ask for a lower `depth`, fewer fields with `select` or `populate`, or `joins=false` ``.

## Drafts

### `draft`

`draft=true` reads the draft copy instead of the published one, on a collection or global with [drafts](/drafts) on. **Default** `false`.

- On a collection without drafts: `` `draft`: `posts` has no drafts `` (`400`).
- Signed out: `401`. Signed in without the right to read drafts: `` `draft`: you don't have permission to read the drafts of `posts` `` (`403`).

## On writes

Writes take a few parameters of their own, and no others.

| Parameter | On | Does |
|---|---|---|
| `wait` | `POST /api/{collection}`, `PATCH /api/{collection}/{id}` | `true` holds the answer until an upload's image sizes are made, for up to `[uploads] timeout` when signed in. See [Uploads](/uploads). |
| `autosave` | `PATCH` on a document or global | `true` saves the draft as an [autosave](/versions#autosave), on a collection with autosave on. |
| `skipUnchanged` | `PATCH` on a document or global | `true`: an update that would change nothing writes nothing and records no version. |
| `moveContentsTo` | `DELETE` on a folder | `root` or a folder's ID: where the deleted folder's contents go. A bad value is a `422`. |

## Which routes take what

| Route | Takes |
|---|---|
| `GET /api/{collection}`, `GET /api/users` | `limit`, `page`, `after`, `count`, `where`, `sort`, `select`, `populate`, `joins`, `depth`, `format`, `draft`, and from v0.7.0 `linkedFrom` |
| `GET /api/{collection}/{id}`, `GET /api/users/{id}`, `GET /api/globals/{slug}` | `select`, `populate`, `joins`, `depth`, `format`, `draft` |
| `GET /api/{collection}/trash` | `limit`, `page`, `count`, `where`, `sort`, `select`. `sort` also takes `deletedAt`; the default is most recently deleted first. No cursors |
| `GET …/versions`, `GET …/references` | `limit`, `page` |
| `GET …/diff` | `from` and `to`, both required: a version ID, `draft` or `published` |
| `GET /api/{collection}/file/{filename}` | `draft`, and `id` where the collection sets `filenameCompoundIndex` |
| Share link lists | `limit` (1 to 200, default 100) and `page` |
| `POST /api/{collection}` | `wait` |
| `PATCH /api/{collection}/{id}` | `wait`, `autosave`, `skipUnchanged` |
| `PATCH /api/globals/{slug}` | `autosave`, `skipUnchanged` |

Many routes not listed take no parameters and still check: deleting a document, the preview routes, schedules, share links, the trash's restore and delete, and the version and publish routes all refuse any parameter with the same `400`. Sign-in, users' writes and `/api/admin/*` are different. They read no query string at all, so anything sent there is ignored.

```sh run
curl -sg 'localhost:3000/api/posts?search=tea'
```

```json
{
  "detail": "unknown query parameter `search`",
  "requestId": "01a24823-90e6-73f0-bdf3-2aeea3c18ad5",
  "status": 400,
  "title": "Bad request",
  "type": "about:blank"
}
```

There's no full-text search in v0.7.0. `where[title][like]=tea` finds `tea` anywhere in a title, in any case.
