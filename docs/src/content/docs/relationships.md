---
title: Relationships
description: Link documents with relationship fields, get them back populated, and filter through the links.
---

A `relationship` field stores links to documents in other collections. Reads fill those links in with the linked documents, and filters can reach through them.

## Define a relationship

`relationTo` names the collection to link to:

```json
{"name": "author", "type": "relationship", "relationTo": "users"},
{"name": "category", "type": "relationship", "relationTo": "categories"}
```

Those are the two fields this page adds to the `posts` schema from [Fields](/fields), next to a new `categories` collection with a `name` and a `description`. The target collection has to exist when you save the schema, unless it's the collection itself.

| Option | Does |
|---|---|
| `relationTo` | The collection to link to, or a list of them. See [Links to several collections](#links-to-several-collections). |
| `hasMany` | Store a list of links instead of one. |
| `maxDepth` | Populate through this field at most this deep, whatever `depth` a request asks for. |
| `minRows`, `maxRows` | With `hasMany`, the fewest and most links. New in v0.4.0. See [Limit what a link may point at](#limit-what-a-link-may-point-at). |
| `filterOptions` | A `where` each linked document must match. New in v0.4.0. See [Limit what a link may point at](#limit-what-a-link-may-point-at). |

## Link documents

Send the linked document's ID:

```sh
curl -X PATCH localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"author": "01a1845f-156e-7727-ab67-49704587395b", "category": "01a18460-77f9-72da-853d-170e20399120"}'
```

An ID that doesn't match a document in the target collection is a `422`:

```json
{
  "errors": [
    {
      "message": "doesn't match any document in the related collection",
      "path": "category"
    }
  ],
  "requestId": "01a18466-e7b9-767f-a6b7-88cf376c132c",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

A link to a document you can't read gets the same answer, so a write can't be used to find hidden documents.

## Limit what a link may point at

New in v0.4.0. A relationship takes the three options an [`upload` field](/fields#upload) has, with the same rules and messages.

`filterOptions` is a [`where`](/querying#filter-with-where) each linked document must match. This `category` field takes only categories marked as sections:

```json
{"name": "category", "type": "relationship", "relationTo": "categories",
 "filterOptions": {"section": {"equals": true}}}
```

A link to a category that doesn't match is refused like a link to one that isn't there: a `422` with `doesn't match any document in the related collection`. The check runs when a document is saved, published or restored, so a draft can't slip a link past it on the way to being published. Links to `users` are checked against each user's published profile, whoever is asking.

With a list `relationTo`, one filter covers every collection in it, so it has to make sense for each of them. A field one of them lacks is a `422` when you save the schema, at `fields.category.filterOptions`, such as ``in pages: where[section][equals]: unknown field `section` ``. Anything other than an object is ``field `category`: filterOptions must be an object of conditions, like {"category": {"equals": "news"}}``.

You write the filter in the schema, so it's checked with the server's view, not the editor's. It can test a field the person saving can't read, as a join's `where` can, and whether their link is accepted then tells them whether the document matched. Keep filters to fields your editors may read.

Adding a filter, or tightening one, while documents already link to ones that don't fit doesn't change those documents. The [preview](/content-types#change-a-content-type) counts them as not validating, with examples, so the change waits for `"confirm": true`. Tightening `maxRows` or raising `minRows` over stored lists is counted the same way. Nothing stored is rewritten, but publishing one of those documents, or a write that sends the field, is refused until its links fit. A field renamed in the same change is read through its rename, so renaming a field and the filter that names it together counts nothing. Renaming or dropping a field while a filter in another collection still names it is a `422` that names both, such as ``this change would break posts: fields.category.filterOptions: …``.

With `hasMany`, `minRows` and `maxRows` set how few and how many links the field takes. Too few or too many is a `422`, ``must have at least 2 rows`` or ``must have at most 5 rows``. Without `hasMany`, either option is refused when you save: ``field `category`: minRows and maxRows only apply with hasMany``.

### List only what a link will take

New in v0.7.0. A picker that offers every category, then refuses half of them on save, wastes your editors' time. Add `linkedFrom={collection}.{field}` to a list of the collection the field links to, and the server ANDs that field's `filterOptions` into it. You don't send the filter. The server reads it from the schema, so your client has no copy to keep in step, and the filter is never sent to the caller.

With the `category` field above, and three categories of which two are sections:

```sh
curl -sg 'localhost:3000/api/categories?linkedFrom=posts.category&select[name]=true' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    { "id": "01a2aaef-cc98-73aa-b454-6f96361f8513", "name": "Reviews" },
    { "id": "01a2aaef-cc86-75fe-a8c5-073f0cba5c4c", "name": "News" }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

It works beside `where`, `sort`, `limit`, `page`, `after` and `count`, and a document in the answer is one a save of the link accepts. The admin's link and file pickers ask this way, so they offer only what the field takes.

- **The field.** A relationship or upload field of a collection or global that links to the collection you're listing. Inside a group, array or block, give its data path, with a block's slug as a step: `rows.author`, `layout.gallery.file`.
- **Who may ask.** Only someone who could save that link: who may read and create or update in the collection (read and update the global), who is shown the field, and whose field rules let them write the field and everything around it. Anyone else gets the same `400` as for a collection or field that doesn't exist, so the answer says nothing about what's hidden.
- **No filter.** A field without `filterOptions` adds nothing, and the list is what it would have been.
- **A filter that no longer fits.** One that matches nothing, such as a `_status` test on a collection whose drafts were turned off, lists nothing, since every link would be refused too.

A bad value is a `400`:

| Sent | `detail` |
|---|---|
| No dot | `` `linkedFrom` must be `collection.field`, such as `posts.author` `` |
| A collection that doesn't exist, or that you couldn't save the link in | `` `linkedFrom`: there's no collection or global `posts` `` |
| A field that isn't a link here, or that you can't write | `` `linkedFrom`: `posts` has no relationship or upload field `title` that links to `categories` `` |

## Populate with `depth`

`depth` says how many levels of links to fill in, from 0 to 5. The default is 1, so a plain read already includes the linked documents:

```sh
curl -g 'localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc?select[title]=true&select[author]=true&select[category]=true'
```

```json
{
  "author": {
    "createdAt": "2026-10-28T21:16:26.350191Z",
    "id": "01a1845f-156e-7727-ab67-49704587395b",
    "name": "You",
    "status": "published",
    "updatedAt": "2026-10-28T21:16:26.350191Z"
  },
  "category": {
    "createdAt": "2026-10-28T21:17:57.113567Z",
    "description": "What shipped and when.",
    "id": "01a18460-77f9-72da-853d-170e20399120",
    "name": "Releases",
    "status": "published",
    "updatedAt": "2026-10-28T21:17:57.113567Z"
  },
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "title": "Shipping v0.1.0"
}
```

`depth=0` returns the IDs as stored:

```sh
curl -g 'localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc?depth=0&select[title]=true&select[author]=true&select[category]=true'
```

```json
{
  "author": "01a1845f-156e-7727-ab67-49704587395b",
  "category": "01a18460-77f9-72da-853d-170e20399120",
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "title": "Shipping v0.1.0"
}
```

A link to a document the caller can't read stays a bare ID at any depth.

### Linking to users

A link to `users` populates the person's profile: `name` and any profile fields you've added. Email, role and password never appear. To keep a profile field out of populated links, give it a [field rule](/access-rules#field-rules). An [API key](/api-keys) also needs a scope that covers `users`, or the link stays a bare ID.

## How big an answer can get

New in v0.4.0. Every link gets its own copy of what it points at, and so does every joined document, every [virtual field's](/joins-and-virtual-fields) value and every title or URL [rich text](/rich-text) shows for a link. A thousand links to one 200 KB document would be 200 MB. So one answer copies in 32 MiB at most, counted as the format writes it: an `&` in HTML is the five bytes of `&amp;`. Every copy counts, including the ones inside a deeper level's copies, so a deep answer can be refused while still under 32 MiB itself.

Past that, a read is a `400`:

```text
the answer would be over 32 MiB with its links, joins and virtual fields filled in; ask for a lower `depth`, fewer fields with `select` or `populate`, or `joins=false`
```

A write is saved either way. Its answer comes back as a `depth=0` read shows it, with links and join fields as IDs. If its virtual fields alone are over, they and its join fields are left out of the answer too. The same budget holds a [live preview](/live-preview#show-unsaved-changes).

## Trim populated documents

`populate[collection][field]=true` picks the fields that come back for every populated document from that collection. It works like [`select`](/querying#choose-the-fields-with-select), one collection at a time:

```sh
curl -g 'localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc?select[title]=true&select[category]=true&populate[categories][name]=true'
```

```json
{
  "category": {
    "id": "01a18460-77f9-72da-853d-170e20399120",
    "name": "Releases"
  },
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "title": "Shipping v0.1.0"
}
```

To set that trim once for every request, give the linked collection a `defaultPopulate` in its schema. With `"defaultPopulate": {"name": true}` on `categories`, the same read without `populate` returns:

```json
{
  "category": {
    "id": "01a18460-77f9-72da-853d-170e20399120",
    "name": "Releases"
  },
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "title": "Shipping v0.1.0"
}
```

A `populate` in the request takes the place of the default.

## Links to several collections

Give `relationTo` a list and each link names its collection. This field links a post to other posts and to places:

```json
{"name": "related", "type": "relationship", "relationTo": ["posts", "places"], "hasMany": true}
```

Send each link as `relationTo` and `value`:

```sh
curl -X PATCH localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"related": [
        {"relationTo": "posts", "value": "01a18460-2e24-77e1-ae5a-a9f372117037"},
        {"relationTo": "places", "value": "01a18460-5b75-7571-b2b9-0d1e4e9c3092"}
      ]}'
```

Reads keep the same shape, with `value` populated:

```sh
curl -g 'localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc?select[title]=true&select[related]=true&populate[posts][title]=true&populate[places][name]=true' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "related": [
    {
      "relationTo": "posts",
      "value": {
        "id": "01a18460-2e24-77e1-ae5a-a9f372117037",
        "title": "Access rules in SQL"
      }
    },
    {
      "relationTo": "places",
      "value": {
        "id": "01a18460-5b75-7571-b2b9-0d1e4e9c3092",
        "name": "Tate Modern"
      }
    }
  ],
  "title": "Shipping v0.1.0"
}
```

Ask for the same post without signing in, after the [access rules](/access-rules) example has hidden unpublished posts, and the linked post that isn't published stays a bare ID:

```json
{
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "related": [
    {
      "relationTo": "posts",
      "value": "01a18460-2e24-77e1-ae5a-a9f372117037"
    },
    {
      "relationTo": "places",
      "value": {
        "id": "01a18460-5b75-7571-b2b9-0d1e4e9c3092",
        "name": "Tate Modern"
      }
    }
  ],
  "title": "Shipping v0.1.0"
}
```

## Filter through a link

A dotted path in `where` continues into the linked document:

```sh
curl -g 'localhost:3000/api/posts?where[category.name][equals]=Releases&select[title]=true'
```

```json
{
  "docs": [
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

A path can pass through up to three relationships. Documents the caller can't read never match, so a filter can't be used to probe hidden documents.

## What links here

`GET /api/{collection}/{id}/references` lists the documents that link to one:

```sh
curl localhost:3000/api/categories/01a18460-77f9-72da-853d-170e20399120/references
```

```json
{
  "docs": [
    {
      "collection": "posts",
      "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
      "path": "category"
    }
  ]
}
```

The list comes in pages, like any other list. You get 10 links unless you send `limit` (up to 100), `page` picks the page, and the response adds `limit`, `page` and `hasNextPage`. A popular category can have thousands of posts linking to it, and v0.2.0 sent every one in a single response. If your code reads the whole list today, loop on `page` until `hasNextPage` is `false`.

A document that others link to can't be deleted until those links are removed:

```sh
curl -X DELETE localhost:3000/api/categories/01a18460-77f9-72da-853d-170e20399120 \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "detail": "1 other document links to this one; remove that link first",
  "requestId": "01a18460-8fc3-71d9-9a26-4b819c36f90c",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

Only an Admin whose credential isn't narrowed by key scopes sees the count. Everyone else is told only that other documents link to it.

To show linked documents on every read instead, use a [join field](/joins-and-virtual-fields#join-fields).
