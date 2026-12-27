---
title: Build a blog
description: Build a blog API with TachyonCMS v0.6.0, from an empty Postgres to posts with authors, drafts only their author can see, and a front page query.
time: about 30 minutes
tested: { version: 0.6.0, date: 2026-12-22, by: ci }
---

In this tutorial you build the back end of a small blog with TachyonCMS v0.6.0. By the end you'll have:

- two authors, Ann and Ben, who sign in and write posts;
- a `posts` collection with a title, slug, body, date, author and a `published` flag;
- an access rule that hides drafts from everyone but their author (and Admins);
- the queries a front end needs: the front page, one post by its slug, and one author's posts, each with the author's name filled in.

Everything happens over the HTTP API with `curl`.

## Before you start

You need:

- Docker, to run Postgres and TachyonCMS;
- `curl`, and [`jq`](https://jqlang.org/) to keep tokens and IDs in shell variables;
- port 3000 free on your machine.

The tutorial starts from nothing. If you already followed [Install](/install), stop the TachyonCMS container you started there and run the [clean-up step](#11-clean-up) first, since this page uses the same names.

Responses on this page come from a real run, and the docs run every request on it again on each release. Your IDs, timestamps and tokens will differ. Commands that need one of your values pick it out of a response with `jq` and keep it in a variable, so run them all in the same terminal.

## 1. Start TachyonCMS

Create a network, start Postgres on it, then start TachyonCMS in the background:

```sh
docker network create tachyon
docker run -d --name tachyon-db --network tachyon \
  -e POSTGRES_USER=tachyon -e POSTGRES_PASSWORD=tachyon -e POSTGRES_DB=tachyon \
  postgres:17
docker run -d --name tachyon --network tachyon -p 127.0.0.1:3000:3000 \
  -e TACHYON_DATABASE_URL=postgres://tachyon:tachyon@tachyon-db:5432/tachyon \
  -e TACHYON_PUBLIC_URL=http://localhost:3000 \
  ghcr.io/tachyon-cms/tachyoncms:v0.6.0
```

Check that it's up:

```sh
docker logs tachyon
```

You should see two lines like these:

```json
{"timestamp":"2026-12-05T19:13:22.567820Z","level":"INFO","fields":{"message":"listening","addr":"0.0.0.0:3000"},"target":"tachyon"}
{"timestamp":"2026-12-05T19:13:22.569871Z","level":"WARN","fields":{"message":"setup needed: open http://localhost:3000/admin/setup#token=k3JwQ9vT1xZcL0mRb7NfYh2UaD8sEoGiW5pXtV6yHnA to create the first Admin"},"target":"tachyon"}
```

The warning is expected, and so is the token in it. You create the Admin next.

## 2. Create the Admin and sign in

The first account is the Admin. Setup needs the one-time token from that warning. This asks the container for a fresh one, which replaces the first, and keeps it in `$SETUP_TOKEN`:

```sh
SETUP_TOKEN=$(docker exec tachyon tachyon setup-token | sed 's/.*token=//')
export SETUP_TOKEN
```

Passwords need at least 12 characters, and ones known from data breaches are refused. A password that is one character repeated, or the account's own email in any case, is refused too:

```sh run
curl -s -X POST localhost:3000/api/setup \
  -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "name": "You", "password": "a long passphrase you will remember", "token": "'"$SETUP_TOKEN"'"}'
```

```json
{
  "createdAt": "2026-12-05T19:13:30.757646Z",
  "email": "you@example.com",
  "id": "01a247a0-3289-700d-863c-a76a4a8e9cea",
  "name": "You",
  "role": "admin",
  "status": "published",
  "updatedAt": "2026-12-05T19:13:30.757646Z"
}
```

Sign in and ask for a bearer token. `jq` keeps it in `$TOKEN`, which every later command reads:

```sh run
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email": "you@example.com", "password": "a long passphrase you will remember", "bearer": true}' \
  | jq -r .token)
export TOKEN
echo "${TOKEN:0:4}…"
```

```text
tcs_…
```

Session tokens start with `tcs_`. No `jq`? Run the `curl` on its own, copy the `token` from the answer, and `export TOKEN=tcs_...` with it.

## 3. Add two authors

Create Ann and Ben with the built-in `author` role. An Author can write posts and change only their own:

```sh run
curl -s -X POST localhost:3000/api/users \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"email": "ann@example.com", "password": "violet kettle under the stairs", "role": "author", "name": "Ann"}'
```

```json
{
  "createdAt": "2026-12-05T19:13:38.81546Z",
  "email": "ann@example.com",
  "id": "01a247a0-5200-73d1-9e2f-67f16b3618ab",
  "name": "Ann",
  "role": "author",
  "status": "published",
  "updatedAt": "2026-12-05T19:13:38.81546Z"
}
```

Ben comes back the same way:

```sh run
curl -s -X POST localhost:3000/api/users \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"email": "ben@example.com", "password": "copper lantern by the north gate", "role": "author", "name": "Ben"}'
```

Now sign in as each of them, the same way you signed in as the Admin. This time keep the `user.id` from the answer too, since their posts will name it:

```sh run
ANN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email": "ann@example.com", "password": "violet kettle under the stairs", "bearer": true}')
ANN_TOKEN=$(jq -r .token <<<"$ANN")
ANN_ID=$(jq -r .user.id <<<"$ANN")
BEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email": "ben@example.com", "password": "copper lantern by the north gate", "bearer": true}')
BEN_TOKEN=$(jq -r .token <<<"$BEN")
BEN_ID=$(jq -r .user.id <<<"$BEN")
export ANN_TOKEN ANN_ID BEN_TOKEN BEN_ID
jq '{token: .token[0:4], user: (.user | {id, name, role})}' <<<"$ANN"
```

```json
{
  "token": "tcs_",
  "user": {
    "id": "01a247a0-5200-73d1-9e2f-67f16b3618ab",
    "name": "Ann",
    "role": "author"
  }
}
```

## 4. Create the posts collection

A collection is a content type. This one has six fields:

```sh run
curl -s -X POST localhost:3000/api/admin/collections \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"slug": "posts", "fields": [
        {"name": "title", "type": "text", "required": true, "maxLength": 120},
        {"name": "slug", "type": "slug", "from": "title", "unique": true},
        {"name": "body", "type": "textarea"},
        {"name": "publishedOn", "type": "date", "dateOnly": true},
        {"name": "published", "type": "checkbox", "default": false},
        {"name": "author", "type": "relationship", "relationTo": "users", "required": true}
      ]}'
```

```json
{
  "id": "01a24c04-eb40-721e-8f8e-561b39cabbb9",
  "schema": {
    "fields": [
      { "maxLength": 120, "name": "title", "required": true, "type": "text" },
      { "from": "title", "name": "slug", "type": "slug", "unique": true },
      { "name": "body", "type": "textarea" },
      { "dateOnly": true, "name": "publishedOn", "type": "date" },
      { "default": false, "name": "published", "type": "boolean" },
      { "name": "author", "relationTo": "users", "required": true, "type": "relationship" }
    ],
    "kind": "collection",
    "slug": "posts"
  },
  "schemaVersion": 1
}
```

The response is the saved schema, with `"schemaVersion": 1`. Notice that `checkbox` comes back as `boolean`: they're two names for the same type.

- `slug` fills itself from `title` when a post arrives without one, so "Hello from Ann" becomes `hello-from-ann`.
- `published` is the draft flag. It starts as `false`. (The name `status` is reserved, which is why it isn't called that.)
- `author` links each post to a user.

[Fields](/fields) lists every field type and option.

## 5. Write some posts

Ann writes one published post and one draft. Ben writes a published post. Each sets `author` to their own ID. TachyonCMS can fill it in for them, but this schema doesn't ask it to; step 7 shows how. (The `'"$ANN_ID"'` part closes the single quotes so the shell can insert the variable.)

Each response is the new post, with its author filled in. The commands keep the IDs of Ann's two posts in `$HELLO_ID` and `$DRAFT_ID` for later, and print the draft:

```sh run
HELLO_ID=$(curl -s -X POST localhost:3000/api/posts \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Hello from Ann", "body": "My first post.", "publishedOn": "2026-10-20", "published": true, "author": "'"$ANN_ID"'"}' \
  | jq -r .id)
export HELLO_ID

DRAFT=$(curl -s -X POST localhost:3000/api/posts \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Notes on a slow Sunday", "body": "Not finished yet.", "author": "'"$ANN_ID"'"}')
DRAFT_ID=$(jq -r .id <<<"$DRAFT")
export DRAFT_ID

curl -s -X POST localhost:3000/api/posts \
  -H "authorization: Bearer $BEN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Ben says hi", "body": "Short and sweet.", "publishedOn": "2026-10-24", "published": true, "author": "'"$BEN_ID"'"}' \
  > /dev/null

echo "$DRAFT"
```

```json
{
  "author": {
    "createdAt": "2026-12-05T19:13:38.81546Z",
    "id": "01a247a0-5200-73d1-9e2f-67f16b3618ab",
    "name": "Ann",
    "status": "published",
    "updatedAt": "2026-12-05T19:13:38.81546Z"
  },
  "body": "Not finished yet.",
  "createdAt": "2026-12-05T19:13:44.21673Z",
  "id": "01a247a0-671a-7181-afc5-48171eeade18",
  "published": false,
  "slug": "notes-on-a-slow-sunday",
  "status": "published",
  "title": "Notes on a slow Sunday",
  "updatedAt": "2026-12-05T19:13:44.21673Z"
}
```

`"published": false` is your draft flag. `"status": "published"` is something else: it belongs to TachyonCMS's own [drafts](/drafts), which this collection doesn't turn on, so every document says that.

## 6. See the problem

List the posts without signing in, as a visitor to the blog would:

```sh run
curl -sg 'localhost:3000/api/posts?select[title]=true&select[published]=true'
```

```json
{
  "docs": [
    {
      "id": "01a247a0-672b-77ea-a322-ba48aa049a6d",
      "published": true,
      "title": "Ben says hi"
    },
    {
      "id": "01a247a0-671a-7181-afc5-48171eeade18",
      "published": false,
      "title": "Notes on a slow Sunday"
    },
    {
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "published": true,
      "title": "Hello from Ann"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Ann's draft is right there. Anyone can read content unless an access rule says otherwise, and `published` is just a field until a rule uses it. (`-g` stops `curl` reading the square brackets as a pattern.)

## 7. Hide drafts with an access rule

Add an `access` block to `posts`, and a field rule to `author`. A schema change sends the whole schema, so the fields are repeated. `$user.id` is single-quoted on purpose: it goes to TachyonCMS as written, not through your shell.

```sh run
curl -s -X PUT localhost:3000/api/admin/collections/posts \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"schema": {"slug": "posts",
        "access": {
          "read": {"or": [{"published": true}, {"author": "$user.id"}]}
        },
        "fields": [
          {"name": "title", "type": "text", "required": true, "maxLength": 120},
          {"name": "slug", "type": "slug", "from": "title", "unique": true},
          {"name": "body", "type": "textarea"},
          {"name": "publishedOn", "type": "date", "dateOnly": true},
          {"name": "published", "type": "checkbox", "default": false},
          {"name": "author", "type": "relationship", "relationTo": "users", "required": true,
           "access": {"update": {"role": "admin"}}}
        ]}}' \
  | jq '{collection: (.collection | {schemaVersion}), preview}'
```

```json
{
  "collection": { "schemaVersion": 2 },
  "preview": {
    "cleared": 0,
    "diff": {
      "changes": [
        {
          "path": "author",
          "type": "optionsChanged"
        },
        {
          "type": "collectionOptionsChanged"
        }
      ]
    },
    "documents": 3,
    "duplicates": [],
    "examples": [],
    "holdingFiles": 0,
    "indexes": {
      "create": [],
      "drop": []
    },
    "invalid": 0,
    "needsConfirmation": false,
    "pruned": 0
  }
}
```

The answer holds the saved collection and a preview of the change, trimmed here to the collection's new version. Nothing was cleared and nothing needs confirming, so the rules are live.

Here's what each part does:

- **read:** a filter on each post. The post is published, or its `author` is the person asking. `$user.id` stands for the caller's user ID.
- **create**, **update** and **delete** have no rule, so the [role](/roles#built-in-roles) decides. Authors may create posts, and change or delete only the posts they created. TachyonCMS records who created each post itself, not from anything the client sends.
- **The field rule on `author`** lets only Admins change the byline once a post exists.

Why the field rule? `author` is whatever the client sends. A create rule can only check roles, `signedIn` and `true`/`false`, so it can't compare `author` with the caller: a post can name any user as its author, and that user can then read it while it's a draft. The field rule doesn't stop that at create time, but it stops anyone except an Admin reassigning a post's byline later.

The server can close that gap for you. Give `author` `"default": "$user.id"` and a `create` rule as well as the `update` one:

```json
{"name": "author", "type": "relationship", "relationTo": "users", "required": true,
 "default": "$user.id", "access": {"create": false, "update": false}}
```

Authors then leave `author` out of a new post, and the server fills in whoever is asking. Sending it at all, even their own ID, gets the same `403` you'll see in step 8, so nobody but an Admin can name someone else. [Fill `author` from the caller](/access-rules#fill-author-from-the-caller) has the details. This tutorial keeps the simpler schema, so authors go on sending their own ID; switch to the default when you build the real thing.

## 8. Check who sees what

Ask again as a visitor:

```sh run
curl -sg 'localhost:3000/api/posts?select[title]=true&select[published]=true'
```

```json
{
  "docs": [
    {
      "id": "01a247a0-672b-77ea-a322-ba48aa049a6d",
      "published": true,
      "title": "Ben says hi"
    },
    {
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "published": true,
      "title": "Hello from Ann"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

The draft is gone. Ben gets the same two posts:

```sh run
curl -sg 'localhost:3000/api/posts?select[title]=true&select[published]=true' \
  -H "authorization: Bearer $BEN_TOKEN"
```

Ann gets three, because the draft is hers:

```sh run
curl -sg 'localhost:3000/api/posts?select[title]=true&select[published]=true' \
  -H "authorization: Bearer $ANN_TOKEN"
```

```json
{
  "docs": [
    {
      "id": "01a247a0-672b-77ea-a322-ba48aa049a6d",
      "published": true,
      "title": "Ben says hi"
    },
    {
      "id": "01a247a0-671a-7181-afc5-48171eeade18",
      "published": false,
      "title": "Notes on a slow Sunday"
    },
    {
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "published": true,
      "title": "Hello from Ann"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Asking for the draft by ID, as a visitor or as Ben, is a `404`, as if it didn't exist:

```sh run
curl -s localhost:3000/api/posts/$DRAFT_ID -H "authorization: Bearer $BEN_TOKEN"
```

```json
{
  "requestId": "01a247a0-922f-75bc-95d3-d0a921648336",
  "status": 404,
  "title": "Not found",
  "type": "about:blank"
}
```

Ben can read Ann's published post, but he can't change it, because he didn't create it:

```sh run
curl -s -X PATCH localhost:3000/api/posts/$HELLO_ID \
  -H "authorization: Bearer $BEN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"title": "Ben was here"}'
```

```json
{
  "detail": "You can only change documents you created.",
  "requestId": "01a247a0-9247-7055-9a83-8d9897aae734",
  "status": 403,
  "title": "Forbidden",
  "type": "about:blank"
}
```

The message says why: an Author changes only the posts they created.

Ann can change her own post, but not its byline. Here she tries to hand it to Ben:

```sh run
curl -s -X PATCH localhost:3000/api/posts/$HELLO_ID \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"author": "'"$BEN_ID"'"}'
```

```json
{
  "detail": "You don't have permission to write `author`.",
  "requestId": "01a247a0-9255-70f8-8ca6-5d2a831c7d64",
  "status": 403,
  "title": "Forbidden",
  "type": "about:blank"
}
```

You signed in as the Admin with `$TOKEN`. Admins pass every rule, so the Admin still sees and can change everything.

## 9. Query the blog

A front end needs a few queries. None of them need a token, since visitors only ever see published posts.

### The front page

Newest first, with only the fields a list needs:

```sh run
curl -sg 'localhost:3000/api/posts?sort=-publishedOn&select[title]=true&select[slug]=true&select[publishedOn]=true&select[author]=true&populate[users][name]=true'
```

```json
{
  "docs": [
    {
      "author": {
        "id": "01a247a0-527a-71e0-91ff-35f990c77f5c",
        "name": "Ben"
      },
      "id": "01a247a0-672b-77ea-a322-ba48aa049a6d",
      "publishedOn": "2026-10-24",
      "slug": "ben-says-hi",
      "title": "Ben says hi"
    },
    {
      "author": {
        "id": "01a247a0-5200-73d1-9e2f-67f16b3618ab",
        "name": "Ann"
      },
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "publishedOn": "2026-10-20",
      "slug": "hello-from-ann",
      "title": "Hello from Ann"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

- `sort=-publishedOn` puts the latest date first.
- `select` picks the post's fields. The `id` always comes back.
- `author` is populated: TachyonCMS replaced the stored ID with Ann's or Ben's profile. `populate[users][name]=true` trims every populated user down to `name`. A user's email and role never appear in a populated link.

### One post, by its slug

```sh run
curl -sg 'localhost:3000/api/posts?where[slug][equals]=hello-from-ann&populate[users][name]=true'
```

```json
{
  "docs": [
    {
      "author": {
        "id": "01a247a0-5200-73d1-9e2f-67f16b3618ab",
        "name": "Ann"
      },
      "body": "My first post.",
      "createdAt": "2026-12-05T19:13:44.199065Z",
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "published": true,
      "publishedOn": "2026-10-20",
      "slug": "hello-from-ann",
      "status": "published",
      "title": "Hello from Ann",
      "updatedAt": "2026-12-05T19:13:44.199065Z"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Without `select`, every field comes back. The slug is unique, so there's at most one match.

### One author's posts

A dotted path in `where` filters through the `author` link:

```sh run
curl -sg 'localhost:3000/api/posts?where[author.name][equals]=Ann&select[title]=true'
```

```json
{
  "docs": [
    {
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "title": "Hello from Ann"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

Ann's draft doesn't match: the read rule applies to filters too.

## 10. Publish the draft

Ann finishes her post and publishes it:

```sh run
curl -s -X PATCH localhost:3000/api/posts/$DRAFT_ID \
  -H "authorization: Bearer $ANN_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"published": true, "publishedOn": "2026-10-28"}'
```

Visitors see it at the top of the front page now:

```sh run
curl -sg 'localhost:3000/api/posts?sort=-publishedOn&select[title]=true&select[publishedOn]=true'
```

```json
{
  "docs": [
    {
      "id": "01a247a0-671a-7181-afc5-48171eeade18",
      "publishedOn": "2026-10-28",
      "title": "Notes on a slow Sunday"
    },
    {
      "id": "01a247a0-672b-77ea-a322-ba48aa049a6d",
      "publishedOn": "2026-10-24",
      "title": "Ben says hi"
    },
    {
      "id": "01a247a0-6709-7355-b8f0-f589c935cb64",
      "publishedOn": "2026-10-20",
      "title": "Hello from Ann"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

That's the blog: authors, posts, private drafts and the queries to show them.

## 11. Clean up

Remove the containers and the network. The database goes with them:

```sh
docker rm -f tachyon tachyon-db
docker network rm tachyon
```

## Where to go next

- The read rule binds Editors too: they see only published posts and their own drafts. [Access rules](/access-rules#a-blog-with-drafts) shows how to let them see every post.
- [Querying](/querying) covers every filter operator and paging with cursors.
- [Relationships](/relationships) covers `depth`, `defaultPopulate` and links to several collections.
- [Schema files](/schema-files) keeps the `posts` schema in a file under version control.
- [Deploy with Docker](/deploy/docker) keeps the database across restarts.
