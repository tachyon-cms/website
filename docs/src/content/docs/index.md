---
title: TachyonCMS docs
description: Install, run and configure TachyonCMS, a headless CMS in one Rust binary backed by one Postgres database.
---

TachyonCMS is a headless CMS written in Rust. You run one binary next to one Postgres database, define your content types, and get a JSON API for them: documents you can create, read, update, delete, filter and link together, with sign-in, roles, API keys and access rules down to a single field.

These pages describe **v0.7.0**, the current release. For why it exists, what's on the roadmap and how it compares, see [tachyoncms.com](https://tachyoncms.com).

:::caution[Pre-alpha]
v0.7.0 has the content API, sign-in, access rules, blocks, rich text, drafts, versions, scheduled publishing, the trash, uploads, live preview, content kept as files with `tachyon content`, and an [admin](/admin) for writing, publishing, building content types and managing users and roles. It has no GraphQL yet. Keep it off public networks for now.
:::

## Start here

Pick the line that sounds like you.

- **"I want to see it work."** [Get started](/get-started) takes five minutes: Docker, five requests, and a post you wrote in Markdown read back as HTML.
- **"I'm building a site on it."** Read [Concepts](/concepts), then work through [Build a blog](/tutorials/build-a-blog). [Query parameters](/reference/query-parameters) is the page you'll keep open.
- **"I'm running it for someone."** [Install](/install), then [Deploy with Docker](/deploy/docker), the [production checklist](/deploy/production-checklist) and the [security model](/security-model).
- **"Something's wrong."** [Troubleshooting](/troubleshooting) lists the messages you're likely to see, and what each one wants.
- **"What can't it do yet?"** [Status and roadmap](/status) says, plainly.

## Content and queries

- [Content types](/content-types): collections, globals, and changing them without losing data.
- [Globals](/globals): site settings, menus and anything else there's only one of.
- [Fields](/fields): every field type, its options and how values are validated.
- [Blocks](/blocks) and [Rich text](/rich-text): pages built from blocks, and formatted text you can also write as [Markdown](/markdown-input).
- [Querying](/querying): filters, sorting, paging and choosing which fields come back.
- [Relationships](/relationships): links between documents, and getting them back populated.
- [Joins and virtual fields](/joins-and-virtual-fields): showing related documents without storing them twice.
- [Schema files](/schema-files): keep content types in version control with `tachyon schema`.

## Users and access

- [Sign-in](/sign-in): the first Admin, sessions, bearer tokens and passwords.
- [Roles](/roles): Admin, Editor, Author and Viewer, and roles of your own.
- [API keys](/api-keys): scoped keys for websites and servers.
- [Access rules](/access-rules): which documents and fields each person can see and change.

## Running it

- [Configuration](/configuration): every setting, in `tachyon.toml` or the environment.
- [Deploy with Docker](/deploy/docker) or [as a binary](/deploy/binary), then work through the [production checklist](/deploy/production-checklist).
- [Backup and restore](/backup-and-restore): the database and the uploads, together.
- [Upgrading between versions](/upgrading): what each release asks of you.
- [Security model](/security-model): what TachyonCMS protects, and how.
- [Get involved](/get-involved): report bugs, contribute, and report security issues privately.

## Look something up

- [Reference](/reference): every route, field type, filter, setting and error, plus [query parameters](/reference/query-parameters), [limits](/reference/limits) and a [glossary](/reference/glossary).
- [CLI](/cli): every `tachyon` command and flag, generated from the release binary.

## About the examples

Every request on these pages was run against a real TachyonCMS server, and every response shown is the one it returned. Most were run by hand on the release that added what they describe. A growing number of pages, [Get started](/get-started) among them, also run their examples against the v0.6.0 image on every change to the docs, so an answer that stops matching fails the build. Responses are pretty-printed, and long ones are trimmed where the page says so. IDs and timestamps will differ on your machine, and session tokens and API keys are cut short to `tcs_…` and `tcy_…`.

The examples use `curl -g` wherever a URL has square brackets, which stops curl reading `where[title][equals]` as a pattern.
