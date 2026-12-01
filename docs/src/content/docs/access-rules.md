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

A rule that reads `$user.team` trusts whatever `team` holds, so on `main`, arriving in the next release, people can't hand themselves a team. Only an Admin can set a profile field that any rule reads to any value. Everyone else, editing their own profile or managing other users, can set it only to the value their own profile holds, or clear it. A team lead can add people to their own team, never to another. Anything else is a `403`, ``You don't have permission to write `team`.`` A new user is checked with its defaults filled in, so a manager creating one is refused when the field's default isn't the manager's own value, even if the request leaves the field out. In v0.2.0, anyone could change their own `team` and pass every rule that reads it.

If you do want people to set such a field themselves, give it an `update` [field rule](#field-rules) that lets them. That's your call as the schema author, and the check above then stands aside for whoever the rule lets through.

The same trust shapes who a [user manager](/roles#abilities) can reach. See [What a user manager can't do](/roles#what-a-user-manager-cant-do).

## A blog with drafts

Everyone reads what's published, and authors also read their own drafts. This adds a `published` checkbox to `posts` and gives it a read rule (the other `posts` fields are left out here):

```json
{
  "slug": "posts",
  "access": {
    "read": {"or": [{"published": true}, {"author": "$user.id"}]}
  },
  "fields": [
    {"name": "title", "type": "text", "required": true},
    {"name": "published", "type": "checkbox"},
    {"name": "author", "type": "relationship", "relationTo": "users"}
  ]
}
```

The rule compares the `author` field with the caller, so a draft shows to whoever its `author` names. Authors set it when they write:

```sh
curl -X POST localhost:3000/api/posts \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Ann'\''s draft", "author": "01a18460-fbba-75ad-be56-f085bab18202"}'
```

Signed out, only the published post shows. (`status` still says `"published"` on every document in v0.2.0; the rule reads your own `published` field. On `main`, arriving in the next release, [real drafts](/drafts) replace this pattern: see [Rules for drafts and history](#rules-for-drafts-and-history).)

```sh
curl -g 'localhost:3000/api/posts?select[title]=true&select[published]=true'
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

```sh
curl -g 'localhost:3000/api/posts?select[title]=true&select[published]=true' \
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

She can read the published post, but she didn't create it, so her role stops her changing it: a `403` with the detail `You can only change documents you created.`

`create`, `update` and `delete` have no rule here, so the [role table](/roles#built-in-roles) still decides them. That's deliberate. An Author's "own" means the user who created the document, which TachyonCMS records itself. `author` is whatever the client sends, and a create rule can't compare it with the caller, so any post can name any user as its author. A rule like `"update": {"author": "$user.id"}` would replace the creator check with that field, and hand edit rights to whoever a post names. To stop a byline being reassigned after the fact, give `author` a field rule such as `"access": {"update": {"role": "admin"}}`, as the [Build a blog](/tutorials/build-a-blog) tutorial does.

:::caution[Rules bind Editors too]
With this rule, Editors also see only published posts and their own drafts, and a draft they can't see is one they can't change. To let them work on every post, add `{"role": "editor"}` to the read rule's `or`.
:::

## Rules for drafts and history

On `main`, arriving in the next release, a collection or global with [drafts](/drafts) or [versions](/versions) takes three more rules:

| Rule | Decides | Needs |
|---|---|---|
| `readDrafts` | Who reads drafts, with `?draft=true` and wherever a link is followed inside one. | `versions.drafts` |
| `readVersions` | Who sees a document's [history](/versions). | `versions` |
| `publish` | Who publishes, unpublishes and [schedules](/scheduling). | `versions.drafts` |

They take everything `read` takes, filters and `$user` included. `publish` is a write rule, though, so like `update` it [lets visitors in](#let-visitors-write) only when it names `{"signedIn": false}`. Without one, the [role default](/roles#drafts-versions-and-publishing) decides: every document for Admins and Editors, their own for Authors (no `publish`), nothing for Viewers and signed-out callers.

This `tips` collection lets only Editors read drafts, so an Author's own drafts are out of reach too:

```json
{
  "slug": "tips",
  "versions": {"drafts": true},
  "access": {"readDrafts": {"role": "editor"}},
  "fields": [{"name": "text", "type": "text"}]
}
```

The read rule still applies on top, so a draft you may read is one both rules let through. A version that was a draft needs `readDrafts` as well as `readVersions`.

### Writes go through the draft

In a collection with drafts, every write lands on the draft, so changing or deleting a document also needs `readDrafts`. Creating doesn't. Ann, an Author, can still create a tip, but she can't read the draft she made, so the answer holds only its `id`:

```sh
curl -X POST localhost:3000/api/tips \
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

A field rule decides who can read and write one field. Field rules can use roles, `signedIn` and `true`/`false`, but not filters. This field is only for Editors:

```json
{"name": "internalNotes", "type": "textarea",
 "access": {"read": {"role": "editor"}, "create": {"role": "editor"}, "update": {"role": "editor"}}}
```

A field you can't read is left out of every response, populated and joined documents included. Ann asks for it and doesn't get it:

```sh
curl -g 'localhost:3000/api/posts/01a1845f-afdb-75d9-af23-79cecf8ebabc?select[title]=true&select[internalNotes]=true' \
  -H "authorization: Bearer $ANN_TOKEN"
```

```json
{
  "id": "01a1845f-afdb-75d9-af23-79cecf8ebabc",
  "title": "Shipping v0.1.0"
}
```

The same request from the Admin includes `"internalNotes": "Announce on Mastodon too."`.

Filtering or sorting on a field you can't read is a `403` that names the parameter, so its values can't be guessed one query at a time:

```json
{
  "detail": "where[internalNotes][exists]: you can't filter or sort by a field you can't read",
  "requestId": "01a18461-afdb-7299-a754-e125b155423e",
  "status": 403,
  "title": "Forbidden",
  "type": "about:blank"
}
```

Sending it in a write you're not allowed, even as `null`, is a `403` that names the field: ``You don't have permission to write `internalNotes`.``

On `main`, arriving in the next release, a field you can't read answers exactly as a field that doesn't exist, so nobody can learn it's there:

- `where`, `sort`, `select`, `populate` and `joins` naming it are the `400` an unknown field gets, such as ``where[internalNotes][exists]: unknown field `internalNotes` `` or ``select[internalNotes]: unknown field``. In v0.2.0, filtering or sorting on it was the `403` above.
- Sending it in a write is the `422` an unknown key gets, `unknown field` at its path, `null` included. A `null` inside a new list row, or inside a group not yet stored, sets nothing and the write goes through.
- A [virtual field](/joins-and-virtual-fields#virtual-fields) whose path runs through a field you can't read, here or in a linked collection, counts as one you can't read. It's left out of responses and schemas, and `select` naming it is the `400` for an unknown field.
- A field you can read but not write is still a `403` that names it.
- Replacing a group or list that holds a field you can't write, without sending that field, is a `403` naming the group or list.

An unknown key sent as `null` is reported as `unknown field` too, where v0.2.0 let it through.

### A read rule guards writes too

This is a breaking change on `main`, arriving in the next release. When a field has a `read` rule but no `create` or `update` rule, the read rule decides that write as well. If you can't see a field, you can't write it blind either, and the answer is the `422` for an unknown field. In v0.2.0 a field with only a read rule took writes from anyone the collection let write.

That changes one pattern: a write-only field, which people fill in but only some can read back. Give it its own write rules. A phone number that any signed-in user may send but only Editors may read:

```json
{"name": "phone", "type": "text",
 "access": {"read": {"role": "editor"}, "create": {"signedIn": true}, "update": {"signedIn": true}}}
```

Without the `create` and `update` rules, only Editors and Admins could set it.

## How rules are enforced

**Reads.** The rule's filter becomes part of the database query wherever a document can appear: lists and single reads, references, joins, populated links (one you can't read stays a bare ID) and virtual fields (no value from a document you can't read). Filters through relationships are covered too, so nobody can probe hidden documents with `where[author.team]`. On `main`, arriving in the next release, a filter through a link into a collection you can't read at all, or into a join of one, is a `400`, ``collection `teams` doesn't exist``, where v0.2.0 matched nothing. A document you can't read is a `404`. A list the rule refuses outright, such as `false` or a role you don't have, is a `401` when you're signed out and a `403` when you're signed in.

**Updates and deletes** are checked against the stored document inside the write. With drafts on, that's the draft: see [Writes go through the draft](#writes-go-through-the-draft). If you can't read the document it's a `404`; if you can read it but the rule says no, it's a `403`. A global's existence is no secret, so an update its rule refuses is always a `403`.

**Creates.** A create rule can only use roles, `signedIn` and `true`/`false`, since there's no document to compare yet. A refused create is a `401` or `403`.

**After a write.** If a write succeeds but you can't read the result, the response holds only its `id`. A new link to a document you can't read gets the same `422` as a link to one that doesn't exist.

**Deletes blocked by links** are a `409`. Only an Admin whose credential isn't narrowed by key scopes sees how many documents link there.

**API keys** stay narrowed by their scopes on top of every rule.

## Let visitors write

This is a breaking change on `main`, arriving in the next release. A write rule (`create`, `update`, `delete`, or, with drafts on, `publish`) lets visitors in only when it names `{"signedIn": false}` somewhere, alone or inside `and`/`or`. Without it, `true` or a filter means anyone signed in, and a visitor gets a `401`. In v0.2.0, `"create": true` let visitors create too.

A contact form that anyone may post to, signed in or not, says so:

```json
{"access": {"create": {"or": [{"signedIn": true}, {"signedIn": false}]}}}
```

Naming it is what opts in, even in a branch nobody can pass: `{"and": [{"signedIn": false}, false]}` still admits nobody. Read rules aren't affected. If a v0.2.0 schema has a write rule of `true` that visitors rely on, change it to the `or` above before you upgrade.

## What am I allowed to do?

`GET /api/access` answers for whoever asks, so a front end can hide the buttons that would fail. Here's Ann, an Author, under the rules above, trimmed to `posts` (two of its fields) and the `site` global (one field):

```sh
curl localhost:3000/api/access -H "authorization: Bearer $ANN_TOKEN"
```

```json
{
  "collections": {
    "posts": {
      "create": true,
      "delete": "conditional",
      "fields": {
        "authorName": {
          "create": false,
          "read": true,
          "update": false
        },
        "seo.title": {
          "create": true,
          "read": true,
          "update": true
        }
      },
      "read": "conditional",
      "update": "conditional"
    }
  },
  "globals": {
    "site": {
      "fields": {
        "tagline": {
          "read": true,
          "update": false
        }
      },
      "read": true,
      "update": false
    }
  },
  "schemas": false,
  "users": false
}
```

- A collection or global answers `true`, `false` or `"conditional"`. Conditional means it depends on the document: the rule is a filter, or the role only reaches documents the caller created. It stays conditional even when every stored document would pass, because it's an answer about the rules, not the data.
- A field answers `true` or `false`, and never allows more than its collection. Fields go by their dotted path: `seo.title`, and `links.url` for a field in every row of a list. Virtual and join fields can't be written, so `create` and `update` are `false`.
- `internalNotes` is missing. Anything you can't do at all is left out, so a missing collection, global or field means no.
- With drafts on, a collection or global also answers `readDrafts` and `publish`, and with versions on, `readVersions`. These are on `main` and arrive in the next release; see [Drafts and history answers](#drafts-and-history-answers).
- `schemas` and `users` say whether you may change content types and manage users. Under `collections.users`, `read` is about profiles as links show them, and `update` is about the account routes, where you change only your own unless you manage users.

### Drafts and history answers

Here's Ann again, on the `main` build, for the `posts` collection from [Drafts and publishing](/drafts), which has drafts and keeps versions, and no rules of its own (trimmed to the collection's answers):

```json
{
  "create": true,
  "delete": "conditional",
  "publish": false,
  "read": true,
  "readDrafts": "conditional",
  "readVersions": "conditional",
  "update": "conditional"
}
```

She reads her own drafts and history, so both are conditional, and as an Author she can't publish. Ed, an Editor, gets `true` for all seven. A key with only `posts:publish` answers `"publish": true` and `false` for everything else, `read` included: it can publish, and nothing more.

## Rules are checked when you save

Both the API and [`tachyon schema apply`](/schema-files) refuse a rule that can't work, and name it:

```json
{
  "errors": [
    {
      "message": "access.update: there's no role `boss`",
      "path": ""
    }
  ],
  "requestId": "01a18461-c5f4-70da-89bb-6815212568fb",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

A filter in a create rule gets `access.create: can use only roles, signedIn, true and false, since there's no document to compare yet`. Also refused: bad syntax, a `$user` value that isn't `id`, `role` or a stored `users` profile field, a filter field or operator that doesn't exist, a list-valued `$user` field with anything but `in` or `not_in`, `create` or `delete` on a global, a rule on a layout field, and `readDrafts`, `readVersions` or `publish` where drafts or versions are off. A change elsewhere that would break a rule is refused too, such as removing a profile field another collection's rule reads as `$user.team`, or deleting a role a rule names.

## Known limits

- **Unique fields give one thing away.** Saving a duplicate value fails with a `422`, even when the document holding it is one you can't read, so the error tells you some document has that value. Don't make a field unique if its values must stay secret.
- **Required fields someone can't create.** If a field is required, has no default, and a field rule stops someone writing it, they can't create the document at all. Give it a default, or let them set it.
- **The `users` collection doesn't take collection rules yet.** Saving one is refused rather than left to do nothing. Rules on its profile fields work.
