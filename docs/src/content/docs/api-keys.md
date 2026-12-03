---
title: API keys
description: Make scoped API keys for websites and servers, and rotate or revoke them.
---

An API key lets a website, a build step or a server call TachyonCMS without a person signing in. A key acts as the user who made it, narrowed by its **scopes**: it can never do more than its owner's role and the [access rules](/access-rules) allow.

## Make a key

Keys are made from a signed-in session, never with another key, so a leaked key can't mint more. `POST /api/auth/keys` with a `name` and at least one scope:

```sh
curl -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name": "website", "scopes": ["posts:read"]}'
```

```json
{
  "createdAt": "2026-10-28T21:18:49.230955Z",
  "expiresAt": null,
  "id": "01a18461-438e-7037-aefb-b61210715c00",
  "key": "tcy_wwoe1gba_…",
  "lastUsedAt": null,
  "name": "website",
  "prefix": "wwoe1gba",
  "scopes": [
    "posts:read"
  ]
}
```

`key` is shown this once. TachyonCMS stores only a hash of it, so copy it now. A key looks like `tcy_<prefix>_<secret>`; the prefix tells your keys apart in lists and logs.

Add `expiresAt`, an RFC 3339 date-time in the future, for a key that stops working on its own:

```sh
curl -X POST localhost:3000/api/auth/keys \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name": "importer", "scopes": ["posts:write", "categories:read"], "expiresAt": "2027-01-31T00:00:00Z"}'
```

## Scopes

