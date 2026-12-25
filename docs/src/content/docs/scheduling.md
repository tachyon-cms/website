---
title: Scheduled publishing
description: Publish and unpublish at a set time, what a scheduled publish ships, the workers that run it, and why a rotated key's schedules fail. New in v0.3.0.
---

Want the post out at nine on Monday and gone at the end of the month, without anyone awake to press the button? Schedule it. TachyonCMS runs the publish and the unpublish itself, as the person who set them up.

Scheduled publishing arrived in v0.3.0.

Scheduling works on collections and globals with [drafts](/drafts) on.

## Set a schedule

`PUT /api/{collection}/{id}/schedule` takes `publishAt`, `unpublishAt` or both:

```sh
curl -X PUT localhost:3000/api/posts/01a1aeda-247d-7036-8c3e-6858c3682b86/schedule \
  -H "authorization: Bearer $ED_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"publishAt": "2026-12-07T09:00:00Z", "unpublishAt": "2026-12-31T23:59:00Z"}'
```

```json
{
  "publishAt": "2026-12-07T09:00:00Z",
  "unpublishAt": "2026-12-31T23:59:00Z"
}
```

Each side takes an RFC 3339 time within the next 10 years. Leave one out and it stays as it was. Send `null` and it's cancelled:

```sh
curl -X PUT localhost:3000/api/posts/01a1aeda-247d-7036-8c3e-6858c3682b86/schedule \
  -H "authorization: Bearer $ED_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"unpublishAt": null}'
```

```json
{
  "publishAt": "2026-12-07T09:00:00Z",
  "unpublishAt": null
}
```

A new time replaces the old one; there's at most one pending publish and one pending unpublish per document. `GET` on the same path shows what's pending, and `DELETE` cancels both and answers `204` with no body.

Times that don't fit are a `422`. Each error sits on the side it's about; the ordering rule below says which side that is:

| Sent | Message |
|---|---|
| A time that has passed | `must be in the future` |
| More than 10 years ahead | `must be at most 10 years from now` |
| Anything but an RFC 3339 time or `null`, such as `"monday"` | `must be an RFC 3339 date and time, or null` |
| An unpublish at or before the publish, new in v0.5.0 | `must be after publishAt` |
| Only `publishAt`, at or after the unpublish already scheduled, new in v0.5.0 | `must be before unpublishAt` |

The unpublish has to come after the publish. A side you leave out counts as whatever is already scheduled, so sending one side at a time won't get round it. The error sits on `unpublishAt`, unless `publishAt` is all you sent; then it's on `publishAt`. Why refuse? An unpublish that ran first would find nothing live, and the publish after it would stay up with nothing left to take it down.

A key other than `publishAt` or `unpublishAt` is a `400`. A global schedules at `/api/globals/{slug}/schedule`.

## See what's scheduled across a list

New in v0.8.0, a list or a read of a document carries `_scheduled` on each document with something pending, so you don't need one schedule request per post. It holds `publishAt`, `unpublishAt` or both, whichever is pending:

```sh
curl 'localhost:3000/api/posts?draft=true&sort=_publishAt&select[title]=true' \
  -H "authorization: Bearer $ED_TOKEN"
```

```json
{
  "docs": [
    {
      "_scheduled": {
        "publishAt": "2026-12-07T09:00:00Z",
        "unpublishAt": "2026-12-31T23:59:00Z"
      },
      "id": "01a1aeda-247d-7036-8c3e-6858c3682b86",
      "title": "What is new this month"
    }
  ],
  "hasNextPage": false,
  "limit": 10,
  "page": 1
}
```

`_scheduled` shows only where you may read the document's draft, since a schedule ships the draft. It isn't a field: `select` doesn't hide it, linked documents never carry it, and it can't be written.

