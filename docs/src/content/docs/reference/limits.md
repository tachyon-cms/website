---
title: Limits
description: Every fixed and configurable limit in TachyonCMS v0.6.0 in one place, with its default, the setting that changes it and the error you get past it.
---

Every number TachyonCMS v0.6.0 holds you to, in one place. Where a setting changes it, the table says which; its environment variable follows the usual pattern, such as `[uploads] max_file_size` as `TACHYON_UPLOADS__MAX_FILE_SIZE` (see [Configuration](/configuration)). Anything without a setting is fixed in the release.

The status a refusal gets is in brackets. Messages are quoted as the server sends them, in `detail` or in a `422`'s `errors`.

## Requests

| What | Limit | Past it |
|---|---|---|
| JSON request body | 10 MiB (10,485,760 bytes) | ``the request body is over 10485760 bytes (10 MiB)`` (413) |
| Time for a request | 30 seconds | `the request took too long; try again` (503) |
| Time for an upload, or a signed-in `?wait=true` | 10 minutes, under 60. Set with `[uploads] timeout` | The same 503 |
| Parameters in a query string | 100 | `too many query parameters (max 100)` (400) |
| Brackets in one parameter | 16 deep | `` parameter `…` is nested too deeply `` (400) |
| Copied into one answer by links, joins and virtual fields | 32 MiB | ``the answer would be over 32 MiB with its links, joins and virtual fields filled in; …`` (400) |
| Errors listed in one `422` | 1,000, then `and more errors, not listed` |  |

Postgres stops a statement after 35 seconds, a little after the request has given up.

## Rate limits