| Scope | Allows |
|---|---|
| `posts:read` | Reading one collection, here `posts`. |
| `posts:write` | Creating, changing and deleting in one collection, which includes reading it. Also drafts, versions, restoring and the trash, but not publishing. |
| `posts:publish` | Publishing, unpublishing and scheduling in one collection, and nothing else. See [Publish-only keys](#publish-only-keys). |
| `posts:read:drafts` | Reading one collection, drafts included, and nothing else. On `main`, arriving in the next release. See [Read-drafts keys](#read-drafts-keys). |
| `posts:share` | Reading one collection, drafts included, and minting and revoking its owner's share links there. On `main`, arriving in the next release. See [Share keys](#share-keys). |
| `*:read`, `*:write`, `*:publish` | The same, for every collection. On `main`, `*:read:drafts` and `*:share` too. |
| `admin` | Everything the owner can do: content types, users and roles too. Only an Admin, or a role with the `users` ability, can make an `admin` key. |

A scope that doesn't fit the pattern is refused, and the message names the scopes that exist:

```json
{
  "errors": [
    {
      "message": "`posts:delete` isn't a scope; use collection:read, collection:write, collection:publish (or * for every collection) or admin",
      "path": "scopes"
    }
  ],
  "requestId": "01a1aede-c9f6-77f7-af28-2f74008545e0",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

Before v0.3.0, the message left out `:publish`: ``use collection:read, collection:write, *:read, *:write or admin``. On `main`, it names `collection:read:drafts` and `collection:share` too: ``use collection:read, collection:read:drafts, collection:write, collection:publish, collection:share (or * for every collection) or admin``.

### Publish-only keys

Collections can have [drafts](/drafts), and `posts:write` doesn't cover publishing them. Publishing takes `posts:publish`, `*:publish` or `admin`. A deploy script that only ever presses the button is what `:publish` is for.

A `:publish` key can publish, unpublish and [schedule](/scheduling), and nothing more: no reading, no writing. It checks what it publishes with its owner's rights, so it publishes only drafts its owner could publish, and its answers hold only the document's `id`:

```sh
curl -X POST localhost:3000/api/posts/01a1aedc-09b8-700b-bf86-cf0980314258/publish \
  -H 'authorization: Bearer tcy_4s302uqf_…'
```

```json
{
  "id": "01a1aedc-09b8-700b-bf86-cf0980314258"
}
```

Asking the same key for the post's schedule gets `{"id"}` too, and `?draft=true` or a `PATCH` is a `403`.

### Read-drafts keys

On `main`, arriving in the next release. Your site's preview route has to read drafts, and `posts:write` can also change them. `posts:read:drafts`, or `*:read:drafts`, reads drafts as well as what's published, and nothing more. That covers what comes with a draft: `?draft=true` on lists and single reads, its files, its [schedule](/scheduling), and the [diff](/versions) between it and what's published. It can't write, publish, read versions, or do more than its owner, so a Viewer's key reads no drafts.

Give it to your site's server. A [preview token](/live-preview#let-your-site-read-the-draft) reads one draft for five minutes; this key reads every draft its owner can, for as long as it lasts.

### Share keys

On `main`, arriving in the next release. A script that sends drafts out for review needs to mint [share links](/live-preview#share-links), and nothing else. `posts:share`, or `*:share`, reads drafts as `read:drafts` does, and mints and revokes its owner's share links. It can't write, and it can't publish.

Its owner still needs the right to publish the document, so an Editor's key mints and an Author's gets the `403`. A `write` key can't share: a content-push key that leaks shouldn't be able to hand out week-long links, so give a script both scopes if it needs both. An `admin` key can.

A link a key mints ends with the key. Revoke, rotate or let the key expire and its links stop, and a key with a day left can't mint a link for a week. Changing the owner's email keeps the key, so it can mint again straight after, though the links it minted before have ended.

## Use a key

Send it as a bearer token:

```sh
curl -g 'localhost:3000/api/posts?limit=1&select[title]=true' \
  -H 'authorization: Bearer tcy_wwoe1gba_…'
```

Anything outside its scopes is a `403`, whatever the owner's role. Here the `posts:read` key tries to create a post:

```json
{
  "detail": "You don't have permission to do this.",
  "requestId": "01a18461-43d7-77d0-b70b-83bef957e0f7",
  "status": 403,
  "title": "Forbidden",
  "type": "about:blank"
}
```

### Links to users

A key needs a scope that covers `users` (`users:read`, `*:read` or `admin`) to see profiles. Without one, a link to a user stays a bare ID:

```sh
curl -g 'localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc?select[title]=true&select[author]=true' \
  -H 'authorization: Bearer tcy_wwoe1gba_…'
```

```json
{
  "author": "01a1845f-156e-7727-ab67-49704587395b",
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "title": "Shipping v0.1.0"
}
```

A filter through that link, such as `where[author.name][equals]=You`, is a `400` for the same key, as if `users` didn't exist. Before v0.3.0, it matched nothing.

## List your keys

`GET /api/auth/keys` lists the keys you made, without their secrets. `lastUsedAt` shows when each was last used:

```sh
curl localhost:3000/api/auth/keys -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "createdAt": "2026-10-28T21:18:49.250263Z",
      "expiresAt": "2027-01-31T00:00:00Z",
      "id": "01a18461-43a1-701e-a4c8-6670853af144",
      "lastUsedAt": null,
      "name": "importer",
      "prefix": "bd1bdk1x",
      "scopes": [
        "posts:write",
        "categories:read"
      ]
    },
    {
      "createdAt": "2026-10-28T21:18:49.230955Z",
      "expiresAt": null,
      "id": "01a18461-438e-7037-aefb-b61210715c00",
      "lastUsedAt": null,
      "name": "website",
      "prefix": "wwoe1gba",
      "scopes": [
        "posts:read"
      ]
    }
  ]
}
```

## Rotate a key

`POST /api/auth/keys/{id}/rotate` replaces a key with a new one that has the same name, scopes and expiry. The response shows the new key once, with a new `id` and `prefix`:

```sh
curl -X POST localhost:3000/api/auth/keys/01a18461-438e-7037-aefb-b61210715c00/rotate \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "createdAt": "2026-10-28T21:18:54.501289Z",
  "expiresAt": null,
  "id": "01a18461-5825-71b1-a8c5-a9cb18f289e6",
  "key": "tcy_ov2qkpkt_…",
  "lastUsedAt": null,
  "name": "website",
  "prefix": "ov2qkpkt",
  "scopes": [
    "posts:read"
  ]
}
```

The old key stops working straight away, so deploy the new one before you rotate, or expect a short gap. Anything the old key [scheduled](/scheduling#rotating-or-revoking-a-key-fails-its-schedules) fails when its time comes, so schedule it again with the new key:

```json
{
  "detail": "This API key isn't valid, or has expired or been revoked.",
  "requestId": "01a18461-707c-75ad-94f4-98233e666b6f",
  "status": 401,
  "title": "Unauthorized",
  "type": "about:blank"
}
```

## Revoke a key

`DELETE /api/auth/keys/{id}` revokes a key and answers `204`. Use the current `id`: after a rotation, that's the new one. Deleting a user revokes all of their keys. So does a new password, whether you change it or an Admin sets it. A revoked or expired key's schedules fail too, as after a rotation. On `main`, its share links end with it.
