---
title: Errors
description: The problem+json error format TachyonCMS uses, every status it returns, and the messages behind them.
---

Every error from the API is a JSON object with the content type `application/problem+json`, in the format of [RFC 9457](https://www.rfc-editor.org/info/rfc9457/). The status and `title` say what kind of problem it is, and `detail` says what went wrong.

```json
{
  "detail": "unknown query parameter `filter`",
  "requestId": "01a18491-017e-731c-863e-064c9439f5a5",
  "status": 400,
  "title": "Bad request",
  "type": "about:blank"
}
```

## Members

| Member | Type | Present | Description |
|---|---|---|---|
| `type` | string | always | Always `about:blank`: the status and title are the whole classification. |
| `title` | string | always | The status's title, from the table below. |
| `status` | number | always | The HTTP status code, repeated. |
| `requestId` | string | always | The request's ID, also sent in the `x-request-id` header and written to every log line for the request. |
| `detail` | string | most errors | What went wrong, in a sentence you can show a person. Absent from `404`, `405`, `422` and `500`. |
| `errors` | array | `422` only | One `{"path", "message"}` object per problem. |
| `preview` | object | `409 Confirmation required` only | What a schema change would do. See [Content types](/content-types#rename-a-field). |

A request can send its own `x-request-id` of up to 128 letters, digits, `-` and `_`. The server keeps it instead of making one, so you can follow a request from a proxy to the logs.

## Statuses

| Status | Title | Returned when |
|---|---|---|
| `400` | Bad request | The body isn't JSON or has the wrong shape, or a query parameter is unknown or malformed. |
| `401` | Unauthorized | Nobody is signed in and the request needs someone to be, or the credentials sent don't work. |
| `403` | Forbidden | The caller is known but may not do this: their role, an access rule or a key's scopes refuse it. |
| `404` | Not found | No such route, collection, global or document, or one the caller can't read. A malformed ID is a `404` too, and so is a [preview token or share link](/live-preview) used anywhere it doesn't reach. |
| `405` | Method not allowed | The route exists, but not with this method. |
| `409` | Conflict | The request clashes with stored data: setup already done, a slug or role that exists, a document other documents link to, a shared block a schema still names, unpublishing what isn't published, turning drafts off with unpublished drafts, or a write that collided with another. |
| `409` | Confirmation required | A schema change would remove or retype fields, leave documents that won't validate, or hide a field that live documents' slugs were copied from. Send it again with `"confirm": true`. |
| `413` | Content too large | The body is over 10 MB, or a file is over its collection's limit. |
| `415` | Unsupported media type | A file of a type its collection doesn't take, or an executable or script. |
| `416` | Range not satisfiable | A `Range` that starts past the end of a file. |
| `422` | Validation failed | A document, schema, account or key doesn't pass its checks. |
| `429` | Too many requests | 100 client uploads already wait for you in that collection (`Retry-After` says when one expires), or one address is over a [rate limit](#rate-limits). |
| `500` | Internal server error | Something failed on the server. The cause is logged with the `requestId`, never sent. |
| `503` | Service unavailable | A request with a bad credential, while the server can't reach its [rate counts](#rate-limits). The request ran for more than 30 seconds and was stopped. The server is [at its cap on requests in flight](#too-many-requests-at-once). Try again. Also a file being written while you read it, or a storage that can't sign links for now. During startup, every path: see [While the server starts](#while-the-server-starts). |

A route that checks or sets a password can also answer `429 Too many requests`, ``Too many passwords are being checked right now; try again in a moment.``, with `Retry-After: 1`, when the server is too busy hashing passwords. See [Wrong passwords and lockout](/sign-in#wrong-passwords-and-lockout).

An address with too many wrong passwords across accounts gets `429 Too many requests`, ``Too many wrong passwords from your network. Try again later.``, with `Retry-After` set to the seconds until its lock ends. The limits are in the same section.

## Rate limits

One address that writes anonymously or presents bad credentials faster than [`[limits]`](/configuration#limits) allows gets `429`:

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 12
Content-Type: application/problem+json

{"type":"about:blank","title":"Too many requests","status":429,"detail":"Too many requests from your network. Try again later.","code":"rate_limited","requestId":"…"}
```

`Retry-After` is the whole seconds until the next request would be let through, never more than the limit's window. Wait that long and send it again; match on `code`, not the text. A refused request's body isn't read. For `credential_failures`, only the request that carried the bad credential is refused: valid requests from the same address still work.

While the server can't reach its counts, a request with a bad credential gets `503 Service unavailable`, ``the server is busy; try again in a moment``, with `Retry-After: 1`. Anonymous writes aren't refused in that case; they go through.

The `429` for an address with too many wrong passwords, and for a busy password check, are separate and described above. `setup_done`, the `409` for a second setup, now carries `"code": "setup_done"`.

## Too many requests at once

A server works on only so many requests at a time. Past [`max_in_flight`](/configuration#requests-in-flight), or past `anonymous_in_flight` for a caller who isn't signed in, a request is refused at once rather than queued:

```http
HTTP/1.1 503 Service Unavailable
Retry-After: 1
Content-Type: application/problem+json

{"type":"about:blank","title":"Service unavailable","status":503,"detail":"The server is busy.","requestId":"…"}
```

Wait a second and send it again. A busy `503` has no `code`; tell it from the others by its `detail`. `/healthz` and `/readyz` still answer. An address that a rate limit has already refused gets its `429` and real `Retry-After`, not this. See [Troubleshooting](/troubleshooting#request-errors) if it keeps happening.

## While the server starts

`tachyon serve` opens its port before it runs migrations. Until the migrations have run and the app is built, every path except `/healthz` and `/readyz` answers `503 Service unavailable` as `application/problem+json`:

```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/problem+json
Retry-After: 5
```

```json
{
  "type": "about:blank",
  "title": "Service unavailable",
  "status": 503,
  "detail": "The server is starting up."
}
```

The answer carries the usual security headers and an `X-Request-Id`, like any other. The `/api` paths answer it too, and so does `/admin/`.

Wait the 5 seconds `Retry-After` says, then send the same request again. It's safe to retry, because the server hasn't read it. A long migration means several tries; a server that never gets past this is failing its migrations and is about to exit, which your orchestrator will report. Don't treat the `503` as a failed write or a reason to sign in again.

Once the server is ready, requests reach the app and `/readyz` answers `200`. `/readyz` says `"starting": "starting"` in `checks` until then, and `/healthz` answers `200` throughout. See [Health probes](/reference/http-api#health-probes) and [While it migrates](/upgrading#while-it-migrates).

## Validation errors

A `422` lists every problem at once. `path` is a dotted path to the field, with list rows by position, such as `links.0.url`. An empty `path` means the body as a whole, or, for a schema, the schema as a whole with the field named in the message.

```json
{
  "errors": [
    {
      "message": "is required",
      "path": "title"
    },
    {
      "message": "expected a list",
      "path": "tags"
    }
  ],
  "requestId": "01a18491-0171-7206-8221-f7a2ec928076",
  "status": 422,
  "title": "Validation failed",
  "type": "about:blank"
}
```

A document's `422` lists at most 1,000 problems. When there are more, a last entry with an empty `path` says `and more errors, not listed`. Fix what you see and send it again. A 10 MB body of bad rows could otherwise answer with millions of errors. Only problems on fields you can read count towards the 1,000. Problems on fields you can't read become one entry with an empty `path`, ``a field you can't see needs fixing; ask someone who can see it``, however many there are.

A [schedule](/scheduling) whose unpublish is due at or before its publish is a `422` too, new in v0.5.0: `unpublishAt` with `must be after publishAt`, or `publishAt` with `must be before unpublishAt` when you sent only `publishAt`.

The messages for each field type are in [Field types](/reference/field-types#validation-messages). In rich text, `path` names the node, such as `body.content.1.content.0.marks.0.attrs.href`. Rich text sent as Markdown adds the line to the message, `line 3: …`. See [When Markdown is refused](/markdown-input#when-markdown-is-refused).

## Common messages

These are the `detail` texts you're most likely to meet, by status.

### `400`

| Detail | Cause |
|---|---|
| `` Expected request with `Content-Type: application/json` `` | A body sent without that header. |
| `Failed to parse the request body as JSON: …` | A body that isn't valid JSON. |
| `` unknown field `remember`, expected one of `email`, `password`, `bearer` `` | A key the endpoint doesn't take. Sign-in, setup, password, key, role and schema-change bodies refuse unknown keys. |
| `` unknown query parameter `filter` `` | A query parameter the endpoint doesn't take. |
| `limit must be at least 1`, `page must be at least 1`, `depth must be between 0 and 5`, `count must be true or false` | A list parameter out of range. |
| `use either page or after, not both`, `after isn't a valid cursor`, `after doesn't match this sort; start again without it` | A cursor problem. See [Page through results](/querying#page-through-results). |
| `where[…]: …`, `sort: …` | A filter or sort that doesn't fit the collection. See [Filters and sorting](/reference/filters#errors). |
| ``field `title`: unknown variant `string`, expected one of `text`, … `` | A schema with an unknown field type, or an unknown rich text feature. |
| `format must be json, html, markdown or text` | A `format` other than those four. New in v0.2.0. |
| `` `draft`: `users` has no drafts ``, `` `posts` has no drafts `` | `draft=true`, on a read or the file route, or a publish or schedule, where drafts are off. New in v0.3.0. |
| `` `categories` keeps no versions `` | A versions route where versions are off. New in v0.3.0. |
| `rotate and previewToken can't be asked together.` | A [preview](/live-preview#let-your-site-read-the-draft) body with both. New in v0.4.0. |
| `The body must be a JSON object.`, `expiresIn can be 60 to 604800 seconds (7 days).`, `note can be at most 200 characters, with no control or bidi characters.`, `` `x` isn't asked here; send expiresIn and note. `` | A [share link](/live-preview#share-links) body that doesn't fit. New in v0.4.0. |
| `` `posts` has no drafts, so there's nothing to share before publishing. `` | Sharing in a collection or global without drafts. New in v0.4.0. |
| `` `draft` must be true or false ``, `` `autosave` must be true or false `` | Those parameters with any other value. New in v0.3.0. |
| `` `autosave`: `series` doesn't autosave `` | `PATCH ?autosave=true` where autosave is off. New in v0.3.0. |
| `` `to` is required: a version ID, `draft` or `published` `` | A diff without `from` or `to`. New in v0.3.0. |
| ``unknown key `at`; use publishAt or unpublishAt`` | A schedule body with another key. New in v0.3.0. |
| ``the answer would be over 32 MiB with its links, joins and virtual fields filled in; ask for a lower `depth`, fewer fields with `select` or `populate`, or `joins=false` `` | A read, or a [live preview](/live-preview), that would copy in more than 32 MiB of linked, joined and virtual values. A write is saved and answers as a `depth=0` read instead. See [How big an answer can get](/relationships#how-big-an-answer-can-get). New in v0.4.0. |

### `401`

| Detail | Cause |
|---|---|
| `Sign in first.` | No credentials, for something that needs them. |
| `Email or password is wrong.` | A failed sign-in, including a locked account. |
| `This session has ended. Sign in again.` | A bearer session token that expired or was signed out, or a session that ends while a preview route mints its tokens. |
| `This API key isn't valid, or has expired or been revoked.` | An API key that doesn't work, including one replaced by rotation. |
| `Use Authorization: Bearer followed by an API key or a session token.` | An `Authorization` header in any other form. |
| `This preview token isn't valid, or has expired.` | A [preview token](/live-preview#how-long-tokens-last) past its five or ten minutes, or whose session ended, or a [share link](/live-preview#what-ends-a-link) that has ended. New in v0.4.0. |
| `Sign in again.` | Your role, session or key changed while a share link was being minted. New in v0.4.0. |

A session cookie that has expired counts as signed out rather than a `401`, since browsers keep sending old cookies.

### `403`

| Detail | Cause |
|---|---|
| `You don't have permission to do this.` | The role, an access rule or the key's scopes refuse the action. |
| `You can only change documents you created.` | An Author changing or deleting someone else's document. |
| `` `draft`: you don't have permission to read the drafts of `posts` `` | `draft=true` without `readDrafts`. New in v0.3.0. |
| `An access rule doesn't let you change this document.` | An update or delete rule that the document doesn't match. |
| ``You don't have permission to write `author`.`` | A field rule refuses a field in the body. |
| `where[…]: you can't filter or sort by a field you can't read` | Before v0.3.0, a filter or sort on a field a rule hides. Since v0.3.0, that's the `400` for an unknown field instead. |
| `The setup token is missing or wrong. It's in the server log, or run tachyon setup-token on the host.` | `POST /api/setup` with no `token`, or the wrong one, while no account exists. It carries `"code": "setup_token"`. |
| `This request came from another site.` | A change signed by the session cookie, from an origin other than `public_url` or `allowed_origins`. New in v0.5.0, it carries `"code": "origin"`, which no other `403` does. |
| `This API key can't do that; it needs the admin scope.` | A key without the `admin` scope, on a route for your own account, sessions, roles or content types, except reading content types, where a key without the scope gets the pruned list instead. |
| `Only a role that can manage users can make a key with the admin scope.` | Making a key with the `admin` scope without the `users` ability. New wording in v0.4.0; v0.3.0 said `Only an Admin can make a key with the admin scope.` for the same check. |
| `Manage API keys from a signed-in session, not with another key.` | Any `/api/auth/keys` route called with a key. |
| `Previews are for signed-in users, not API keys.` | An API key on a [preview or live preview route](/reference/http-api/drafts-and-history#previews). New in v0.4.0. |
| ``You don't have permission to preview the drafts of `posts`.`` | A preview or live preview without `readDrafts` on that collection. New in v0.4.0. |
| ``This API key can't share `posts`; it needs the posts:share scope.`` | A key without `posts:share`, `*:share` or `admin` on a [share route](/reference/http-api/drafts-and-history#share-links). New in v0.4.0. |
| `Only someone who can publish this document can share it.` | Sharing a draft you can read but not publish. New in v0.4.0. |
| `You can only see and change your own account.` | Reading or changing another user without the `users` ability. |
| `Only an Admin can give out abilities you don't have yourself.` | A caller other than an Admin giving out the `admin` role, or a role that can do more than theirs, to a user or by adding or editing a role. |
| `Only an Admin can change or delete an account able to do more than yours.` | A caller other than an Admin changing or deleting an Admin's account, or one whose role can do more than theirs. |

### `409`

| Detail | Cause |
|---|---|
| `Setup has already been done. Sign in instead.` | `POST /api/setup` after the first account exists. |
| ``collection `posts` already exists``, ``role `reviewer` already exists`` | Creating something under a slug that's taken. From v0.6.0 a content type's carries `"code": "taken"`. |
| `1 other document links to this one; remove that link first` | Deleting a document that others link to. Callers other than an unscoped Admin get the count left out. |
| `This is the last Admin. Make someone else an Admin first.` | Deleting the last Admin, or giving them another role. |
| ``Some users have the role `reviewer`. Give them another role first.`` | Deleting a role that's in use. |
| ``access rules in posts name the role `reviewer`; change them first`` | Deleting a role an access rule names. |
| `` `editor` is a built-in role and can't be changed or removed. `` | Changing or deleting a built-in role. |
| `This collection's fields just changed. Reload and try again.` | A write that raced a schema change. A server that hadn't yet heard of a change made on another server catches up and runs most writes again instead; see [With several servers](/content-types#with-several-servers). |
| ``pages uses the shared block `cta`; remove it there first`` | Deleting a [shared block](/blocks#delete-a-shared-block) a schema names. New in v0.2.0. |
| `` `pages` isn't a shared block; collections and globals can't be deleted yet `` | `DELETE /api/admin/collections/{slug}` on a collection or global, before v0.6.0. |
| `posts can't be deleted while other schemas depend on it: pages.featured links here. Change those first.` | Deleting a collection or global that another schema links to, joins, reads or filters on. Its `code` is `referenced`, and `referrers` lists them. New in v0.6.0. |
| `Deleting notes removes 2 documents, 2 versions and 0 files. Send it again with confirm=true to go ahead.` | Deleting a collection or global that holds anything, without `confirm=true`. Its `code` is `confirm`. New in v0.6.0. |
| `users is built in and can't be deleted.` | Deleting, or asking to delete, `users` or `folders`. New in v0.6.0. |
| `Posts changed since you opened it. Reload it and try again.` | A schema change, preview or delete sent with a `schemaVersion` that's no longer stored. Its `code` is `stale`. New in v0.6.0. |
| `` `01a1aeda-…` isn't published `` | Unpublishing a document or global that isn't published. New in v0.3.0. |
| `3 documents have unpublished drafts; publish or delete them first` | Turning drafts off while drafts differ from what's published. No `confirm` overrides it. New in v0.3.0. From v0.6.0 its `code` is `drafts`. |
| `Another change to the same documents got in the way; try again.` | A write that met another in the database, a deadlock or serialization failure. Nothing was saved; retry. New in v0.3.0. |
| `the schedule changed at the same time; try again` | Two schedule changes to one document at once. New in v0.3.0. |
| `This document changed since you read it.` | A publish whose `updatedAt` no longer matches the draft, or a `PATCH` whose [`Tachyon-If-Updated-At`](/drafts#save-only-what-you-read) no longer matches what's stored. Its `code` is `stale`. New wording in v0.5.0; a publish said `the draft changed since you read it` before. Match on `code`, not the text. |
| `Set [live_preview] site_url to preview.` | A preview, live preview or share link minted on a server without [`site_url`](/reference/config#live_preview). New in v0.4.0. |
| `You have 200 live share links; revoke some first.` | A 201st live [share link](/live-preview#who-can-share). New in v0.4.0. |
| `a document with this value already exists` | A unique value that's taken, where no single field can be named. Usually this comes as a `422` on the field instead. |

### Job refusals

Retrying a failed job or cancelling a queued one answers `409` with one of these as its `code`. Match on the code. See [Retry refusals](/reference/http-api/jobs#retry-refusals) and [Cancel refusals](/reference/http-api/jobs#cancel-refusals).

| `code` | Cause |
|---|---|
| `not_failed` | `POST /api/admin/jobs/{id}/retry` on a job that hasn't failed. |
| `not_retryable` | The job's kind can't be retried. |
| `changed_since` | What the failed job works on changed after it failed. |
| `newer_pending` | Another job for the same thing is already queued. |
| `running` | `POST /api/admin/jobs/{id}/cancel` on a job a worker has. |
| `not_queued` | The job to cancel has already finished. |
| `not_cancellable` | The job's kind can't be cancelled. |

## Examples

A route that doesn't exist, and a method a route doesn't take, have no `detail`:

```json
{
  "requestId": "01a18491-0197-76a2-b27d-4d6938fc9282",
  "status": 404,
  "title": "Not found",
  "type": "about:blank"
}
```

```json
{
  "requestId": "01a18491-0195-7752-b0bb-f2c734383a0f",
  "status": 405,
  "title": "Method not allowed",
  "type": "about:blank"
}
```

A body over 10 MB:

```json
{
  "detail": "the request body is over 10 MB",
  "requestId": "01a18491-019d-7531-9c64-de26c6eaa996",
  "status": 413,
  "title": "Content too large",
  "type": "about:blank"
}
```

A request stopped after 30 seconds has the `detail` `the request took too long; try again`.
