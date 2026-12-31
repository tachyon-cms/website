---
title: HTTP API
description: How requests to the TachyonCMS v0.7.0 HTTP API work, and a table of every endpoint.
---

Every endpoint TachyonCMS v0.6.0 serves. The drafts, versions, scheduling, trash and upload endpoints are new in v0.3.0, the preview and share link endpoints in v0.4.0, one document's access in v0.5.0, and the delete preview, upload limits and many documents' access in v0.6.0, and each is marked as such. This page covers what they share and lists them all. Each area has its own page with a section per endpoint: [Sign-in and keys](/reference/http-api/auth), [Users and roles](/reference/http-api/users-and-roles), [Content types](/reference/http-api/collections), [Documents](/reference/http-api/documents), [Drafts and history](/reference/http-api/drafts-and-history) and [Uploads](/reference/http-api/uploads).

The guides explain the ideas behind them: [Sign-in](/sign-in), [API keys](/api-keys), [Roles](/roles), [Content types](/content-types), [Querying](/querying) and [Access rules](/access-rules).

## Requests and responses

- Every API path starts with `/api`. New in v0.5.0, the server also serves the [admin](/admin) under `/admin/`, and `GET /` and `GET /admin` answer `307` to `/admin/`. A file missing under `/admin/_app/` is a `404`, and any other path under `/admin/` gets the admin's page. Admin pages carry their own security headers; see [Security model](/security-model#the-admins-headers). The examples call `localhost:3000` and send `$TOKEN`, the Admin's bearer token from [`POST /api/auth/login`](/reference/http-api/auth#post-apiauthlogin), or `$AUTHOR_TOKEN`, an Author's.
- Request bodies are JSON with `content-type: application/json`, up to 10 MB. An [upload](/reference/http-api/uploads) can be `multipart/form-data` instead, up to its collection's file size limit.
- Responses are JSON. Errors are `application/problem+json`; see [Errors](/reference/errors).
- Every response carries an `x-request-id` header.
- New in v0.5.0, a `PATCH` to a document, a global or `/api/users/{id}` takes `Tachyon-If-Updated-At`: the `updatedAt` you last read. If what you're saving changed since, nothing is written and you get `409` with `code` `stale`. See [Save only what you read](/drafts#save-only-what-you-read).
- A request that runs for more than 30 seconds is stopped with a `503`. A request carrying a file gets `[uploads] timeout`, 10 minutes by default.
- Documents come back with `id`, `createdAt`, `updatedAt` and `status` besides their fields. `status` is `"published"`, except in a collection with [drafts](/drafts), where it can also say `"draft"` and published documents carry `publishedAt`. Keys are in alphabetical order.

### Credentials

Send one of these, or nothing:

| Credential | How | Notes |
|---|---|---|
| Session cookie | `__Host-tachyon_session`, set by sign-in | For browsers. A change (any method but `GET`, `HEAD` or `OPTIONS`) must also send an `Origin` matching [`public_url`](/reference/config#top-level-keys) or `allowed_origins`, or it's a `403`. An expired cookie counts as signed out. |
| Session token | `authorization: Bearer tcs_…` | From sign-in with `"bearer": true`. An ended session is a `401`. |
| API key | `authorization: Bearer tcy_…` | From [`POST /api/auth/keys`](/reference/http-api/auth#post-apiauthkeys). Acts as its owner, narrowed by its scopes. |
| Preview token | `authorization: Bearer tcp_…` | New in v0.4.0. From a [preview route](/reference/http-api/drafts-and-history#post-apicollectionidpreview). Reaches one document, as the user who asked for it, for five or ten minutes; anything else is a `404`. See [Live preview](/live-preview). |
| Share link | `authorization: Bearer tcl_…` and exactly one `Tachyon-Share: 1` | New in v0.4.0. From a [share route](/reference/http-api/drafts-and-history#post-apicollectionidshare). Reads one draft, as the user who minted it, until it expires or is revoked; anything else, or a missing header, is a `404`. See [Share links](/live-preview#share-links). |

### Who can call what

The **Who** row of each endpoint uses these terms:

| Term | Means |
|---|---|
| Anyone | No credentials needed. Read rules still decide what comes back. |
| Signed in | A session, or an API key with the `admin` scope. Other keys get a `403`. |
| Session | A session only. API keys are refused. |
| `users` ability | A role with `users: true` (Admin by default). Keys also need the `admin` scope. A role with this ability can do everything an Admin can. |
| `schemas` ability | A role with `schemas: true` (Admin by default). Keys also need the `admin` scope. |
| Content | The role's `content` ability, the collection's [access rules](/access-rules) and, for a key, its [scopes](/api-keys#scopes): `collection:read`, `collection:write`, `collection:publish`, `*:read`, `*:write`, `*:publish`, `collection:read:drafts`, `*:read:drafts`, `collection:share`, `*:share` or `admin`. |
| `readDrafts`, `readVersions`, `publish` | New in v0.3.0. Rights that follow the role's `content` ability unless a rule says otherwise. See [Rights](/reference/http-api/drafts-and-history#rights). |

Signed out, a refusal is a `401 Sign in first.`; signed in, it's a `403`.

Any endpoint can also return `400` for a body that isn't JSON, `401` for credentials that don't work, `413`, `500` and `503`. The **Errors** rows list the rest.

## All endpoints

| Method and path | Does | Who |
|---|---|---|
| [`GET /api/setup`](/reference/http-api/auth#get-apisetup) | Says whether setup is needed, and that it wants a token. | Anyone |
| [`POST /api/setup`](/reference/http-api/auth#post-apisetup) | Creates the first Admin. | Anyone with the setup token, once |
| [`POST /api/auth/login`](/reference/http-api/auth#post-apiauthlogin) | Signs in. | Anyone |
| [`POST /api/auth/logout`](/reference/http-api/auth#post-apiauthlogout) | Signs out. | Session |
| [`GET /api/auth/me`](/reference/http-api/auth#get-apiauthme) | Returns your account. | Signed in |
| [`GET /api/auth/sessions`](/reference/http-api/auth#get-apiauthsessions) | Lists your sessions. | Signed in |
| [`DELETE /api/auth/sessions/{id}`](/reference/http-api/auth#delete-apiauthsessionsid) | Ends one of your sessions. | Signed in |
| [`POST /api/auth/password`](/reference/http-api/auth#post-apiauthpassword) | Changes your password. | Session |
| [`GET /api/auth/keys`](/reference/http-api/auth#get-apiauthkeys) | Lists your API keys. | Session |
| [`POST /api/auth/keys`](/reference/http-api/auth#post-apiauthkeys) | Makes an API key. | Session |
| [`DELETE /api/auth/keys/{id}`](/reference/http-api/auth#delete-apiauthkeysid) | Revokes an API key. | Session |
| [`POST /api/auth/keys/{id}/rotate`](/reference/http-api/auth#post-apiauthkeysidrotate) | Replaces an API key. | Session |
| [`GET /api/users`](/reference/http-api/users-and-roles#get-apiusers) | Lists users. | `users` ability |
| [`POST /api/users`](/reference/http-api/users-and-roles#post-apiusers) | Creates a user. | `users` ability |
| [`GET /api/users/{id}`](/reference/http-api/users-and-roles#get-apiusersid) | Reads a user. | Yourself, or `users` ability |
| [`PATCH /api/users/{id}`](/reference/http-api/users-and-roles#patch-apiusersid) | Changes a user. | Yourself, or `users` ability |
| [`DELETE /api/users/{id}`](/reference/http-api/users-and-roles#delete-apiusersid) | Deletes a user. | `users` ability |
| [`GET /api/users/access`](/reference/http-api/users-and-roles#get-apiusersaccess) | Says what you may do with up to 100 accounts at once. New in v0.6.0. | Anyone `/api/access` lists `users` for |
| [`GET /api/admin/roles`](/reference/http-api/users-and-roles#get-apiadminroles) | Lists roles. | Signed in |
| [`POST /api/admin/roles`](/reference/http-api/users-and-roles#post-apiadminroles) | Adds a role. | `users` ability |
| [`PUT /api/admin/roles/{slug}`](/reference/http-api/users-and-roles#put-apiadminrolesslug) | Changes a custom role. | `users` ability |
| [`DELETE /api/admin/roles/{slug}`](/reference/http-api/users-and-roles#delete-apiadminrolesslug) | Removes a custom role. | `users` ability |
| [`GET /api/admin/collections`](/reference/http-api/collections#get-apiadmincollections) | Lists content types. | Signed in |
| [`POST /api/admin/collections`](/reference/http-api/collections#post-apiadmincollections) | Creates a content type. | `schemas` ability |
| [`GET /api/admin/collections/{slug}`](/reference/http-api/collections#get-apiadmincollectionsslug) | Reads a content type. | Signed in |
| [`PUT /api/admin/collections/{slug}`](/reference/http-api/collections#put-apiadmincollectionsslug) | Changes a content type. | `schemas` ability |
| [`POST /api/admin/collections/{slug}/preview`](/reference/http-api/collections#post-apiadmincollectionsslugpreview) | Previews a change. | `schemas` ability |
| [`GET /api/admin/jobs/{id}`](/reference/http-api/collections#get-apiadminjobsid) | Reads one job. New in v0.3.0, for a large schema create, change, preview or delete running as a job; [any job](/reference/http-api/jobs#one-job) for whoever manages users. | `schemas` ability for a schema job; `users` ability, and the `admin` scope for a key, for any job |
| [`GET /api/admin/jobs`](/reference/http-api/jobs#get-apiadminjobs) | Lists background jobs, failed ones included, with why they failed. | `users` ability, and the `admin` scope for a key |
| [`POST /api/admin/jobs/{id}/retry`](/reference/http-api/jobs#post-apiadminjobsidretry) | Puts a failed job back in the queue. | `users` ability, and the `admin` scope for a key |
| [`POST /api/admin/jobs/{id}/cancel`](/reference/http-api/jobs#post-apiadminjobsidcancel) | Cancels a job that hasn't started. | `users` ability, and the `admin` scope for a key |
| [`POST /api/admin/collections/{slug}/delete-preview`](/reference/http-api/collections#post-apiadmincollectionsslugdelete-preview) | New in v0.6.0. What deleting a collection or global would remove, and what depends on it. | `schemas` ability |
| [`DELETE /api/admin/collections/{slug}`](/reference/http-api/collections#delete-apiadmincollectionsslug) | Deletes a content type. Collections and globals from v0.6.0. | `schemas` ability |
| [`GET /api/admin/uploads`](/reference/http-api/collections#get-apiadminuploads) | New in v0.6.0. The storage names and upload limits a schema can use. | `schemas` ability |
| [`GET /api/access`](/reference/http-api/documents#get-apiaccess) | Says what you may do. | Anyone |
| [`GET /api/{collection}/{id}/access`](/reference/http-api/documents#get-apicollectionidaccess) | Says what you may do with one document. New in v0.5.0. | Anyone who can read it |
| [`GET /api/globals/{slug}/access`](/reference/http-api/documents#get-apiglobalsslugaccess) | Says what you may do with one global. New in v0.5.0. | Anyone |
| [`GET /api/{collection}/access`](/reference/http-api/documents#get-apicollectionaccess) | Says what you may do with up to 100 documents at once. New in v0.6.0. | Anyone `/api/access` lists the collection for |
| [`GET /api/globals/{slug}`](/reference/http-api/documents#get-apiglobalsslug) | Reads a global. | Content |
| [`PATCH /api/globals/{slug}`](/reference/http-api/documents#patch-apiglobalsslug) | Changes a global. | Content |
| [`GET /api/{collection}`](/reference/http-api/documents#get-apicollection) | Lists documents. | Content |
| [`POST /api/{collection}`](/reference/http-api/documents#post-apicollection) | Creates a document. | Content |
| [`GET /api/{collection}/{id}`](/reference/http-api/documents#get-apicollectionid) | Reads a document. | Content |
| [`PATCH /api/{collection}/{id}`](/reference/http-api/documents#patch-apicollectionid) | Changes a document. | Content |
| [`DELETE /api/{collection}/{id}`](/reference/http-api/documents#delete-apicollectionid) | Deletes a document. | Content |
| [`GET /api/{collection}/{id}/references`](/reference/http-api/documents#get-apicollectionidreferences) | Lists documents that link here. | Content |
| [`POST /api/{collection}/{id}/publish`](/reference/http-api/drafts-and-history#post-apicollectionidpublish) | Publishes a draft. New in v0.3.0. | `publish` |
| [`POST /api/{collection}/{id}/unpublish`](/reference/http-api/drafts-and-history#post-apicollectionidunpublish) | Takes a document down. New in v0.3.0. | `publish` |
| [`POST /api/globals/{slug}/publish`](/reference/http-api/drafts-and-history#post-apiglobalsslugpublish) | Publishes a global's draft. New in v0.3.0. | `publish` |
| [`POST /api/publish-batch`](/reference/http-api/drafts-and-history#post-apipublish-batch) | Publishes up to 100 drafts together, all or none. New in v0.4.0. | `publish` on each |
| [`POST /api/globals/{slug}/unpublish`](/reference/http-api/drafts-and-history#post-apiglobalsslugunpublish) | Takes a global down. New in v0.3.0. | `publish` |
| [`PUT /api/{collection}/{id}/schedule`](/reference/http-api/drafts-and-history#put-apicollectionidschedule) | Schedules a publish or unpublish. New in v0.3.0. | `publish` |
| [`GET /api/{collection}/{id}/schedule`](/reference/http-api/drafts-and-history#get-apicollectionidschedule) | Shows the schedule. New in v0.3.0. | `readDrafts` |
| [`DELETE /api/{collection}/{id}/schedule`](/reference/http-api/drafts-and-history#delete-apicollectionidschedule) | Cancels the schedule. New in v0.3.0. | `publish` |
| [`PUT /api/globals/{slug}/schedule`](/reference/http-api/drafts-and-history#put-apiglobalsslugschedule) | Schedules a global. New in v0.3.0. | `publish` |
| [`GET /api/globals/{slug}/schedule`](/reference/http-api/drafts-and-history#get-apiglobalsslugschedule) | Shows a global's schedule. New in v0.3.0. | `readDrafts` |
| [`DELETE /api/globals/{slug}/schedule`](/reference/http-api/drafts-and-history#delete-apiglobalsslugschedule) | Cancels a global's schedule. New in v0.3.0. | `publish` |
| [`POST /api/{collection}/{id}/preview`](/reference/http-api/drafts-and-history#post-apicollectionidpreview) | Fills a document's preview links and mints its tokens. New in v0.4.0. | Session, `readDrafts` |
| [`POST /api/globals/{slug}/preview`](/reference/http-api/drafts-and-history#post-apiglobalsslugpreview) | The same, for a global. New in v0.4.0. | Session, `readDrafts` |
| [`POST /api/{collection}/{id}/live-preview`](/reference/http-api/drafts-and-history#post-apicollectionidlive-preview) | Reads a document with unsaved changes over its draft. New in v0.4.0. | Session or its token, `readDrafts` |
| [`POST /api/globals/{slug}/live-preview`](/reference/http-api/drafts-and-history#post-apiglobalssluglive-preview) | The same, for a global. New in v0.4.0. | Session or its token, `readDrafts` |
| [`POST /api/{collection}/{id}/share`](/reference/http-api/drafts-and-history#post-apicollectionidshare) | Mints a share link to a document's draft. New in v0.4.0. | Session or `share` key, `publish` |
| [`GET /api/{collection}/{id}/share`](/reference/http-api/drafts-and-history#get-apicollectionidshare) | Lists the document's share links you can reach. New in v0.4.0. | Session or `share` key |
| [`DELETE /api/{collection}/{id}/share`](/reference/http-api/drafts-and-history#delete-apicollectionidshare) | Revokes the document's share links you can reach. New in v0.4.0. | Session or `share` key |
| [`DELETE /api/{collection}/{id}/share/{shareId}`](/reference/http-api/drafts-and-history#delete-apicollectionidshareshareid) | Revokes one share link. New in v0.4.0. | Session or `share` key |
| [`POST /api/globals/{slug}/share`](/reference/http-api/drafts-and-history#post-apiglobalsslugshare) | Mints a share link to a global's draft. New in v0.4.0. | Session or `share` key, `publish` |
| [`GET /api/globals/{slug}/share`](/reference/http-api/drafts-and-history#get-apiglobalsslugshare) | Lists a global's share links you can reach. New in v0.4.0. | Session or `share` key |
| [`DELETE /api/globals/{slug}/share`](/reference/http-api/drafts-and-history#delete-apiglobalsslugshare) | Revokes the global's share links you can reach. New in v0.4.0. | Session or `share` key |
| [`DELETE /api/globals/{slug}/share/{shareId}`](/reference/http-api/drafts-and-history#delete-apiglobalsslugshareshareid) | Revokes one share link on a global. New in v0.4.0. | Session or `share` key |
| [`GET /api/auth/shares`](/reference/http-api/drafts-and-history#get-apiauthshares) | Lists your own share links. New in v0.4.0. | Session or `share` key |
| [`DELETE /api/auth/shares`](/reference/http-api/drafts-and-history#delete-apiauthshares) | Revokes all your own share links. New in v0.4.0. | Session or `share` key |
| [`DELETE /api/auth/shares/{shareId}`](/reference/http-api/drafts-and-history#delete-apiauthsharesshareid) | Revokes one of your own share links. New in v0.4.0. | Session or `share` key |
| [`GET /api/{collection}/{id}/versions`](/reference/http-api/drafts-and-history#get-apicollectionidversions) | Lists a document's versions. New in v0.3.0. | `readVersions` |
| [`GET /api/{collection}/{id}/versions/{vid}`](/reference/http-api/drafts-and-history#get-apicollectionidversionsvid) | Reads one version. New in v0.3.0. | `readVersions` |
| [`POST /api/{collection}/{id}/versions/{vid}/restore`](/reference/http-api/drafts-and-history#post-apicollectionidversionsvidrestore) | Restores a version. New in v0.3.0. | Content, `readVersions` |
| [`GET /api/{collection}/{id}/diff`](/reference/http-api/drafts-and-history#get-apicollectioniddiff) | Compares two versions. New in v0.3.0. | `readVersions`, `readDrafts` |
| [`GET /api/globals/{slug}/versions`](/reference/http-api/drafts-and-history#get-apiglobalsslugversions) | Lists a global's versions. New in v0.3.0. | `readVersions` |
| [`GET /api/globals/{slug}/versions/{vid}`](/reference/http-api/drafts-and-history#get-apiglobalsslugversionsvid) | Reads one version of a global. New in v0.3.0. | `readVersions` |
| [`POST /api/globals/{slug}/versions/{vid}/restore`](/reference/http-api/drafts-and-history#post-apiglobalsslugversionsvidrestore) | Restores a version of a global. New in v0.3.0. | Content, `readVersions` |
| [`GET /api/globals/{slug}/diff`](/reference/http-api/drafts-and-history#get-apiglobalsslugdiff) | Compares two versions of a global. New in v0.3.0. | `readVersions`, `readDrafts` |
| [`GET /api/{collection}/trash`](/reference/http-api/drafts-and-history#get-apicollectiontrash) | Lists the trash. New in v0.3.0. | Content: `delete` |
| [`DELETE /api/{collection}/trash`](/reference/http-api/drafts-and-history#delete-apicollectiontrash) | Empties the trash. New in v0.3.0. | Content: `delete` |
| [`POST /api/{collection}/trash/{id}/restore`](/reference/http-api/drafts-and-history#post-apicollectiontrashidrestore) | Restores a document. New in v0.3.0. | Content: `delete` |
| [`DELETE /api/{collection}/trash/{id}`](/reference/http-api/drafts-and-history#delete-apicollectiontrashid) | Deletes a document for good. New in v0.3.0. | Content: `delete` |
| [`GET /api/{collection}/file/{filename}`](/reference/http-api/uploads#get-apicollectionfilefilename) | Serves a file. New in v0.3.0. | Content |
| [`POST /api/{collection}/upload-instructions`](/reference/http-api/uploads#post-apicollectionupload-instructions) | Signs a URL for a client upload. New in v0.3.0. | Content: `create` |
| [`POST /api/upload-instructions`](/reference/http-api/uploads#post-apiupload-instructions) | The same, naming the collection in the body. New in v0.3.0. | Content: `create` |
| [`GET /healthz`](#health-probes) | Says the process is up. | Anyone |
| [`GET /readyz`](#health-probes) | Says whether the server can do its work. | Anyone |

## Health probes

`/healthz` and `/readyz` are for load balancers and orchestrators. They sit outside `/api`, need no session, and answer `HEAD` as well as `GET`. No answer carries a version, host name or database name.

**`GET /healthz`** answers `200` while the process serves HTTP, and checks nothing else:

```json
{"status":"ok"}
```

**`GET /readyz`** answers `200` when every check passes:

```json
{"status":"ready"}
```

When one doesn't, it answers `503` as `application/problem+json`, with a `Retry-After: 5` header and each check's result in `checks`:

```json
{
  "checks": {
    "database": "ok",
    "draining": "draining",
    "migrations": "ok",
    "schemas": "ok",
    "starting": "ok"
  },
  "status": 503,
  "title": "Not ready",
  "type": "about:blank"
}
```

| Check | Passes when | Otherwise |
|---|---|---|
| `database` | Postgres answers a query. It gets about 2 seconds, however many tries it takes. | `failed` |
| `migrations` | Every migration this binary carries has run, and none failed. A database ahead of the binary passes, so servers on the old version stay ready during an upgrade. | `failed` |
| `schemas` | The connection that hears about schema changes from other servers is up, or has been down for less than 10 seconds. | `failed` |
| `starting` | Startup has finished. | `starting` |
| `draining` | The server isn't stopping. | `draining` |

The server holds one database connection for this check, outside the pool, so a full pool can't fail it. It reuses a result for 1 second, so a probe every second or two costs one query. `draining` is never cached: it turns on the moment the server gets `SIGTERM` or Ctrl+C. See [`shutdown_delay`](/configuration#server).
