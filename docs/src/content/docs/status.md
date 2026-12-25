---
title: Status and roadmap
description: What TachyonCMS v0.6.0 can do today, which release added each part, what's being built next, and what's planned after that.
---

TachyonCMS is pre-alpha. Everything under [What works today](#what-works-today) is in v0.7.0, tested in CI and documented on these pages. What pre-alpha means is that the admin is a first one with screens still to come, the API can still change between releases, and you should keep it off public networks for now.

The [roadmap on tachyoncms.com](https://tachyoncms.com/roadmap) is where the plan lives, and the [releases page](https://tachyoncms.com/releases) is the record of what shipped. This page is the short version, with a link to the docs for each part.

## What works today

Each row came in the release named, and is still there in v0.7.0.

| Since | What | Docs |
|---|---|---|
| v0.1.0 | Collections and globals defined over the API, with field types from text to map points, validation and admin hints (23 types by v0.7.0) | [Content types](/content-types), [Fields](/fields) |
| v0.1.0 | Create, read, update and delete, with soft delete and UUIDv7 IDs | [Concepts](/concepts) |
| v0.1.0 | Filters, including through relationships and into lists; sorting; page numbers and cursors | [Querying](/querying), [Query parameters](/reference/query-parameters) |
| v0.1.0 | Relationships populated to a `depth`, `select` and `populate` to trim answers, joins and virtual fields | [Relationships](/relationships), [Joins and virtual fields](/joins-and-virtual-fields) |
| v0.1.0 | Schema files you export, diff and apply with `tachyon schema` | [Schema files](/schema-files) |
| v0.1.0 | Sign-in with sessions or bearer tokens, scoped API keys, four built-in roles and roles of your own | [Sign-in](/sign-in), [API keys](/api-keys), [Roles](/roles) |
| v0.1.0 | Access rules on a collection, a global or a single field | [Access rules](/access-rules) |
| v0.2.0 | Pages built from blocks, and rich text written as JSON or Markdown, read back as JSON, HTML, Markdown or text | [Blocks](/blocks), [Rich text](/rich-text) |
| v0.3.0 | Drafts beside published documents, version history with diffs and restore, scheduled publishing, the trash | [Drafts](/drafts), [Versions](/versions), [Scheduling](/scheduling), [Trash](/trash) |
| v0.3.0 | Uploads with image sizes in AVIF and WebP, crops and focal points, on local disk, S3, R2, Azure Blob or Google Cloud Storage | [Uploads](/uploads), [Storage](/storage) |
| v0.4.0 | Live preview on your own site, share links for people without an account, and three npm packages for your front end | [Live preview](/live-preview) |
| v0.4.0 | A folder of Markdown and JSON pushed to a server, and pulled back out, with `tachyon content` | [Content as files](/content-files) |
| v0.5.0 | The admin at `/admin/`: a setup wizard with a Blog starter, lists, an edit screen for every field type, drafts, scheduling and autosave, rich text and the media library | [The admin](/admin) |
| v0.6.0 | Content types made, changed and deleted in the admin, with every effect on stored content counted before it's saved, and Business and Docs starters | [Content types in the admin](/admin/content-types) |
| v0.7.0 | Users and roles managed in the admin, and your own profile, password, sessions and API keys under Your account | [Users](/admin/users), [Your account](/admin/account) |

It runs as one static binary for Linux (x86_64 and arm64) and macOS (Intel and Apple silicon), or as a signed container image for `linux/amd64` and `linux/arm64`. CI tests every change against Postgres 16, 17, 18 and 19. See [Install](/install).

## What it can't do yet

So you don't find out halfway through a build:

- **Not every job has an admin screen.** The trash, version history and the live preview pane still happen over the HTTP API or with the `tachyon` command. [What the admin doesn't do yet](/admin#what-it-doesnt-do-yet) has the full list.
- **No CORS on reads.** A browser on another origin can't call `/api/posts` directly. Fetch on your site's server or at build time. Only the two live-preview routes answer CORS.
- **No webhooks.** Nothing tells a static site that content changed. Render on request, revalidate on a timer, or rebuild on a schedule.
- **No GraphQL, OpenAPI, localisation or full-text search.** `like` does a case-insensitive substring match, and that's all the text search there is.
- **No passkeys, two-factor or single sign-on.** Email and password only.
- **No importer.** Not from WordPress, not from a spreadsheet. `tachyon content push` takes Markdown and JSON files you've written or generated.
- **No plugins.**

## Next

In this order, with no dates:

1. **The rest of the admin:** version history, the trash and the live preview pane.
2. **Bulk import**, the last of the authoring tools: bring content in from a spreadsheet or another system.

## Later

Localisation and full-text search, GraphQL and OpenAPI, passkeys, two-factor and single sign-on, WebAssembly plugins and webhooks, a WordPress importer, a Helm chart, and published benchmarks. Until those benchmarks exist, we don't make claims about speed.

The order isn't fixed. [Discussion #35](https://github.com/tachyon-cms/tachyoncms/discussions/35) has the reasoning, and the polls in [#38](https://github.com/tachyon-cms/tachyoncms/discussions/38) and [#39](https://github.com/tachyon-cms/tachyoncms/discussions/39) can change it. If something on this page is in your way, say so there.