Counted per client address, shared by every server on the database. Set in [`[limits]`](/configuration#limits).

| What | Limit | Past it |
|---|---|---|
| Anonymous writes (`POST`, `PUT`, `PATCH`, `DELETE` under `/api/`) | 20 a minute. Set with `[limits] anonymous_writes` | `Too many requests from your network. Try again later.` (429, `rate_limited`, with `Retry-After`) |
| Requests with a credential that doesn't match | 30 a minute. Set with `[limits] credential_failures` | The same 429; `503` with `Retry-After: 1` if the counts can't be reached |

## Requests in flight

Per server process, not shared through the database. Set in [`[limits]`](/configuration#requests-in-flight). Both defaults are provisional.

| What | Limit | Past it |
|---|---|---|
| Requests at once, from anyone | 512. Set with `[limits] max_in_flight`; `0` is off | `The server is busy.` (503, `Retry-After: 1`) |
| Requests at once from callers who aren't signed in | 384. Set with `[limits] anonymous_in_flight`; `0` is off; at most `max_in_flight` | The same 503 |
| A client that takes none of an answer | 60 seconds. Set with `[limits] send_timeout`, `5s` to `1h` | The connection is closed, and the slot comes back |
| Request headers | 30 seconds to arrive, per request | The connection is closed |
| A connection idle between requests | 30 seconds | The connection is closed |

`/healthz` and `/readyz` don't count. A request holds its slot until its response body has finished, so a slow download keeps one the whole time, until `send_timeout` passes with none of it read. The server speaks HTTP/1.1 only; a proxy upstream must be `http://`, not `h2c://`.

## Lists and queries

| What | Limit | Past it |
|---|---|---|
| `limit` | 1 to 100, default 10 | Above 100 is cut to 100 without an error; below 1 is `limit must be at least 1` (400) |
| `depth` | 0 to 5, default 1 | `depth must be between 0 and 5` (400) |
| A relationship's `maxDepth` | 5 | `` field `…`: maxDepth can be at most 5 `` (422) |
| Conditions in one `where` | 50 | `too many conditions (max 50)` (400) |
| `and` and `or` nesting | 5 deep | `is nested too deeply` (400) |
| Values in `in` and `not_in` | 100 | `expected up to 100 comma-separated values` (400) |
| Relationships in one filter path | 3 | `` `…` reaches through too many relationships (3 at most) `` (400) |
| Nested lists in one filter path | 3 | `` `…` reaches into too many nested lists (3 at most) `` (400) |
| Fields to sort by | 1 | `sort: sorting by more than one field isn't supported yet` (400) |
| A join's `limit` per request | 1 to 100 | `joins[…][limit]: must be between 1 and 100` (400) |
| A join field's `defaultLimit` | 1 to 100, default 10 | `defaultLimit must be between 1 and 100` (422) |
| Documents one join field loads for a page | 1,000, shared among the page's documents | Each gets fewer, and `hasNextPage` says there are more |

[Query parameters](/reference/query-parameters) has every parameter with its rules.

## Schemas

| What | Limit | Past it |
|---|---|---|
| Collection slug | Starts with a lowercase letter; lowercase letters, digits and `_`; 64 characters | `` collection slug `…` must start with a lowercase letter and use only lowercase letters, digits and underscores (64 at most) `` (422) |
| Reserved slugs | `access`, `admin`, `auth`, `blocks`, `globals`, `graphql`, `plugins`, `publish-batch`, `search`, `setup`, `upload-instructions` | `` collection slug `…` is reserved `` (422) |
| Field name | Starts with a letter; letters, digits and `_`; 64 characters | `` field name `…` must start with a letter and use only letters, digits and underscores (64 at most) `` (422) |
| Reserved field names | `id`, `createdAt`, `updatedAt`, `status`, and `publishedAt` where drafts are on. In a block, `id` and `blockType` | `` field name `…` is reserved `` (422) |
| Shared blocks inside shared blocks | 8 deep | `` field `…`: shared blocks can nest at most 8 deep: … `` (422) |
| Versions kept per document | 100 by default; `maxVersions: 0` keeps every one | The oldest go first |
| Autosave interval | 100 milliseconds to 10 minutes | `versions.drafts.autosave.interval: must be from 100 to 600000 milliseconds` (422) |
| Live preview breakpoints | 1 to 20 | `give 1 to 20 breakpoints` (422) |

We found no limit on the number of collections, or on fields in one.

### Schema changes that become jobs

A change carries existing documents across in the request, up to a point. Past it, the change answers `202` and runs as a job, which a server with `[jobs] workers` above 0 picks up. See [Content types](/content-types).

| What | Threshold |
|---|---|
| Documents a change touches, trashed ones and versions included | 2,000 rows |
| Documents in the whole database, for a change that builds an index | 100,000 |
| How long a schema save waits for another to finish | 5 seconds, then `another schema change or index build is running; try again in a moment` (409) |
| Changes waiting per collection | 1, then `` a change to `…` is already queued; wait for job … `` (409) |

## Values

| What | Limit | Past it |
|---|---|---|
| `minLength`, `maxLength` | None unless the schema sets them; counted in characters, not bytes | `must be at most … characters` (422) |
| `slug` field | 200 bytes; lowercase letters, digits and single hyphens | `expected lowercase letters, digits and single hyphens, like my-first-post` (422) |
| `email` field | 254 bytes | `expected an email address` (422) |
| `point` field | Longitude −180 to 180, latitude −90 to 90 | (422) |
| Rich text nodes in one value | 50,000 | `holds more than 50000 nodes` (422) |
| Rich text nesting | 32 levels | `nests more than 32 levels deep` (422) |
| Table cell span | 1 to 1,000 | `expected a whole number from 1 to 1000` (422) |
| Markdown sent as rich text | 1 MiB | `Markdown can be 1048576 bytes at most` (422) |
| Documents Markdown names by slug in one write | 1,000 | `names more than 1000 documents by slug` (422) |
| A schedule's `publishAt` or `unpublishAt` | In the future, at most 10 years ahead | `must be at most 10 years from now` (422) |

## Accounts and keys

| What | Limit | Past it |
|---|---|---|
| Password length | 12 to 256 characters | `a password needs at least 12 characters` (422) |
| Passwords from known breaches | Refused. Set with `[auth] breach_check` | `This password has appeared in a data breach. Choose another.` (422) |
| Session, unused | 7 days. Set with `[auth] session_idle` | `This session has ended. Sign in again.` (401) |
| Session, in all | 30 days. Set with `[auth] session_absolute` | The same 401 |
| Wrong passwords on one account, from one network | 5 in 15 minutes locks it for that network for 15 minutes. Set with `[auth] lockout_attempts`, `lockout_window`, `lockout_duration` | `Email or password is wrong.` (401), even with the right password |
| Wrong passwords on one account, from every network | 10 times `lockout_attempts`, 50 by default, locks it for everyone but networks it has a live session from. The same settings | The same 401 |
| Wrong passwords from one network, on any accounts | 20 times `lockout_attempts`, 100 by default. The same settings | `Too many wrong passwords from your network. Try again later.` (429, with `Retry-After`) |
| Password checks at once | One per CPU core, waiting 2 seconds for a turn | `Too many passwords are being checked right now; try again in a moment.` (429) |
| API keys | No limit on how many; no expiry unless `expiresAt` is set |  |
| Role slug | 64 characters; lowercase letters, digits and `_`, starting with a letter | `use lowercase letters, digits and underscores, starting with a letter` |

A network here is one IPv4 address, or one IPv6 `/64`. Behind a proxy, it's the proxy's, unless you set `trusted_proxies`. There's no general rate limit on requests in v0.6.0.

## Preview and share links

| What | Limit | Past it |
|---|---|---|
| A preview read token | 5 minutes | `This preview token isn't valid, or has expired.` (401) |
| A live preview token | 10 minutes | The same 401 |
| A share link's `expiresIn` | 60 seconds to 7 days, default 15 minutes | `expiresIn can be 60 to 604800 seconds (7 days).` (400) |
| A share link's `note` | 200 characters | (400) |
| A page of share links | `limit` 1 to 200, default 100 | `limit must be between 1 and 200` (400) |
| Live share links per person | 200 | `You have 200 live share links; revoke some first.` (409) |
| `depth` through a share link | 1 | Asked-for depth is cut to 1 |

## Publishing

| What | Limit |
|---|---|
| Documents in one `POST /api/publish-batch` | 1 to 100 |
| Fields named in `onlyFields` | 1,000 |
| Finished jobs kept | 30 days |
| Tries per job | 5 |

Nothing empties the trash on its own. A deleted document stays there until someone deletes it for good.

## Server settings

| Setting | Default | Range |
|---|---|---|
| `database_pool` | 10 | 3 to 1,000 |
| `[jobs] workers` | 2 | 0 to 16, and at most `(database_pool − 1) ÷ 3`, since each worker can hold three connections |
| `[uploads] decodes` | 2 | 1 to 64 images decoded at once |
| `[uploads] job_decodes` | 1 | 1 to one less than `decodes` |

## Uploads

| What | Limit | Past it |
|---|---|---|
| File size | 25 MB (25,000,000 bytes). Set with `[uploads] max_file_size`, or a collection's `filesizeLimit` | `the file is over this collection's limit of 25000000 bytes` (413) |
| Image size | 50,000,000 pixels, every frame counted. Set with `[uploads] max_pixels`; a collection's `limitInputPixels` can only lower it | `this image is … pixels, all its frames counted; the limit is 50000000` (422) |
| Widest image size made | 16,383 px for WebP; 65,535 for JPEG, GIF and AVIF; 256 for an icon (ICO) | `this image can't be made into a WebP: …` (422) |
| `_data` part of a multipart upload | 10 MiB | (413) |
| A pasted URL | 8 KiB long, 5 redirects, public addresses only | `this URL is too long`, `this URL redirects more than 5 times`, `this URL points at a private address` (422) |
| Client uploads waiting to be used | 100 per person per collection, each link good for 15 minutes | `100 uploads wait for you to use them here; use or let some expire first` (429) |
| Signed download links | 2 hours by default, 7 days at most. Set with `signed_downloads.expires_in` on the storage |  |
| Folders inside folders | 64 deep | `would put a folder too deep; folders nest 64 levels at most` |

Filenames longer than 255 bytes, or with an extension over 32, are cut short rather than refused.

## `tachyon content`

| What | Limit | Past it |
|---|---|---|
| A Markdown or JSON file push reads | 2 MiB | `… is over 2 MiB` |
| Front matter | 64 KiB | `front matter is over 64 KiB` |
| Folders push follows | 32 deep | `more than 32 folders deep; content push stops there` |
| An image push uploads | The collection's `filesizeLimit`, else 1 GiB | |
| Documents pull takes from one collection | 100,000 | `--max-documents`, up to 100,000,000 |
| A file pull downloads | 1 GiB | `…: its file is over 1 GiB, more than pull downloads` |

Push has no limit on how many documents it sends. [Content as files](/content-files) covers both commands.
