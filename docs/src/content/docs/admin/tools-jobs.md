---
title: Tools › Jobs
description: Find out why a scheduled post didn't publish. The Jobs screen lists background work, what each row means, and what every failure sentence says.
sidebar:
  label: Tools › Jobs
---

You scheduled a post for 7am and it's still a draft at 9. Somewhere a [job](/reference/glossary#job) failed, and `Tools › Jobs` is where you find out which one and why.

Scheduled publishes and unpublishes, image sizes, file cleanups and large content type changes all run in the background as jobs. This screen lists them, newest first, with the reason on any that gave up. It reads the same data as the [jobs API](/reference/http-api/jobs).

It's read-only for now. There are no `Retry` or `Cancel` buttons on it yet; to retry a failed job or cancel a queued one, use the [retry](/reference/http-api/jobs#post-apiadminjobsidretry) and [cancel](/reference/http-api/jobs#post-apiadminjobsidcancel) endpoints.

## Who sees it

Whoever can manage users: an Admin with the built-in roles, or any [role of your own](/roles) with the `users` ability. They get a `Tools` heading in the sidebar with `Jobs` under it. Everyone else gets no menu entry, and if they open the address anyway, the screen says `You need permission to manage users to see jobs.` and nothing is fetched.

## Find the job

Across the top is a row of links, one per status, each with a count: `All`, `Queued`, `Running`, `Failed`, `Done` and `Cancelled`, as in `Failed (2)`. While a count is loading it shows `…`.

Open the screen with no status chosen and it picks for you. If anything failed in the last 7 days, you land on `Failed`. Otherwise you land on `All`. It decides once, when you arrive, so a refresh never moves you to another view.

Next to them, a `Kind` menu narrows the list to one sort of job, such as `Scheduled publish`. The default is `All kinds`. Changing the status or the kind takes you back to the first page. Below the table you can show 20, 50 or 100 jobs at a time.

With no jobs at all, the screen says `No jobs yet. Scheduled publishing, image sizes and large content type changes run here.` A status or kind with no jobs says `No jobs in this view.`

## Read a row

| Column | What it shows |
|---|---|
| `What` | The kind of job, and under it the document it works on, linked to that document. Jobs that don't work on a document show the kind alone. |
| `Status` | `Queued`, `Running`, `Failed`, `Done` or `Cancelled`. Failed is in red. |
| `When` | `Runs at 9:00 AM` for a queued job, with the date added when it isn't today, as in `Runs at Jan 5, 7:00 AM`. `Running` for one in progress. `Failed 5m ago`, `Done 2h ago` or `Cancelled yesterday` for the rest. |
| `Attempts` | `1 of 3`: runs so far, and how many it gets before it gives up. A job that never gives up, the storage sweep, shows the number alone. |
| `Scheduled by` | The email of the person who queued it. `Not recorded` when nobody did, or that account has gone. The server can't tell those two apart. |

The document's title is read the way you'd read the document. If you may not read it, or its title field, the row shows the kind alone.

On a narrow screen the column headings go and each cell is labelled instead.

### What the kinds are

| Shown as | Kind in the API |
|---|---|
| `Scheduled publish` | `publish` |
| `Scheduled unpublish` | `unpublish` |
| `Image sizes` | `image_sizes` |
| `Regenerate image sizes` | `regenerate_sizes` |
| `File details` | `file_attributes` |
| `File fingerprints` | `hash_files` |
| `File cleanup` | `file_cleanup` |
| `Storage sweep` | `file_cleanup_sweep` |
| `Content type change` | `schema_change` |
| `New content type` | `schema_create` |
| `Content type deletion` | `schema_delete` |
| `Content type preview` | `schema_preview` |

A kind from a newer server than the admin shows as its raw name.

## Why it failed

A row with an error has a `Details` button. It opens a line under the row, and a second press closes it. Screen readers hear the button as `Details` plus the job's name.

The line holds up to four things:

- A sentence for the error code, from the list below.
- For `invalid` and `refused`, the field errors, one per line as `slug: is required`.
- A count of the ones you can't see: `1 more problem is in a field you can't see.` Problems in fields your role can't read are counted and not shown.
- Where the job stands: `Attempt 1 failed. Trying again at 9:05 AM.` for a queued job that has failed before, `Waiting to try again at 9:05 AM.` for one that was put off without failing, or `Gave up after attempt 3.` for a failed one.

The sentences, with the code each one comes from. [Error codes](/reference/http-api/jobs#error-codes) in the API reference has the same list from the other side.

| Code | The screen says |
|---|---|
| `document_deleted` | `The document it was for was deleted first.` |
| `not_scheduled_by_anyone` | `Nobody scheduled it, so there was no one to run it as.` |
| `scheduler_removed` | `The person who scheduled it doesn't have an account any more.` |
| `refused` | `It was refused: whoever scheduled it can't do this now, or the document changed under it.` |
| `invalid` | `What it was changing didn't pass its checks when it ran.` |
| `schema_changed` | `Its content type changed before it could run.` |
| `deferred_too_often` | `Other work kept holding it up, so it stopped waiting.` |
| `lease_lost` | `The server stopped while it ran.` |
| `panicked` | `It hit a bug in the server and stopped.` |
| `fault` | `Something went wrong on the server.` |
| `unknown_kind` | `This server doesn't know how to run this kind of job.` |
| `storage` | `Reading or writing a stored file failed.` |
| `busy` | `The server was too busy to run it.` |

Any other code reads `It failed for a reason this admin doesn't know yet.`

A job runs as the person who scheduled it, so `scheduler_removed` and `refused` usually mean that person's access changed after they scheduled it. [Scheduling](/scheduling#what-happened-to-a-job) covers how scheduled publishes use these codes.

## It keeps itself current

While any job on the screen is `Queued` or `Running` and the tab is in front, the screen reads again every 5 seconds. Rows update where they are, so a row you've opened stays open and your place in the table stays put. Switch to another tab and it stops; come back and it carries on.

If a read fails, the rows you have stay and an error appears above them with a `Try again` button.

Finished and failed jobs stay listed for as long as [`keep_finished_days` and `keep_failed_days`](/configuration#jobs) allow: 30 days and 90 by default.

## What it doesn't do yet

- Retry and cancel buttons. Use the [API](/reference/http-api/jobs#what-can-be-retried-and-cancelled) for now.
- A count of failed jobs in the sidebar, or a notice on the dashboard.
