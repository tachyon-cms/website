---
title: Users and roles API
description: "The user and role endpoints in TachyonCMS v0.6.0: list, create, read, update and delete users, and create, replace and delete the roles they hold."
sidebar:
  label: Users and roles
---

Part of the [HTTP API](/reference/http-api) reference. [Requests and responses](/reference/http-api#requests-and-responses) covers what every endpoint shares, and [Who can call what](/reference/http-api#who-can-call-what) explains the **Who** rows.

## Users

A user is an account (email, role, password) plus a profile document in the built-in `users` collection. See [Manage users](/roles#manage-users).

### `GET /api/users`

Lists users, with each one's email and role added to their profile.

| | |
|---|---|
| Who | `users` ability |
| Query | The [list parameters](/reference/http-api/documents#get-apicollection) of any collection |
| Returns | `200` and a page of users, shaped like any list |
| Errors | `400` a bad parameter; `401`; `403` |

```sh
curl -g 'localhost:3000/api/users?select[name]=true' -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "email": "ann@example.com",
      "id": "01a18491-0224-77b7-b789-10e9e8eb6fd8",
      "name": "Ann",
      "role": "author"
    },
    {
      "email": "ada@example.com",
      "id": "01a18491-00f3-720f-af03-776242b88d3c",
      "name": "Ada",
      "role": "admin"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

### `POST /api/users`

Creates a user. The body mixes account keys with the profile's fields.

| | |
|---|---|
| Who | `users` ability |
| Returns | `201` and the user |
| Errors | `401`; `403` (including a field rule refusing a profile field, a role [out of the caller's reach](/roles#what-a-user-manager-cant-do), or a profile field an access rule reads set to a value the caller doesn't hold); `409` the email is taken (`code` `email_taken`, new in v0.7.0), or an `id` that's taken; `422` a bad email, password, role or profile field |

| Field | Type | Default | Description |
|---|---|---|---|
| `email` | string | none | Required. An address with a control, bidirectional or invisible character, `<`, `>` or `"` is refused. |
| `password` | string | none | Required. 12 to 256 characters, not known from a data breach, and not one character repeated or the account's email. |
| `role` | string | `viewer` | A role slug that exists. |
| `id` | string | none | New in v0.4.0: the user's ID, a UUID, kept only where [`allow_id_on_create`](/reference/config#top-level-keys) is on and ignored otherwise. Taken IDs are a `409`, as for [a document](/reference/http-api/documents#choosing-the-id). |
| Profile fields | | | The fields of the `users` collection. `name` is required. A `richText` field may be sent as [Markdown](/markdown-input), `{"format": "markdown", "value": "…"}`. |

```sh
curl -X POST localhost:3000/api/users \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"email": "ann@example.com", "password": "violet-orbit-lantern-42-ann", "name": "Ann", "role": "author"}'
```

```json
{
  "createdAt": "2026-10-28T22:10:58.212141Z",
  "email": "ann@example.com",
  "id": "01a18491-0224-77b7-b789-10e9e8eb6fd8",
  "name": "Ann",
  "role": "author",
  "status": "published",
  "updatedAt": "2026-10-28T22:10:58.212141Z"
}
```

### `GET /api/users/{id}`

Reads one user, with email and role.

| | |
|---|---|
| Who | Signed in as that user, or `users` ability |
| Query | `depth`, `select`, `populate`, `joins` and `format`, as for [`GET /api/{collection}/{id}`](/reference/http-api/documents#get-apicollectionid). Any other parameter is a `400`. Before v0.4.0, `format` only. |
| Returns | `200` and the user |
| Errors | `400`; `401`; `403 You can only see and change your own account.`; `404` |

```sh
curl localhost:3000/api/users/01a18491-0224-77b7-b789-10e9e8eb6fd8 -H "authorization: Bearer $TOKEN"
```

The response has the same shape as [`POST /api/users`](#post-apiusers).

This read populates relationships to depth 1 when you send no parameters, as every other single read does; before v0.4.0 it returned IDs. Send `?depth=0` to keep IDs. [`GET /api/auth/me`](/reference/http-api/auth#get-apiauthme) and the user that `POST` and `PATCH` return are unchanged.

### `PATCH /api/users/{id}`

Changes a user's profile fields and account. Profile fields merge like a document [`PATCH`](/reference/http-api/documents#patch-apicollectionid). Everything is checked before anything is saved.

| | |
|---|---|
| Who | Signed in as that user, or `users` ability |
| Headers | `Tachyon-If-Updated-At`, new in v0.5.0: the user's `updatedAt` you last read. If the account changed since, nothing is written. A user's `updatedAt` also moves when only their role, email or password changes. See [Save only what you read](/drafts#save-only-what-you-read). |
| Returns | `200` and the user |
| Errors | `400` a `Tachyon-If-Updated-At` that isn't RFC 3339; `401`; `403` another user's account, a role or password change without the `users` ability, an email change with a missing or wrong `currentPassword` (`code` `current_password`, new in v0.7.0), or a field rule; an account or role [out of the caller's reach](/roles#what-a-user-manager-cant-do), a change to the caller's own role, or a profile field an access rule reads set to a value the caller doesn't hold; `404`; `409` the email can't be used (`code` `email_taken`, new in v0.7.0), the last Admin would lose the role, or `This document changed since you read it.` (`code` `stale`); `422` |

| Field | Type | Default | Description |
|---|---|---|---|
| `email` | string | unchanged | A new email. Changing your own also needs `currentPassword`. A new email ends the user's sessions, except the one making the change, and a wrong `currentPassword` counts towards the [lockout](/sign-in#wrong-passwords-and-lockout), so an address with too many wrong passwords gets a `429`. The same characters are refused as for [`POST /api/users`](#post-apiusers). |
| `currentPassword` | string | none | Your password, to confirm an email change. Not checked for a caller with the `users` ability. While the account is locked out, even the right password is refused with the same `403`. |
| `role` | string | unchanged | A role slug. Needs the `users` ability. |
| `password` | string | unchanged | A new password. Needs the `users` ability, and ends the user's other sessions. It also revokes all of their API keys. Change your own with [`POST /api/auth/password`](/reference/http-api/auth#post-apiauthpassword). |
| Profile fields | | unchanged | Fields of the `users` collection. `null` clears one. A `richText` field may be sent as [Markdown](/markdown-input), `{"format": "markdown", "value": "…"}`. |

```sh
curl -X PATCH localhost:3000/api/users/01a18491-0224-77b7-b789-10e9e8eb6fd8 \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"role": "editor"}'
```

```json
{
  "createdAt": "2026-10-28T22:10:58.212141Z",
  "email": "ann@example.com",
  "id": "01a18491-0224-77b7-b789-10e9e8eb6fd8",
  "name": "Ann",
  "role": "editor",
  "status": "published",
  "updatedAt": "2026-10-28T22:10:58.212141Z"
}
```

### `DELETE /api/users/{id}`

Deletes a user and ends their sessions, API keys, preview tokens and share links.

From v0.7.0 it also wipes their login: the email and the password hash are replaced, so nobody can sign in as them again and the address is free for a new account straight away. Nothing of the old login is kept, so a deletion can't be undone. Before v0.7.0 a deleted user's address stayed taken for good; upgrading wipes the logins of users deleted before it.

| | |
|---|---|
| Who | `users` ability |
| Returns | `204` |
| Errors | `401`; `403`, including an account [out of the caller's reach](/roles#what-a-user-manager-cant-do); `404`; `409` the last Admin, or other documents link to the user (`code` `linked`, new in v0.7.0) |

Only an Admin whose credential isn't narrowed by key scopes is told how many documents link to the user: `2 other documents link to this one; remove those links first`. Anyone else gets `Other documents link to this one; remove those links first`, since they may not be able to read them all.

```sh
curl -X DELETE localhost:3000/api/users/01a18491-0224-77b7-b789-10e9e8eb6fd8 \
  -H "authorization: Bearer $TOKEN"
```

### `GET /api/users/access`

New in v0.6.0. [`GET /api/{collection}/access`](/reference/http-api/documents#get-apicollectionaccess) for accounts: what the caller may do with each of up to 100 accounts, judged as `GET /api/users/{id}/access` judges one. It has a route of its own so `access` isn't read as an account id.

| | |
|---|---|
| Who | Anyone `/api/access` lists `users` for, signed out included. |
| Query | `ids`: account ids, comma-separated. Malformed ids are dropped and repeats are answered once, then at most 100 may remain. An empty `ids=` answers `{}`. |
| Returns | `200` and an object keyed by id, each value the same keys as the `users` entry in `/api/access` |
| Errors | `400` no `ids` parameter, or more than 100 different ids; `401`; `404` `/api/access` leaves out `users` for the caller, as it does for a key whose scopes don't reach `users`, such as `notes:read`; `405` any method but `GET` |

An account is in the answer only where the caller can read it, as [`GET /api/users/{id}`](#get-apiusersid) judges:

- An Admin, or an Admin's key with the `admin` scope, gets every account asked about.
- An Editor, Author or Viewer gets their own account alone, with `read` and `update` `true` and `create` and `delete` `false`.
- Signed out, or with a key without the `admin` scope, the answer is `{}`.

An id that doesn't exist is left out too. Ann, an Author, asking about herself and Ed, trimmed with `jq` to leave out `fields`:

```sh
curl -s "localhost:3000/api/users/access?ids=$ANN,$ED" -H "authorization: Bearer $ANN_TOKEN" \
  | jq 'map_values(del(.fields))'
```

```json
{
  "01a29692-c3bc-7335-82c5-fa4f5a3f11dd": {
    "create": false,
    "delete": false,
    "read": true,
    "update": true
  }
}
```

## Roles

A role is a slug, a name and three abilities. See [Roles](/roles).

| Ability | Type | Values |
|---|---|---|
| `content` | string | `all`: create, change and delete any document, and change globals. `own`: create, and change or delete only what you created. `read`: read only. |
| `schemas` | boolean | Change content types. |
| `users` | boolean | Manage users, roles and admin-scoped keys. |

### `GET /api/admin/roles`

Lists the built-in and custom roles.

| | |
|---|---|
| Who | Signed in |
| Returns | `200` and `{"docs": [...]}`, each with `slug`, `name`, `builtin` and `abilities`, and, for a caller with the `users` ability, `holders` |
| Errors | `401`; `403` a key without the `admin` scope |

```sh
curl localhost:3000/api/admin/roles -H "authorization: Bearer $TOKEN"
```

Trimmed to the first role of four:

```json
{
  "docs": [
    {
      "abilities": {
        "content": "all",
        "schemas": true,
        "users": true
      },
      "builtin": true,
      "holders": 1,
      "name": "Admin",
      "slug": "admin"
    }
  ]
}
```

`holders`, new in v0.7.0, is how many people hold the role, not counting deleted users. Only a caller with the `users` ability gets it; anyone else's answer has no `holders` key.

### `POST /api/admin/roles`

Adds a custom role. It never replaces one: a slug that's taken, even by a role added a moment earlier by someone else, is a `409`.

| | |
|---|---|
| Who | `users` ability |
| Returns | `201` and the role |
| Errors | `401`; `403`; `409` ``role `reviewer` already exists``; `422` a bad slug or empty name |

| Field | Type | Default | Description |
|---|---|---|---|
| `slug` | string | none | Required. Lowercase letters, digits and underscores, starting with a letter, up to 64 characters. |
| `name` | string | none | Required. |
| `abilities` | object | none | Required, with all three of `content`, `schemas` and `users`. |

```sh
curl -X POST localhost:3000/api/admin/roles \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "reviewer", "name": "Reviewer", "abilities": {"content": "read", "schemas": false, "users": false}}'
```

```json
{
  "abilities": {
    "content": "read",
    "schemas": false,
    "users": false
  },
  "builtin": false,
  "name": "Reviewer",
  "slug": "reviewer"
}
```

### `PUT /api/admin/roles/{slug}`

Replaces a custom role's name and abilities. Built-in roles can't be changed, and a role that doesn't exist isn't created.

The server checks what the role can do now as well as what you're giving it, since cutting a role down puts its holders within your reach. If the role's abilities change between that check and the write, because an Admin raised it at the same moment, nothing is written and you get `409` with `code` `stale`: ``The role `reviewer` changed since you opened it. Reload it and try again.`` Read the role again before you retry. A delete is checked the same way.

| | |
|---|---|
| Who | `users` ability |
| Returns | `200` and the role |
| Errors | `401`; `403`; `404` no such role; `409` a built-in role, or the role changed while the request was checked (`code` `stale`); `422` an empty name |

| Field | Type | Default | Description |
|---|---|---|---|
| `name` | string | none | Required. |
| `abilities` | object | none | Required, with all three abilities. |

```sh
curl -X PUT localhost:3000/api/admin/roles/reviewer \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name": "Reviewer", "abilities": {"content": "own", "schemas": false, "users": false}}'
```

```json
{
  "abilities": {
    "content": "own",
    "schemas": false,
    "users": false
  },
  "builtin": false,
  "name": "Reviewer",
  "slug": "reviewer"
}
```

### `DELETE /api/admin/roles/{slug}`

Removes a custom role that no user has and no access rule names.

From v0.7.0, users who were deleted don't count as having it. If only deleted users hold the role, it's deleted, and their accounts move to `viewer`, the least a role can do. Before v0.7.0 such a role could never be deleted.

| | |
|---|---|
| Who | `users` ability |
| Returns | `204` |
| Errors | `401`; `403`; `404`; `409` a built-in role, a role someone has, one an access rule names, or one that changed while the request was checked (`code` `stale`) |

```sh
curl -X DELETE localhost:3000/api/admin/roles/reviewer -H "authorization: Bearer $TOKEN"
```
