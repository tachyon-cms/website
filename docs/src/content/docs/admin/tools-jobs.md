---
title: Tools › Jobs
description: Find out why a scheduled post didn't publish. The Jobs screen lists background work, what each row means, and what every failure sentence says.
sidebar:
  label: Tools › Jobs
---

You scheduled a post for 7am and it's still a draft at 9. Somewhere a [job](/reference/glossary#job) failed, and `Tools › Jobs` is where you find out which one and why.

Scheduled publishes and unpublishes, image sizes, file cleanups and large content type changes all run in the background as jobs. This screen lists them, newest first, with the reason on any that gave up. A failed job can be retried from its row and a queued one canceled. A count of failures also shows in the sidebar and on the dashboard, so you hear about them without opening this screen. It reads the same data as the [jobs API](/reference/http-api/jobs), which has the full detail on every field and endpoint.

## Who sees it

Whoever can manage users: an Admin with the built-in roles, or any [role of your own](/roles) with the `users` ability. They get a `Tools` heading in the sidebar with `Jobs` under it, and they're the only ones who see the [failed-jobs count and notice](#the-failed-jobs-count). Everyone else gets no menu entry, and if they open the address anyway, the screen says `You need permission to manage users to see jobs.` and nothing is fetched.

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

Next to each name, a failed job shows `Retry` and a queued one shows `Cancel`, when there's something you can do. A row with an error also has `Details`. Screen readers hear each button with the job's name after it, such as `Retry Scheduled publish` and the post's title.

The document's title is read the way you'd read the document. If you may not read it, or its title field, the row shows the kind alone.

On a narrow screen the column headings go and each cell is labeled instead.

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
- A note when some are hidden: `It also failed on fields you can't see.` Problems in fields your role can't read aren't shown, and the note doesn't say how many there were.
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

## Retry a failed job

`Retry` shows on a failed job whose kind the server says can be retried. Press it and the job goes back in the queue. The screen says `Retried. It runs next.` and the row updates where it is.

Some failed jobs have no `Retry`, because their kind can't be retried. Their row shows `Details` and nothing else.

### Cancel a queued job

`Cancel` shows on a queued job whose kind the server says can be canceled. It asks first, because a canceled scheduled publish never publishes.

- The dialog is titled `Cancel this job?`
- It says `It won't run. A scheduled publish is unscheduled.` A screen reader hears the title and then that sentence.
- It has two buttons, `Keep it` and `Cancel job`. Focus starts on `Keep it`, and `Cancel job` is red.

Choose `Cancel job` and the screen says `Cancelled.` If the server refuses, its reason appears in the dialog and the dialog stays open. `Keep it` closes it and changes nothing.

### Where the Retry and Cancel buttons show

On a wide screen with a mouse and no touch screen, they appear when you hover over the row or tab into it. On anything else they're always visible, a phone, a narrow window, or a laptop with a touch screen, so a tap never lands on a button that isn't there yet.

### When retrying isn't safe

A scheduled publish that failed at 7am may sit for a day. If someone edited the post in between, retrying it could publish the older version. So the server refuses a retry when what the job works on has changed since it failed, and the screen tells you what to do instead.

For a post, a notice above the table says `This post changed after the job failed, so retrying could publish an older version. Schedule it again from the post.` with an `Open the post` link. Schedule it again from there.

For a content type change, new content type or content type deletion, it says `This content type changed after the job failed, so retrying could apply an older version. Make the change again from Content types.` with an `Open Content types` link.

A job with no document shows the sentence and no link. The notice takes focus. The API calls this refusal [`changed_since`](/reference/http-api/jobs#retry-refusals).

### When the server refuses

Every refusal gets a sentence of its own. A refused `Retry` shows it in a notice above the table, and the notice takes focus. A refused `Cancel` shows it inside the dialog.

| Code | The screen says |
|---|---|
| `not_failed` | `This job isn't failed any more, so there's nothing to retry.` |
| `not_retryable` | `This kind of job can't be retried.` |
| `newer_pending` | `A newer job for the same thing is already waiting to run, so this one can't go back in the queue.` |
| `running` | `This job is running now, and a running job can't be stopped.` |
| `not_queued` | `This job isn't waiting to run any more, so there's nothing to cancel.` |
| `not_cancellable` | `This kind of job has to finish, so it can't be cancelled.` |

The first three come from `Retry`, with `changed_since` above. The last three come from `Cancel`. The [retry](/reference/http-api/jobs#retry-refusals) and [cancel](/reference/http-api/jobs#cancel-refusals) refusals in the API reference say when each happens. For a code this admin doesn't know, the screen shows the server's own text.

A job that has been cleaned up while you looked at it answers with a `404`, and the screen says `This job is gone. It may have been cleaned up.` and reads the list again. That one isn't a refusal, so it has no code in the table.

### Where focus goes

After `Retry` or `Cancel` goes through, focus stays on that row if it's still in the view. If the row left it, as a retried job does in `Failed`, focus moves to the next row, then the one before, then the `Jobs` heading. A refused `Retry` takes focus in its notice. Close the cancel dialog and focus returns to the `Cancel` you pressed.

After any of these, the counts at the top and the list are read again.

## The failed-jobs count

You shouldn't have to open `Jobs` to find out something failed. If you can manage users, the screen watches for you.

- In the sidebar, a number appears next to `Tools` and `Jobs`. Screen readers skip the numbers and hear the link instead: `Jobs, 2 failed`.
- On the dashboard, a notice reads `2 jobs failed in the last 7 days.` (`1 job failed in the last 7 days.` for one), with a `Review jobs` link to the `Failed` view and a `Dismiss` button.

Both count jobs that failed in the last 7 days and that you haven't seen yet. They disappear when there's nothing new, and come back when something else fails.

You've seen failures in two ways. Press `Dismiss` on the notice; focus moves to the dashboard heading, and the sidebar number goes too. Or open `Failed` with no kind chosen and on its first page, which shows the newest failure. Choosing a kind, or going to page 2, doesn't count, because you may not have seen the newest one.

What you've seen is remembered for your account in this browser. Another person who signs in on the same browser has their own, and so do you in another browser or after clearing site data. If the browser won't keep it (a private window, say), the count shows the whole week again each time.

The count is read after you sign in and then at most every 5 minutes as you move around the admin. It doesn't update while you sit on one screen. A failed read leaves the old number where it was.

Retry a job and it fails again, and it counts again, even if you'd dismissed it before. A retry that works isn't counted, since the job is no longer failed.

## It keeps itself current

While any job on the screen is `Queued` or `Running` and the tab is in front, the screen reads again every 5 seconds. Rows update where they are, so a row you've opened stays open and your place in the table stays put. Switch to another tab and it stops; come back and it carries on.

If a read fails, the rows you have stay and an error appears above them with a `Try again` button.

Finished and failed jobs stay listed for as long as [`keep_finished_days` and `keep_failed_days`](/configuration#jobs) allow: 30 days and 90 by default.
