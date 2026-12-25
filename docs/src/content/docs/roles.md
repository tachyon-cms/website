---
title: Roles
description: The four built-in roles, adding roles of your own, and managing users.
---

Every user has one role. The role sets what they can do by default; [access rules](/access-rules) can narrow that for a collection, a global or a field.

In the admin, from v0.7.0, you add and change roles on [the Roles screen](/admin/roles-in-the-admin#the-roles-screen) and manage people on [the Users screen](/admin/users). This page covers the same over the API.

## Built-in roles

| Role | Can |
|---|---|
| Viewer | read |
| Author | create content, and change or delete what they created |
| Editor | change all content and globals |
| Admin | everything, including content types, users and roles |

Anyone, signed in or not, can read content unless an access rule says otherwise. Signed-out callers can't change anything.

An Author who tries to change someone else's document gets a `403`:

```json
{
  "detail": "You can only change documents you created.",
  "requestId": "01a18461-13f9-76cc-84e0-75f4761588c2",
  "status": 403,
  "title": "Forbidden",
  "type": "about:blank"
}
```

"Created" means the user who sent the create request. It isn't tied to any field, so a relationship such as `author` doesn't change it.

## Abilities

A role is three abilities. `GET /api/admin/roles` lists every role with them, for any signed-in user:

```sh
curl localhost:3000/api/admin/roles -H "authorization: Bearer $TOKEN"
```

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
      "name": "Admin",
      "slug": "admin"
    },
    {
      "abilities": {
        "content": "own",
        "schemas": false,
        "users": false
      },
      "builtin": true,
      "name": "Author",
      "slug": "author"
    },
    {
      "abilities": {
        "content": "all",
        "schemas": false,
        "users": false
      },
      "builtin": true,
      "name": "Editor",
      "slug": "editor"
    },
    {
      "abilities": {
        "content": "read",
        "schemas": false,
        "users": false
      },
      "builtin": true,
      "name": "Viewer",
      "slug": "viewer"
    }
  ]
}
```

| Ability | Values |
|---|---|
| `content` | `all`: create, change and delete any document, and change globals. `own`: create documents, and change or delete only their own. `read`: read only. |
| `schemas` | `true` to create and change content types. |
| `users` | `true` to manage users and roles, and other people's sessions. |

Before v0.3.0, a role with the `users` ability could change anyone's role, its own included, to `admin`, and could make API keys with the `admin` scope. If you run an older version, treat it as Admin-equivalent.

### What a user manager can't do

A custom role with the `users` ability manages users but can't climb past itself. Each of these is a `403`, and only an Admin may do it:

- Give out the `admin` role, or a role able to do more than its own: ``Only an Admin can give out abilities you don't have yourself.`` The same goes for adding or editing a role to do more than its own.
- Change its own role, to anything: ``Only an Admin can change your own role.``
- Give out a role that [access rules](/access-rules) let further than its own, such as one a read rule names with `{"role": "reviewer"}`: ``Only an Admin can give out a role access rules let further than yours.``
- Change or delete an account it can't reach: ``Only an Admin can change or delete an account able to do more than yours.``

An account is out of reach when its role is `admin`, can do more than the manager's, or is another role that some access rule lets further than the manager's own. A rule that reads a profile field, such as `{"team": "$user.team"}`, counts only when it lets the manager's role in outright, since someone else holding that role may have a different `team`. So once any rule reads a profile field, a manager reaches only accounts with its own role, unless every such rule lets its role in whatever the profile says.

An account is also out of reach when it holds a value in a profile field some rule reads that the manager's own profile doesn't hold. A manager on the red team can't reset the password of someone on the blue team. An empty value doesn't count, and neither does the manager's own account.

## Drafts, versions and publishing

Collections and globals can keep [drafts](/drafts) and [versions](/versions), which bring three more rights. A role has no new abilities to set: each right follows its `content` ability.

| Right | `content: all` (Admin, Editor) | `content: own` (Author) | `content: read` (Viewer), signed out |
|---|---|---|---|
| `readDrafts` | every document | their own | no |
| `readVersions` | every document | their own | no |
| `publish` | every document | no | no |

So an Author writes drafts and reads their own drafts and history, and an Editor or Admin publishes them. An Author's "own" means documents they created, which no global is. Publishing, unpublishing and [scheduling](/scheduling) take `publish`.

Custom roles get the same defaults from their `content` ability. To give a role more or less, use an [access rule](/access-rules#rules-for-drafts-and-history). `"readDrafts": {"role": ["editor", "reviewer"]}` lets a `reviewer` role with `content: read` read every draft and change none. A role that publishes needs `readDrafts` as well as `publish`, since publishing reads the draft.

## Add a role

An Admin, or a role with the `users` ability, can add roles with `POST /api/admin/roles`. The slug uses lowercase letters, digits and underscores, starting with a letter:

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

A custom role becomes useful when access rules name it: `{"role": "reviewer"}` can let reviewers read drafts that Viewers can't. See [Access rules](/access-rules).

`PUT /api/admin/roles/{slug}` changes a custom role's `name` and `abilities`. `DELETE /api/admin/roles/{slug}` removes one. Built-in roles can't be changed or removed, and neither can a role that users have or that an access rule names. From v0.7.0, users who were deleted don't count: a role only they held can be deleted, and their accounts move to `viewer`.

```json
{
  "detail": "Some users have the role `reviewer`. Give them another role first.",
  "requestId": "01a18469-2f1b-76b2-b596-a87bbbebdb15",
  "status": 409,
  "title": "Conflict",
  "type": "about:blank"
}
```

## Manage users

Users are managed at `/api/users` by Admins, or anyone whose role has the `users` ability.

| Method and path | Does |
|---|---|
| `GET /api/users` | Lists users with their email and role. Takes the same query parameters as any list. |
| `POST /api/users` | Creates a user. |
| `GET /api/users/{id}` | Reads a user. Anyone signed in can read their own. |
| `PATCH /api/users/{id}` | Changes a user. Anyone signed in can change their own profile. They can't set a field an access rule reads as [`$user`](/access-rules#compare-with-the-caller) to a new value, though they can clear it, unless the field's own `update` rule lets them. |
| `DELETE /api/users/{id}` | Deletes a user, and ends their sessions and API keys. From v0.7.0 it also wipes their email and password, so the address can be used again. |

Create a user with `email`, `password`, `role` and the profile fields. The role defaults to `viewer`:

```sh
curl -X POST localhost:3000/api/users \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"email": "ann@example.com", "password": "violet kettle under the stairs", "role": "author", "name": "Ann"}'
```

```json
{
  "createdAt": "2026-10-28T21:18:30.842219Z",
  "email": "ann@example.com",
  "id": "01a18460-fbba-75ad-be56-f085bab18202",
  "name": "Ann",
  "role": "author",
  "status": "published",
  "updatedAt": "2026-10-28T21:18:30.842219Z"
}
```

Change someone's role with `PATCH`:

```sh
curl -X PATCH localhost:3000/api/users/01a18460-fc34-726a-859b-7c494b9f7192 \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"role": "reviewer"}'
```

```json
{
  "createdAt": "2026-10-28T21:18:30.964467Z",
  "email": "rae@example.com",
  "id": "01a18460-fc34-726a-859b-7c494b9f7192",
  "name": "Rae",
  "role": "reviewer",
  "status": "published",
  "updatedAt": "2026-10-28T21:18:30.964467Z"
}
```

A few safeguards:

- Only an Admin, or a role with the `users` ability, can change a role. Only an Admin can give out the `admin` role or a role able to do more than the giver's, change their own role, or change or delete an account out of their reach. See [What a user manager can't do](#what-a-user-manager-cant-do).
- The last Admin can't be removed or given another role:

  ```json
  {
    "detail": "This is the last Admin. Make someone else an Admin first.",
    "requestId": "01a18469-2f00-7650-a2e9-2cfd9fefb606",
    "status": 409,
    "title": "Conflict",
    "type": "about:blank"
  }
  ```

- To change your own email, send your password as `currentPassword` too.
- Change your own password with [`POST /api/auth/password`](/sign-in#change-your-password), not here.

## Profiles and privacy

A user's email, role and password stay private: only `/api/users` and `/api/auth/me` show them. Their profile is different. `name` and every other profile field show wherever a document [links to them](/relationships#linking-to-users), to anyone who can read that document.

For a profile field that shouldn't travel, such as a phone number, add the field to `users` with a [field rule](/access-rules#field-rules): `"access": {"read": {"role": "admin"}}`. Then only Admins see it in a populated author or can filter on it. That rule also stops anyone else writing it, users editing their own profile included. To let them fill it in, add `"create": true, "update": true`. See [A read rule guards writes too](/access-rules#a-read-rule-guards-writes-too).
