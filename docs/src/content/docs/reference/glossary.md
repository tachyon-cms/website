---
title: Glossary
description: The words the TachyonCMS docs use, each in a sentence or two, with a link to the page that explains it in full.
---

The words these docs use, in a sentence or two each, with the page that explains them properly. [Concepts](/concepts) puts the main ones together.

## Access rule

A condition in a schema that replaces the role default for one action on a collection, global or field. It can tighten the default or open it up: published posts for everyone, drafts for their author, edits by Viewers. Rules on reads become part of the database query. See [Access rules](/access-rules).

## Admin, Editor, Author, Viewer

The four built-in roles. Viewers read; Authors change what they created; Editors change all content; Admins also manage collections, users and roles. Written with a capital, as names. See [Roles](/roles).

## API key

A token starting `tcy_` that acts for the user who made it, narrowed by its scopes. For websites, servers and CI, not people. Shown once, when it's made. See [API keys](/api-keys).

## Block

One row of a `blocks` field, with a `blockType` saying which of the field's block types it is: a hero, a quote, a call to action. A page built from blocks is a list of them. A **shared block** is a block type defined once and used in several fields. See [Blocks](/blocks).

## Collection

A content type, such as `posts` or `authors`: a slug and a list of fields. Each collection gets its own routes under `/api/{slug}`. See [Content types](/content-types).

## Cursor

The `nextCursor` a list sends back, passed as `after` to fetch the next page. Unlike a page number, it doesn't shift when documents are added in front of it. See [Query parameters](/reference/query-parameters#after).

## Depth

How many levels of relationships a read fills in with the documents they point at, from 0 (IDs only) to 5. Default 1. See [Relationships](/relationships).

## Document

One entry in a collection, stored as JSON. Every document has an `id`, `createdAt`, `updatedAt` and `status`, plus `publishedAt` where drafts are on. The server picks the `id`, unless `allow_id_on_create` is on and you send one.

## Draft

With drafts on, the copy of a document that saves go to. Readers keep getting the **published copy** until someone publishes. Read a draft with `?draft=true`. See [Drafts and publishing](/drafts).

## Field

One named value in a schema, with a type: `text`, `number`, `relationship`, `richText` and 19 more. Some types only arrange the editing screen and hold no data of their own. See [Fields](/fields) and [Field types](/reference/field-types).

## Global

A collection with exactly one document, such as site settings or a menu. Read and changed at `/api/globals/{slug}`. See [Content types](/content-types#globals).

## Job

Work the server does after answering: a large schema change, image sizes for an upload, a scheduled publish. Jobs wait in Postgres until a **worker** runs them; `[jobs] workers` sets how many each server runs. See [Scheduled publishing](/scheduling).

## Join field

A field filled on every read with the documents that link to this one, such as an author's posts. Nothing is stored. See [Joins and virtual fields](/joins-and-virtual-fields).

## Live preview

Showing a draft on your own site, redrawn as unsaved changes come in, through the two live-preview routes and the npm packages for your front end. See [Live preview](/live-preview).

## Populate

Filling a relationship in with the document it points at, to the requested depth. The `populate` parameter trims what each filled-in document holds. See [Relationships](/relationships).

## Problem JSON

The shape of every error: [RFC 9457](https://www.rfc-editor.org/info/rfc9457/) `application/problem+json`, with a `status`, a `title`, usually a `detail`, and a `requestId`. See [Errors](/reference/errors).

## Relationship

A field that links to documents in another collection, or in several, stored as IDs. See [Relationships](/relationships).

## Request ID

The ID in every answer's `x-request-id` header and every error's `requestId`: a fresh UUID, or the `x-request-id` the request sent. There's no access log, but anything the server logs while handling a request, such as an internal error, carries it. Quote it when you report a problem.

## Rich text

Formatted text, stored as JSON nodes, written as JSON or Markdown, and read back as JSON, HTML, Markdown or plain text with `?format=`. See [Rich text](/rich-text).

## Role

What a user may do by default. Four are built in, and you can add your own. See [Roles](/roles).

## Schema

A collection's or global's definition: its slug, fields, access rules and options. Each change raises its `schemaVersion` by one. Keep schemas in files with `tachyon schema`. See [Schema files](/schema-files).

## Scope

What an API key may do, such as `posts:read`, `posts:write`, `*:publish` or `admin`. A key can never do more than the user who made it. See [API keys](/api-keys).

## Select

The parameter that picks which fields come back: `select[title]=true`. See [Query parameters](/reference/query-parameters#select).

## Session

What signing in starts. A browser keeps it in a cookie; anything else can ask for its token, starting `tcs_`, and send it as a bearer token. Ends after 7 days unused or 30 days in all, by default. See [Sign-in](/sign-in).

## Setup

Creating the first Admin with `POST /api/setup`, once, on a new install, with the one-time [setup token](#setup-token). Nothing can be changed before it. See [Install](/install#create-the-first-admin).

## Setup token

A random, one-time secret the server makes when it starts with no accounts. It's in the link on the `setup needed` log line, after `#token=`, and `tachyon setup-token` prints a new one. Setup needs it, and a successful setup deletes it. See [Install](/install#get-the-setup-token).

## Share link

A link that shows a draft to someone without an account, for up to 7 days, and can be revoked. See [Live preview](/live-preview).

## Slug

A short, URL-safe name. A collection's slug names its routes (`posts`); a `slug` field gives a document one (`my-first-post`). `tachyon content push` matches a file to a document by its `id` first, then by slug.

## Storage

Where uploaded files are kept: local disk, S3 and S3-compatible stores such as R2, Azure Blob Storage, or Google Cloud Storage. See [Storage](/storage).

## Trash

Where a deleted document goes. It's out of every read, and can be restored until someone deletes it for good. See [The trash](/trash).

## Upload collection

A collection with `upload` set, whose documents each hold one file, and image sizes made from it. See [Uploads](/uploads).

## Version

A saved past state of a document, kept when the schema turns `versions` on. Versions can be compared and restored. Each document keeps 100 unless `maxVersions` says otherwise, oldest dropped first. [Drafts](#draft) are a `versions` option, `versions.drafts`, so they always come with versions. See [Version history](/versions).

## Virtual field

A field that shows a value from a linked document on every read, such as `author.name`, without storing it. You can filter on it. See [Joins and virtual fields](/joins-and-virtual-fields).
