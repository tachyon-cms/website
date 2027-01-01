---
title: Jobs API
description: "The jobs endpoints: list background jobs, read one, retry a failed job, cancel a queued one, and what each failure and refusal code means."
sidebar:
  label: Jobs
---

Part of the [HTTP API](/reference/http-api) reference. [Requests and responses](/reference/http-api#requests-and-responses) covers what every endpoint shares, and [Who can call what](/reference/http-api#who-can-call-what) explains the **Who** rows.

Scheduled publishes, image sizes, file cleanups and large schema changes run as [jobs](/reference/glossary#job). These endpoints show you which ones are waiting, which finished, and which gave up, and why. Two of them act: you can [retry](#post-apiadminjobsidretry) a job that failed, and [cancel](#post-apiadminjobsidcancel) one that hasn't started.

A job that finished or was canceled stays listed for 30 days, and a failed one for 90, so a failure is still there when you get to it. [`keep_finished_days` and `keep_failed_days`](/configuration#jobs) change both. Workers clear older ones away.

## Read jobs

### `GET /api/admin/jobs`

Lists jobs.

| | |
|---|---|
| Who | `users` ability. A key needs the `admin` scope too. |
| Returns | `200` and a page of jobs |
| Errors | `400` a bad parameter; `401`; `403` |

#### Query parameters

| Parameter | Description |
|---|---|
| `state` | `queued`, `running`, `done`, `failed` or `cancelled`. Anything else is a `400`. |
| `kind` | One job kind, such as `publish`. |
| `since`, `until` | RFC 3339 times, both ends included. They compare against `finishedAt` for `done`, `failed` and `cancelled`, against `runAt` for `queued` and `running`, and against whichever of the two a job has when you don't set `state`. |
| `after` | A job ID. Returns jobs newer than that one. With `state=failed`, returns jobs that failed later than that one. |
| `page` | Defaults to `1`. Must be at least `1`. |
| `limit` | Defaults to `20`. Values over `100` become `100`. `0` returns only the count. |

A parameter that isn't in the table, one given twice, a time that isn't RFC 3339, an `after` that isn't a UUID, a `page` or `limit` that isn't a whole number, a negative `limit` or a `page` below `1` is a `400`.

#### Order

`state=failed` lists the latest failure first. Every other list is newest job first, by ID.

#### Response

```sh
curl 'localhost:3000/api/admin/jobs?state=failed&since=2027-01-04T00:00:00Z' \
  -H "authorization: Bearer $TOKEN"
```

```json
{
  "docs": [
    {
      "id": "01a18491-2c04-7e61-8f3b-5e7d4d0e1a90",
      "kind": "publish",
      "state": "failed",
      "attempts": 1,
      "maxAttempts": 3,
      "runAt": "2027-01-05T07:00:00Z",
      "createdAt": "2027-01-02T16:12:09Z",
      "finishedAt": "2027-01-05T07:00:01Z",
      "document": {
        "collection": "posts",
        "id": "01a18491-0224-77b7-b789-10e9e8eb6fd8",
        "title": "Spring launch"
      },
      "createdBy": {
        "id": "01a18491-00f3-720f-af03-776242b88d3c",
        "email": "ed@example.com"
      },
      "error": {
        "code": "invalid",
        "problem": {
          "type": "about:blank",
          "title": "Validation failed",
          "status": 422,
          "errors": [{ "path": "slug", "message": "is required" }],
          "hiddenErrors": true
        }
      },
      "canRetry": true,
      "canCancel": false
    }
  ],
  "totalDocs": 1,
  "page": 1,
  "limit": 20,
  "hasNextPage": false
}
```

With `limit=0` the answer is `{"totalDocs": 3}` and nothing else, which is a cheap way to badge a count.

#### The job object

| Field | Type | Description |
|---|---|---|
| `id` | string | The job's ID. |
| `kind` | string | What the job does. |
| `state` | string | `queued`, `running`, `done`, `failed` or `cancelled`. |
| `attempts` | number | Runs so far. |
| `maxAttempts` | number | Runs before the job gives up. |
| `runAt` | string | When the job is due. |
| `createdAt` | string | When it was queued. |
| `finishedAt` | string or null | When it ended. `null` until then. |
| `document` | object or null | The document the job works on, as `{collection, id, title}`. `null` for a job that works on none. |
| `createdBy` | object or null | The user who queued it, as `{id, email}`. `null` when nobody did, or the account is gone. |
| `error` | object or null | Why the last run failed. `null` for a job that hasn't failed. |
| `canRetry` | boolean | `true` when the job has failed and [its kind can be retried](#what-can-be-retried-and-canceled). It doesn't promise the retry will go through: a [`changed_since`](#retry-refusals) is only found when you try. |
| `canCancel` | boolean | `true` when the job is queued and [its kind can be canceled](#what-can-be-retried-and-canceled). |

A row never carries the job's payload, its stored result, its dedupe key or the server's log of the run.

##### `document.title`

The title is read the way you would read the document. If you may read its drafts, it comes from the draft. Otherwise it comes from the published copy. It uses the collection's `admin.useAsTitle` field, or the first of `title` and `name` that holds a non-empty string or a number, and only if you may read that field.

The title is `null` when you can't read the document, when the title field is hidden from you, when the document is in the trash, and when it's gone. The `collection` and `id` still show.

##### `error`

Always has a `code`: one of the [codes below](#error-codes). A job that failed and will run again carries the code of its last run until it finishes, and a job that succeeds carries none.

For `invalid` and `refused`, `error` also has a `problem`, as long as you can read the document's draft, or its published copy in a collection without drafts. The problem holds `type`, `title`, `status`, `code` and `errors`. Each entry in `errors` is a path and a message.

Errors on fields you can't read are left out of `errors`, and `hiddenErrors` is `true` to say some were. It's never a count, and it's missing when none were left out. For any other code, or when you can't read the document, you get the code alone.

### One job

`GET /api/admin/jobs/{id}` reads one job. It's the endpoint the content-types builder polls for a schema job, so [its section](/reference/http-api/collections#get-apiadminjobsid) sits with the collections endpoints. Anyone who manages users can read any job with it.

| | |
|---|---|
| Who | `users` ability; a key needs the `admin` scope. A schema job also answers to the `schemas` ability. |
| Returns | `200` and one job, shaped as above |
| Errors | `401`; `403`; `404` an ID that's not a job, or a job you may not read |

```sh
curl localhost:3000/api/admin/jobs/01a18491-2c04-7e61-8f3b-5e7d4d0e1a90 \
  -H "authorization: Bearer $TOKEN"
```

Schema jobs keep the shape the content-types builder polls: `id`, `kind`, `state`, `attempts`, `runAt`, `finishedAt` and `result`, as in [`GET /api/admin/jobs/{id}`](/reference/http-api/collections#get-apiadminjobsid). Anyone with the `schemas` ability gets that shape for `schema_create`, `schema_change`, `schema_preview` and `schema_delete`, including an Admin. A role that can edit schemas but not manage users reads those four kinds and gets a `404` for any other.

## What can be retried and canceled

Each kind of job has a policy. `canRetry` and `canCancel` in every row follow it.

| Kinds | Retry | Cancel |
|---|---|---|
| `file_cleanup`, `file_cleanup_sweep`, `image_sizes`, `regenerate_sizes`, `file_attributes`, `hash_files` | Yes | No |
| `publish`, `unpublish` | Yes, if nothing changed since it failed | Yes |
| `schema_change`, `schema_create`, `schema_delete` | Yes, if the content type hasn't changed since | No |
| `schema_preview` | No | Yes |
| A job set to retry forever, and any kind this server doesn't know | No | No |

A retry applies only to a `failed` job, and a cancel only to a `queued` one. Both answer with the job's row, as `GET /api/admin/jobs/{id}` would, and both are open to whoever may list jobs: the `users` ability, with the `admin` scope for a key. Anyone else gets a `403`. An ID that isn't a job is a `404`.

### `POST /api/admin/jobs/{id}/retry`

Puts a failed job back in the queue.

| | |
|---|---|
| Who | `users` ability. A key needs the `admin` scope too. |
| Returns | `200` and the job, now `queued` |
| Errors | `401`; `403`; `404`; `409` a [refusal](#retry-refusals) |

```sh
curl -X POST localhost:3000/api/admin/jobs/01a18491-2c04-7e61-8f3b-5e7d4d0e1a90/retry \
  -H "authorization: Bearer $TOKEN"
```

The job goes back to `queued` and is due at once. Its last result, its error code and any deferral are cleared. `attempts` stays as it was, and `maxAttempts` is raised to `attempts` plus 5, so the job gets five more runs.

The job still runs as the person who first queued it, not as you. Whatever that person may do now is what it may do, and if they've lost the right or been removed, it fails again with `scheduler_removed`. Each retry writes a `job.retried` entry to the audit log with your account.

A worker left over from the failed run can't finish the retried job. Two retries sent together requeue it once, and the second gets `not_failed`.

For a `publish` or `unpublish`, the check runs while the document is locked, so no edit can land between the check and the requeue.

#### Retry refusals

Every refusal is a `409` with a `code`. Match on that, not the text.

| Code | When |
|---|---|
| `not_failed` | The job isn't failed: it's queued, running, done or canceled. Also what the second of two simultaneous retries gets. |
| `not_retryable` | Its kind can't be retried, or it's set to retry forever. A schema job that recorded no content type version can't be checked, so it lands here too. |
| `changed_since` | What the job works on moved after it failed. For a publish or unpublish: the document was edited, published, trashed or deleted, a later job was queued for it, or its content type changed. For a schema job: the content type changed. Look at the document, then queue the change again if you still want it. |
| `newer_pending` | Another job for the same thing is already queued. |

### `POST /api/admin/jobs/{id}/cancel`

Cancels a job that hasn't started.

| | |
|---|---|
| Who | `users` ability. A key needs the `admin` scope too. |
| Returns | `200` and the job, now `cancelled` |
| Errors | `401`; `403`; `404`; `409` a [refusal](#cancel-refusals) |

```sh
curl -X POST localhost:3000/api/admin/jobs/01a18491-2c04-7e61-8f3b-5e7d4d0e1a90/cancel \
  -H "authorization: Bearer $TOKEN"
```

Canceling a scheduled publish or unpublish stops only that job. The document's other scheduled job stays, and its `scheduled` status clears once nothing is pending. The document's lock is taken first, the way a write takes it. Each cancel writes a `job.cancelled` entry to the audit log with your account.

#### Cancel refusals

| Code | When |
|---|---|
| `running` | A worker has the job. `Can't stop a running job.` Also what you get when a worker claims it a moment before your cancel lands. |
| `not_queued` | The job has already finished: done, failed or canceled. |
| `not_cancellable` | Its kind can't be canceled. |

## Error codes

Every failed run records one of these.

| Code | What it means for you |
|---|---|
| `document_deleted` | The document, or the file, was removed before the job could use it. Nothing is left to do. |
| `not_scheduled_by_anyone` | No user is on record as having queued the job, so there was nobody to run it as. |
| `scheduler_removed` | The person who scheduled it was removed, or lost the right to do it, before it ran. Nothing was published. |
| `refused` | The request was turned down. That can be a missing right, and it can be something else: a file still in use, or a document that changed under it. The `problem` says which. |
| `invalid` | The change wouldn't pass validation when the job ran, for example a required field is empty. The `problem` lists the fields. |
| `schema_changed` | The content type changed while the job ran. Queue the change again. |
| `deferred_too_often` | The job kept being put off, and ran out of tries before it got its turn. |
| `lease_lost` | The server running it stopped or stalled before it finished, and it did so again on the last attempt. |
| `panicked` | The job crashed the code that ran it. This is a bug: [report it](https://github.com/tachyon-cms/tachyoncms/issues). |
| `fault` | A problem on the server's side, such as the database being out of reach. The job is tried again until it runs out of attempts. |
| `unknown_kind` | No code on this server knows how to run the job. |
| `storage` | A stored file wasn't what the database said it was, so the job stopped rather than work from it. |
| `busy` | Other work held what the job needed, such as a write to the same file. It waits and tries again. |

`invalid` and `refused` are the only codes that keep a problem.

See [What happened to a job](/scheduling#what-happened-to-a-job) for how scheduled publishes use these.
