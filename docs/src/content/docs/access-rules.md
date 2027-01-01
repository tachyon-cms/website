---
title: Access rules
description: Decide which documents and fields each person can read and change, with rules that live in the schema.
---

[Roles](/roles) answer "who are you?". Most sites also need "which documents?": visitors see what's published, and authors see their own drafts as well. An access rule in the schema says that. Rules live in the schema, so they export and apply with it like any other change.

## Where rules go

| On | Actions |
|---|---|
| A collection, as `access` | `read`, `create`, `update`, `delete`, and with drafts or versions on, `readDrafts`, `readVersions` and `publish` |
| A global, as `access` | `read`, `update`, and with drafts or versions on, `readDrafts`, `readVersions` and `publish` |
| A field at any depth, inside groups, arrays and tabs too | `read`, `create`, `update` |

A rule replaces the role default for the action it covers, and only that action. Actions without a rule keep the [role defaults](/roles#built-in-roles). Admins pass every rule, so nobody can lock themselves out.

![For someone who isn't an Admin, a request to read or change a collection first asks whether the schema has a rule for this action. With none, the role decides: every document, your own, or none. A rule of roles, signedIn, true or false is a yes or no for the whole collection. A filter joins the database query, so what doesn't match is left out.](../../assets/diagrams/access-rules.svg)

*How one action on one collection is decided, once an API key's scopes have let it through. Field rules come after, field by field.*

## What a rule can say

| Rule | Passes when |
|---|---|
| `true`, `false` | Always, or never. |
| `{"role": "editor"}` or `{"role": ["editor", "reviewer"]}` | The caller has one of these roles. Custom roles count. |
| `{"signedIn": true}` | The caller is signed in (or, with `false`, isn't). On a write rule, `false` is also how you let visitors write. See [Let visitors write](#let-visitors-write). |
| `{"and": [rules]}`, `{"or": [rules]}` | All, or any, of the rules pass. |
| Any other object | A filter, written as `where` takes it, matches the document. |

A filter is the same language as [`where`](/querying#filter-with-where): `{"published": {"equals": true}}`, or `{"published": true}` for short. It reaches through relationships (`{"author.team": "red"}`) and into lists, like `where` does.

### Compare with the caller

A filter can use values from the person asking:

| Value | Is |
|---|---|
| `$user.id` | Their user ID. |
| `$user.role` | Their role's slug. |
| `$user.` plus a profile field | That field on their `users` profile, such as `$user.team`. |

The profile field has to store one value or a list of them. Virtual and join fields are filled on read, not stored, so rules can't use them. A list works with `in` and `not_in` only. For someone who isn't signed in there's no `$user`, so a condition that uses it matches nothing.

A rule that reads `$user.team` trusts whatever `team` holds, so people can't hand themselves a team. Only an Admin can set a profile field that any rule reads to any value. Everyone else, editing their own profile or managing other users, can set it only to the value their own profile holds, or clear it. A team lead can add people to their own team, never to another. Anything else is a `403`, ``You don't have permission to write `team`.`` A new user is checked with its defaults filled in, so a manager creating one is refused when the field's default isn't the manager's own value, even if the request leaves the field out. In v0.2.0, anyone could change their own `team` and pass every rule that reads it.

If you do want people to set such a field themselves, give it an `update` [field rule](#field-rules) that lets them. That's your call as the schema author, and the check above then stands aside for whoever the rule lets through.

The same trust shapes who a [user manager](/roles#abilities) can reach. See [What a user manager can't do](/roles#what-a-user-manager-cant-do).

## Follow along

The examples on this page run, in order, against a fresh server. This signs you in as the Admin, adds Ann, an Author, and Ed, an Editor, and keeps a token for each, and Ann's user ID. Setup needs the server's one-time token, so set `$SETUP_TOKEN` first, as [Install](/install#get-the-setup-token) shows:

```sh run
curl -s -X POST localhost:3000/api/setup -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}' > /dev/null
login() { curl -s -X POST localhost:3000/api/auth/login -H 'content-type: application/json' \
  -d "{\"email\": \"$1\", \"password\": \"$2\", \"bearer\": true}"; }
TOKEN=$(login you@example.com 'a long passphrase you will remember' | jq -r .token)
export TOKEN
user() { curl -s -X POST localhost:3000/api/users -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d "$1" > /dev/null; }
user '{"email": "ann@example.com", "name": "Ann", "role": "author", "password": "violet kettle under the stairs"}'
user '{"email": "ed@example.com", "name": "Ed", "role": "editor", "password": "lantern over the harbour wall"}'
ANN=$(login ann@example.com 'violet kettle under the stairs')
ANN_TOKEN=$(jq -r .token <<<"$ANN")
ANN_ID=$(jq -r .user.id <<<"$ANN")
ED_TOKEN=$(login ed@example.com 'lantern over the harbour wall' | jq -r .token)
export ANN_TOKEN ANN_ID ED_TOKEN
```

## A blog with drafts

Everyone reads what's published, and authors also read their own drafts. This gives `posts` a `published` checkbox and a read rule. The `internalNotes` field is for [field rules](#field-rules), further down:

```sh run
curl -s -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{
  "slug": "posts",
  "access": {
    "read": {"or": [{"published": true}, {"author": "$user.id"}]}
  },
  "fields": [
    {"name": "title", "type": "text", "required": true},
    {"name": "published", "type": "checkbox"},
    {"name": "author", "type": "relationship", "relationTo": "users"},
    {"name": "internalNotes", "type": "textarea",
     "access": {"read": {"role": "editor"}, "create": {"role": "editor"}, "update": {"role": "editor"}}}
  ]
}' > /dev/null
SHIPPING=$(curl -s -X POST localhost:3000/api/posts -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Shipping v0.1.0", "published": true, "internalNotes": "Announce on Mastodon too."}' | jq -r .id)
export SHIPPING
```

The Admin wrote one published post, with a note on it.

The rule compares the `author` field with the caller, so a draft shows to whoever its `author` names. Authors set it when they write:

```sh run
curl -s -X POST localhost:3000/api/posts \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Ann'\''s draft", "author": "'"$ANN_ID"'"}' > /dev/null
```

Signed out, only the published post shows. (The rule reads your own `published` field, not `status`. [Real drafts](/drafts) replace this pattern: see [Rules for drafts and history](#rules-for-drafts-and-history).)

```sh run
curl -sg 'localhost:3000/api/posts?select[title]=true&select[published]=true'
```

```json
{
  "docs": [
    {
      "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
      "published": true,
      "title": "Shipping v0.1.0"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Asking for the draft by ID is a `404 Not found`, as if it didn't exist.

Ann sees her draft as well:

```sh run
curl -sg 'localhost:3000/api/posts?select[title]=true&select[published]=true' \
  -H "authorization: Bearer $ANN_TOKEN"
```

```json
{
  "docs": [
    {
      "id": "01a18461-9341-73db-a36e-8c6798ee0ee7",
      "title": "Ann's draft"
    },
    {
      "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
      "published": true,
      "title": "Shipping v0.1.0"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

She can read the published post, but she didn't create it, so she can't change it:

```sh run
curl -s -X PATCH localhost:3000/api/posts/$SHIPPING \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' -d '{"title": "Shipping v0.1.1"}'
```

```json
{
  "detail": "You can only change documents you created.",
  "status": 403,
  "title": "Forbidden"
}
```

The message names the reason: an Author changes only what they created. Before v0.5.0, with a read rule on the collection, this was the general `An access rule doesn't let you change this document.`, which didn't say whether the rule or the creator check had failed.

`create`, `update` and `delete` have no rule here, so the [role table](/roles#built-in-roles) still decides them. That's deliberate. An Author's "own" means the user who created the document, which TachyonCMS records itself. `author` is whatever the client sends, and a create rule can't compare it with the caller, so any post can name any user as its author. A rule like `"update": {"author": "$user.id"}` would replace the creator check with that field, and hand edit rights to whoever a post names. To stop a byline being reassigned after the fact, give `author` a field rule such as `"access": {"update": {"role": "admin"}}`, as the [Build a blog](/tutorials/build-a-blog) tutorial does. From v0.4.0, the server can [fill `author` from the caller](#fill-author-from-the-caller) and close the gap at create time too.

:::caution[Rules bind Editors too]
With this rule, Editors also see only published posts and their own drafts, and a draft they can't see is one they can't change. To let them work on every post, add `{"role": "editor"}` to the read rule's `or`.
:::

### Fill `author` from the caller

New in v0.4.0, the server can set `author` itself, so nobody can name someone else. Give the field `"default": "$user.id"` and field rules for `create` and `update`:

```json
{"name": "author", "type": "relationship", "relationTo": "users",
 "default": "$user.id", "access": {"create": false, "update": false}}
```

When a create doesn't send `author`, the server fills it with whoever is asking, or with the key's owner for an [API key](/api-keys). Sending `author` at all, even your own ID or `null`, is the usual `403` for anyone the field rules refuse: ``You don't have permission to write `author`.`` The `update` rule stops it being reassigned later. Admins pass every rule, so with `false` only an Admin can name a user or change it, and an Admin who sends `"author": null` gets a post with no author. Name roles instead of `false`, such as `{"role": "editor"}`, to let others choose the author too.

With that in place, `author` always names the person who created the post unless an Admin or a role you named set it, and a rule like `"update": {"author": "$user.id"}` is safe to use.

Where it fits, and what's refused with a `422` when you save the schema:

- Only a top-level `relationship` to `users` that holds one user: `"relationTo": "users"`, the string, not `["users"]`, and no `hasMany`. Rows, collapsibles and unnamed tabs count as top level; groups and named tabs don't. Anywhere else, including any other field type, the message is ``field `author`: default: `$user.id` names whoever creates the document, so it fits only a top-level relationship to users holding one user``.
- Only in a collection, not a global or `users` itself.
- The field needs both an `access.create` and an `access.update` rule, and neither may let in everyone signed in or everyone signed out: `true`, `{"signedIn": true}`, `{"signedIn": false}`, or an `and` or `or` that comes to one of them. Roles and `false` are fine.
- It can't have `filterOptions`.

Nobody signed in means nobody to name, so a create by a visitor (where a rule lets one in) leaves the field empty. So does every document that existed before you added the field. A restore never fills it from the caller either: an Admin restoring an older version gets back the author that version held, and anyone who can't write `author` keeps the current one whatever version they restore.

In v0.3.0, `"$user.id"` was a default like any other string. A field elsewhere, such as a `text` field, whose stored schema already has it keeps filling in the string `$user.id` until you save that schema again, which is then refused.

## Rules for drafts and history

A collection or global with [drafts](/drafts) or [versions](/versions) takes three more rules:

| Rule | Decides | Needs |
|---|---|---|
| `readDrafts` | Who reads drafts, with `?draft=true` and wherever a link is followed inside one. | `versions.drafts` |
| `readVersions` | Who sees a document's [history](/versions). | `versions` |
| `publish` | Who publishes, unpublishes and [schedules](/scheduling). | `versions.drafts` |

They take everything `read` takes, filters and `$user` included. `publish` is a write rule, though, so like `update` it [lets visitors in](#let-visitors-write) only when it names `{"signedIn": false}`. Without one, the [role default](/roles#drafts-versions-and-publishing) decides: every document for Admins and Editors; for Authors, the drafts and versions of their own documents, and no publishing at all; nothing for Viewers and signed-out callers.

This `tips` collection lets only Editors read drafts, so an Author's own drafts are out of reach too:

```sh run
curl -s -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{
  "slug": "tips",
  "versions": {"drafts": true},
  "access": {"readDrafts": {"role": "editor"}},
  "fields": [{"name": "text", "type": "text"}]
}' > /dev/null
```

The read rule still applies on top, so a draft you may read is one both rules let through. A version that was a draft needs `readDrafts` as well as `readVersions`.

### Writes go through the draft

In a collection with drafts, every write lands on the draft, so changing or deleting a document also needs `readDrafts`. Creating doesn't. Ann, an Author, can still create a tip, but she can't read the draft she made, so the answer holds only its `id`:

```sh run
curl -s -X POST localhost:3000/api/tips \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"text": "Back up first."}'
```

```json
{
  "id": "01a1aedd-58c9-7456-a0de-7456db449674"
}
```

Changing it afterwards is a `403`: she may read no draft in `tips`, so every change there is refused before any document is looked at, which says nothing about whether this one exists.

When you may read some drafts but not this one, such as an Author with someone else's post, the status depends on what you can already see:

- You can read the draft: the `update` or `delete` rule decides, as usual.
- You can read what's published but not the draft: `403`. The document is on the site, so its existence is no secret.
- You can read neither: `404`, like any document you can't read.

A rule that can't apply is refused when you save the schema: ``access.publish: needs drafts on, in versions.drafts`` or ``access.readVersions: needs versions on``.

## Field rules

A field rule decides who can read and write one field. Field rules can use roles, `signedIn` and `true`/`false`, but not filters. The `internalNotes` field on `posts` is only for Editors:

```json
{"name": "internalNotes", "type": "textarea",
 "access": {"read": {"role": "editor"}, "create": {"role": "editor"}, "update": {"role": "editor"}}}
```

A field you can't read is left out of every response, populated and joined documents included. Ann reads the post and gets everything but the note:

```sh run
curl -s "localhost:3000/api/posts/$SHIPPING" -H "authorization: Bearer $ANN_TOKEN" | jq 'keys'
```

```json
["createdAt", "id", "published", "status", "title", "updatedAt"]
```

The same request from the Admin includes `"internalNotes": "Announce on Mastodon too."`. Asking for the field by name doesn't get round it, since `select[internalNotes]=true` is the `400` for a field that doesn't exist, ``select[internalNotes]: unknown field``.

Filtering or sorting on it is the same `400`, so its values can't be guessed one query at a time:

```sh run
curl -sg 'localhost:3000/api/posts?where[internalNotes][exists]=true' \
  -H "authorization: Bearer $ANN_TOKEN"
```

```json
{
  "detail": "where[internalNotes][exists]: unknown field `internalNotes`",
  "status": 400
}
```

A field you can't read answers exactly as a field that doesn't exist, so nobody can learn it's there:

- `where`, `sort`, `select`, `populate` and `joins` naming it are the `400` an unknown field gets, such as ``where[internalNotes][exists]: unknown field `internalNotes` `` or ``select[internalNotes]: unknown field``. Before v0.3.0, filtering or sorting on it was a `403`.
- Sending it in a write is the `422` an unknown key gets, `unknown field` at its path, `null` included. A `null` inside a new list row, or inside a group not yet stored, sets nothing and the write goes through.
- A [virtual field](/joins-and-virtual-fields#virtual-fields) whose path runs through a field you can't read, here or in a linked collection, counts as one you can't read. It's left out of responses and schemas, and `select` naming it is the `400` for an unknown field.
- A field you can read but not write is still a `403` that names it.
- Replacing a group or list that holds a field you can't write, without sending that field, is a `403` naming the group or list.

An unknown key sent as `null` is reported as `unknown field` too, where v0.2.0 let it through.

### A read rule guards writes too

This is a breaking change in v0.3.0. When a field has a `read` rule but no `create` or `update` rule, the read rule decides that write as well. If you can't see a field, you can't write it blind either, and the answer is the `422` for an unknown field. In v0.2.0 a field with only a read rule took writes from anyone the collection let write.

That changes one pattern: a write-only field, which people fill in but only some can read back. Give it its own write rules. A phone number that any signed-in user may send but only Editors may read:

```json
{"name": "phone", "type": "text",
 "access": {"read": {"role": "editor"}, "create": {"signedIn": true}, "update": {"signedIn": true}}}
```

Without the `create` and `update` rules, only Editors and Admins could set it.

### A slug copies its source's value

A [`slug`](/reference/field-types#slug) made `from` another field holds a copy of that field's text, and a field rule on the source doesn't reach the copy. So the server refuses the pair when you save: a slug can't be made from a field with a `read` rule, and a field a slug is made from can't be given one. A rule of `true` hides nothing, so it's fine. The `422` lands on the slug's `from`, or on the rule you just added, and names every slug that breaks it.

You can still hide a field a slug used to be made from, by moving the slug's `from` somewhere else in the same save. Slugs already copied from it stay as they are, in documents, old versions and the trash, and stay readable by everyone who reads the slug, so that save asks you to confirm first: see [Hiding the source of a slug](/content-types#hiding-the-source-of-a-slug). Edit or clear those slugs afterwards.

## How rules are enforced

| Action | What happens |
|---|---|
| Reads | The rule's filter becomes part of the database query wherever a document can appear: lists and single reads, references, joins, populated links (one you can't read stays a bare ID) and virtual fields (no value from a document you can't read). Filters through relationships are covered too, so nobody can probe hidden documents with `where[author.team]`. A filter through a link into a collection you can't read at all, or into a join of one, is a `400`, ``collection `teams` doesn't exist``, where v0.2.0 matched nothing. A document you can't read is a `404`. A list the rule refuses outright, such as `false` or a role you don't have, is a `401` when you're signed out and a `403` when you're signed in. |
| Updates and deletes | Checked against the stored document inside the write. With drafts on, that's the draft: see [Writes go through the draft](#writes-go-through-the-draft). If you can't read the document it's a `404`; if you can read it but the rule says no, it's a `403`. A global's existence is no secret, so an update its rule refuses is always a `403`. |
| Creates | A create rule can only use roles, `signedIn` and `true`/`false`, since there's no document to compare yet. A refused create is a `401` or `403`. |
| After a write | If a write succeeds but you can't read the result, the response holds only its `id`. A new link to a document you can't read gets the same `422` as a link to one that doesn't exist. |
| Deletes blocked by links | A `409`. Only an Admin whose credential isn't narrowed by key scopes sees how many documents link there. |
| API keys | Stay narrowed by their scopes on top of every rule. |

## Let visitors write

This is a breaking change in v0.3.0. A write rule (`create`, `update`, `delete`, or, with drafts on, `publish`) lets visitors in only when it names `{"signedIn": false}` somewhere, alone or inside `and`/`or`. Without it, `true` or a filter means anyone signed in, and a visitor gets a `401`. In v0.2.0, `"create": true` let visitors create too.

A contact form that anyone may post to, signed in or not, says so:

```json
{"access": {"create": {"or": [{"signedIn": true}, {"signedIn": false}]}}}
```

Naming it is what opts in, even in a branch nobody can pass: `{"and": [{"signedIn": false}, false]}` still admits nobody. Read rules aren't affected. If a schema from before v0.3.0 has a write rule of `true` that visitors rely on, change it to the `or` above before you upgrade.

## What am I allowed to do?

`GET /api/access` answers for whoever asks, so a front end can hide the buttons that would fail. Here's Ann, an Author, under the rules above, trimmed with `jq` to `posts` and to `schemas` and `users`:

```sh run
curl -s localhost:3000/api/access -H "authorization: Bearer $ANN_TOKEN" \
  | jq '{collections: {posts: .collections.posts}, schemas, users}'
```

```json
{
  "collections": {
    "posts": {
      "create": true,
      "delete": "conditional",
      "fields": {
        "author": { "create": true, "read": true, "update": true },
        "published": { "create": true, "read": true, "update": true },
        "title": { "create": true, "read": true, "update": true }
      },
      "read": "conditional",
      "update": "conditional"
    }
  },
  "schemas": false,
  "users": false
}
```

- A collection or global answers `true`, `false` or `"conditional"`. Conditional means it depends on the document: the rule is a filter, or the role only reaches documents the caller created. It stays conditional even when every stored document would pass, because it's an answer about the rules, not the data.
- A field answers `true` or `false`, and never allows more than its collection. Fields go by their dotted path: `seo.title`, and `links.url` for a field in every row of a list. Virtual and join fields can't be written, so `create` and `update` are `false`.
- There's one exception, new in v0.7.0. A save replaces a blocks or rich text field whole, so when some of its block types or upload nodes hold a field you can't update, whether you can save it depends on what's in it. That field, and an array holding it, answers `"update": "conditional"`, with `lockedBlocks` (block slugs) and `lockedUploads` (upload collections) naming the types you can't add.
- [One document's answer](#one-documents-answer) settles that exception: `true` while none of those types are stored, keeping both lists so an editor can leave them out of its menus, and `false` once one is. A client that checks `update === true` stays as strict as before.
- `internalNotes` is missing. Anything you can't do at all is left out, so a missing collection, global or field means no.
- With drafts on, a collection or global also answers `readDrafts` and `publish`, and with versions on, `readVersions`. See [Drafts and history answers](#drafts-and-history-answers).
- `schemas` and `users` say whether you may change content types and manage users. Under `collections.users`, `read` is about profiles as links show them, and `update` is about the account routes, where you change only your own unless you manage users.

### Drafts and history answers

A `notes` collection with drafts and versions on, like the posts in [Drafts and publishing](/drafts), and no rules of its own, answers like this for Ann, for Ed, and for a key with only `notes:publish`:

```sh run
curl -s -X POST localhost:3000/api/admin/collections -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "notes", "versions": {"drafts": true}, "fields": [{"name": "text", "type": "text"}]}' > /dev/null
PUBLISH_KEY=$(curl -s -X POST localhost:3000/api/auth/keys -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"name": "publisher", "scopes": ["notes:publish"]}' | jq -r .key)
notes() { curl -s localhost:3000/api/access -H "authorization: Bearer $1" | jq -c '.collections.notes | del(.fields)'; }
jq -n --argjson ann "$(notes "$ANN_TOKEN")" --argjson ed "$(notes "$ED_TOKEN")" \
  --argjson key "$(notes "$PUBLISH_KEY")" '{ann: $ann, ed: $ed, key: $key}'
```

```json
{
  "ann": {
    "create": true,
    "delete": "conditional",
    "publish": false,
    "read": true,
    "readDrafts": "conditional",
    "readVersions": "conditional",
    "update": "conditional"
  },
  "ed": {
    "create": true,
    "delete": true,
    "publish": true,
    "read": true,
    "readDrafts": true,
    "readVersions": true,
    "update": true
  },
  "key": {
    "create": false,
    "delete": false,
    "publish": true,
    "read": false,
    "readDrafts": false,
    "readVersions": false,
    "update": false
  }
}
```

Ann reads her own drafts and history, so both are conditional, and as an Author she can't publish. Ed, an Editor, gets `true` for all seven. The key can publish, and nothing more, not even read.

Under `tips`, where only Editors read drafts, Ann's `readDrafts` is `false`, and so are `update` and `delete`, since [every write goes through the draft](#writes-go-through-the-draft).

### One document's answer

New in v0.5.0. `"conditional"` says it depends on the document. When you're about to show one document, ask about that one, and every `"conditional"` comes back settled as `true` or `false`. Say Ann wrote a note in the `notes` collection above, and Ed published it. Here's Ben, another Author, asking about it, trimmed with `jq` to leave out `fields`:

```sh
curl -s localhost:3000/api/notes/$NOTE/access -H "authorization: Bearer $BEN_TOKEN" | jq 'del(.fields)'
```

```json
{
  "create": true,
  "delete": false,
  "publish": false,
  "read": true,
  "readDrafts": false,
  "readVersions": false,
  "update": false
}
```

Ann asking about the same note gets `true` for `update`, `delete`, `readDrafts` and `readVersions`. The answer has the same shape as the collection's entry in `/api/access`, `fields` included, and judges each right as the matching request would: an update or delete by its owner and filter rules, a publish by the publish rules.

- `GET /api/{collection}/{id}/access` answers for a document, `GET /api/globals/{slug}/access` for a global, and `GET /api/users/{id}/access` for an account.
- A document you can't read is a `404`, as reading it would be. That includes someone else's draft you may not see.
- A global nobody has saved yet answers too.

New in v0.6.0, `GET /api/{collection}/access?ids=a,b,c` answers for up to 100 documents at once, keyed by id, each exactly as the one-document route would. Ben asking about his own note and Ann's:

```sh
curl -s "localhost:3000/api/notes/access?ids=$MINE,$NOTE" -H "authorization: Bearer $BEN_TOKEN" \
  | jq 'map_values(del(.fields))'
```

His own note comes back with `true` for everything but `publish`, and Ann's with the answer above. A document you can't read in either copy is left out, as is an id that doesn't exist, so the answer can't tell you which it was. More than 100 different ids, or no `ids` parameter, is a `400`. Accounts have their own route, `GET /api/users/access?ids=`. See [`GET /api/{collection}/access`](/reference/http-api/documents#get-apicollectionaccess).

The [admin](/admin/roles-in-the-admin#how-the-admin-knows) asks about one document whenever it opens one, so an Author sees straight away that a post isn't theirs to change, and about a whole page of rows where a list's answer is `"conditional"`.

## Rules are checked when you save

Both the API and [`tachyon schema apply`](/schema-files) refuse a rule that can't work, and name it:

```sh run
curl -s -X PUT localhost:3000/api/admin/collections/notes \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schema": {"slug": "notes", "versions": {"drafts": true},
       "access": {"update": {"role": "boss"}}, "fields": [{"name": "text", "type": "text"}]}}'
```

```json
{
  "errors": [
    {
      "message": "access.update: there's no role `boss`",
      "path": "access.update"
    }
  ],
  "requestId": "01a18461-c5f4-70da-89bb-6815212568fb",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

A filter in a create rule gets `access.create: can use only roles, signedIn, true and false, since there's no document to compare yet`. Also refused: bad syntax, a `$user` value that isn't `id`, `role` or a stored `users` profile field, a filter field or operator that doesn't exist, a list-valued `$user` field with anything but `in` or `not_in`, `create` or `delete` on a global, a rule on a layout field, and `readDrafts`, `readVersions` or `publish` where drafts or versions are off. A change elsewhere that would break a rule is refused too, such as removing a profile field another collection's rule reads as `$user.team`, or deleting a role a rule names.

A `"$user.id"` default is checked here too: see [Fill `author` from the caller](#fill-author-from-the-caller) for where it fits and what it needs.

## Known limits

- Unique fields give one thing away. Saving a duplicate value fails with a `422`, even when the document holding it is one you can't read, so the error tells you some document has that value. Don't make a field unique if its values must stay secret.
- Required fields someone can't create. If a field is required, has no default, and a field rule stops someone writing it, they can't create the document at all. Give it a default, or let them set it.
- The `users` collection doesn't take collection rules yet. Saving one is refused rather than left to do nothing. Rules on its profile fields work.