`sort=_publishAt` lists what publishes soonest first, and `-_publishAt` latest first. Documents with nothing pending come last either way, and so do those whose draft you can't read, so the order gives nothing away. It needs `readDrafts`, and it pages with `page`, not `after`. This is what the admin's `Scheduled` tab uses for its [`Publishes` column](/admin/writing-and-publishing#find-what-youre-after).

## What a scheduled publish ships

A scheduled publish ships the draft as it stood when you scheduled it. Edits made since then wait for the next publish.

That's on purpose. Whoever scheduled the post reviewed a particular draft; if a later edit could ride along, nobody would have reviewed what goes live. So scheduling takes a snapshot of the draft, checks it the way a publish would (a missing `required` field is a `422` now, not a failed job later), and records it as a `draft` [version](/versions).

Here Ed schedules a post, then edits its draft before the time comes:

```sh
curl -X PUT localhost:3000/api/posts/01a1aedc-2c31-7697-aa59-17d4d7287d39/schedule \
  -H "authorization: Bearer $ED_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"publishAt": "2026-11-06T03:17:11Z"}'

curl -X PATCH localhost:3000/api/posts/01a1aedc-2c31-7697-aa59-17d4d7287d39 \
  -H "authorization: Bearer $ED_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"body": "Second draft, written after scheduling."}'
```

Once the time has passed, the public reads the body as it was scheduled (trimmed to three keys):

```json
{
  "body": "First draft.",
  "publishedAt": "2026-11-06T03:17:11.812999Z",
  "status": "published"
}
```

The draft still holds `"Second draft, written after scheduling."`. To ship that too, publish again or schedule again.

When a job runs, it checks the snapshot again: every link has to reach a published document the scheduler can read, and unique values have to be free. Trashing the document cancels both sides of its schedule. A scheduled job runs even while someone has the document open in the admin: jobs don't check [locks](/admin/locking).

## Publishing or unpublishing by hand

What you do by hand wins over what's scheduled. Publish a document yourself, on its own, in a [batch](/drafts#drafts-that-link-each-other) or as a global, and its pending scheduled publish is cancelled in the same step. That's true even when `skipUnchanged` finds nothing to publish. Left alone, the job would ship its older snapshot over the copy you just put live, and before v0.5.0 that's what happened. A scheduled unpublish stays, because it's when your live copy expires.

Unpublishing by hand cancels both sides. The scheduled publish would put the document back up, and the scheduled unpublish would have nothing left to take down.

Want a post off the site for the weekend and back on Monday? That takes two steps, since a schedule can't hold an unpublish before its publish. Take it down first, by hand or with `unpublishAt`. Once it's down, schedule the `publishAt`.

An unpublish job that finds nothing live, say one scheduled on a draft that was never published, finishes as `done`. Before v0.5.0 it failed.

## Who can schedule

Setting, changing and cancelling a schedule take the `publish` right, so an Author can't. Seeing a schedule takes `readDrafts`.

When a job's time comes, it acts as whoever scheduled it, as they are then: their role, their access rules, and their key's scopes if a key scheduled it. If they've been removed or have lost the right, the job fails and isn't retried, and nothing is published. Only a fault on the server's side, such as the database being out of reach, is tried again.

### Rotating or revoking a key fails its schedules

A schedule made with an [API key](/api-keys) runs only while that exact key is live and still belongs to the same user. Rotating the key, revoking it, or letting it expire fails everything it scheduled.

That's deliberate. A key usually gets rotated because it leaked, and nothing it queued should fire afterwards. After a rotation, schedule again with the new key.

Here a `posts:publish` key scheduled two posts, and Ed rotated it before either time came. Both jobs failed when their time arrived, with this in the `jobs` table:

```text
  kind   | state  | attempts |                                     last_error
---------+--------+----------+------------------------------------------------------------------------------------
 publish | failed |        1 | the API key that scheduled it was revoked or has expired, or its owner was removed
 publish | failed |        1 | the API key that scheduled it was revoked or has expired, or its owner was removed
```

A schedule made from a signed-in session isn't tied to that session. It runs as the user for as long as they exist and keep the right.

## The workers

Workers inside `tachyon serve` run the schedules. There are two unless you set `workers` under `[jobs]`:

```toml
[jobs]
workers = 3
```

or `TACHYON_JOBS__WORKERS=3` in the environment. An idle worker looks for due jobs every second, so a job runs within a second or so of its time.

The count can be at most 16, but the database pool decides the real limit. A worker running a [large schema change](/content-types#large-changes-run-as-a-job) can hold three of the pool's connections, and requests need one left over, so the workers need `3 × workers + 1` connections. The pool has 10 unless you raise [`database_pool`](/configuration#database_pool), which makes 3 the most that starts by default. `0` runs no workers on this server: schedules are still accepted and wait until a server with workers picks them up. `tachyon serve` stops at startup, before it listens, on a count that doesn't fit:

```text
Error: jobs.workers is 4, but the database pool has 10 connections; each worker can hold three and requests need one, so use at most 3 or raise database_pool to 13
```

```text
Error: jobs.workers is 17; it can be at most 16
```

Several servers can share one database. Each job runs once, whichever server's worker takes it. A server that stops mid-job gives its workers up to 30 seconds to finish; a job cut off runs again once its 60-second lease runs out.

## What happened to a job

Finished jobs, whether they ran, failed or were cancelled (by a new time, `DELETE`, or a publish or unpublish by hand), stay in the `jobs` table for 30 days, with `state` and `last_error`, so you can see what happened:

```sh
psql "$DATABASE_URL" -c "select kind, state, attempts, last_error, run_at from jobs order by run_at desc limit 10"
```

`state` is `queued`, `running`, `done`, `failed` or `cancelled`. After 30 days, the workers clear finished jobs away as they go, so a server running with `workers = 0` leaves them be. There's no API for the `jobs` table yet.
