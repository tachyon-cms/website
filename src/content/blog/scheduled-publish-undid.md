---
title: 'A scheduled publish put the typo back'
description: "Schedule a post for tomorrow, fix a typo today, and tomorrow the typo is back. Three bugs about time, and the one question that would have caught them."
date: 2027-01-14T14:00:00Z
image: /media/blog/scheduled-publish-undid/card.png
imageAlt: 'A scheduled publish put the typo back. Today: schedule draft A. Today: publish fix B. Tomorrow: the job ships A over B.'
---

Schedule a post for tomorrow. Spot a typo, fix it, and hit Publish today. Tomorrow the scheduled job runs, and your post goes back to the version from before the fix. Nothing tells you.

That was TachyonCMS until v0.5.0. It's the worst of three bugs we've fixed around drafts and scheduling, and they have something in common. Each one was a question of time that the code answered for the wrong copy of a document: a job that remembered a moment you'd moved past, a status that forgot a job existed, and a timestamp that would have told the public about a save they couldn't see.

## The job that shipped yesterday's draft

A scheduled publish ships the draft as it stood when you scheduled it, not as it stands when the time comes. That part is on purpose. Whoever scheduled the post reviewed a particular draft. If later edits could ride along, nobody would have reviewed what goes live. So `PUT /schedule` takes a snapshot of the draft, records it as a version, and the `publish:{id}` job publishes that version.

Good rule. The bug was in what could cancel it. Rescheduling did, and so did `DELETE /schedule`, trashing the document, and turning drafts off. Publishing by hand didn't. Neither did a batch publish, and neither did a manual unpublish. So the job sat there with its older snapshot, waited for its time, and put it back over the copy you'd just made live. Take a post down by hand and the schedule put it back up, the same way.

There was a second way to get stuck. The schedule endpoint happily took an `unpublishAt` that came before the `publishAt`. The unpublish ran first, found a draft, and failed for good with "isn't published". Then the publish ran and left the post live, with nothing left to take it down.

[#460](https://github.com/tachyon-cms/tachyoncms/pull/460) settled it with one rule: what you do by hand wins over what's scheduled.

- Publishing by hand, on its own or in a batch, cancels the pending publish in the same transaction, under the document's lock. The scheduled unpublish stays, since that's when your live copy is meant to expire.
- A `skipUnchanged` publish that finds nothing to write cancels it too. That one's sneaky. It used to roll back without touching the job, which then shipped a snapshot of an edit you'd since undone.
- Unpublishing by hand cancels both. The publish would undo it, and the unpublish could only fail.
- An unpublish at or before the publish is a `422` now. Each side is checked against the one already stored, so sending them one at a time won't get around it.
- And an unpublish job that finds nothing live finishes as `done` instead of failing.

What about a job that's already running when you press Publish? Both sides take the document's lock first. If your publish gets there first, the job finds itself canceled when it goes to finish, and ships nothing. There's a test for exactly that moment: it holds the job after a worker has claimed it and before it locks the document, lands a manual publish, then lets the job go.

The first four tests in that PR failed on main. One of them is the whole story in a few lines of code. Schedule, edit, publish by hand, run what's due. On main, the old title came back.

## The post that never read as scheduled

The second bug was quieter. Scheduling a draft queued a `publish` job and left the document reading `draft`. So `where[_status][equals]=scheduled` matched nothing, and the admin's Scheduled tab counted 0. Always.

How does a filter that never matches anything get past the tests? Because the only tests for it set the status column by hand. Nothing outside tests ever wrote `scheduled`. The admin's edit screen had even worked around it, with a comment that read "The server never stores `scheduled` yet". The list tab trusted the server, and the server didn't know.

The obvious fix is to store it: set the column to `scheduled` when the job is queued. Then count the ways a job can end. It runs. It's replaced. It's canceled by `DELETE`, by `publishAt: null`, by a manual publish, by a manual unpublish, by the trash, by turning drafts off. It fails in the worker, outside the document's lock. Every one of those would have to set the column back, and agree with every other server sharing the database. Miss one and a post reads `scheduled` for good.

So [#548](https://github.com/tachyon-cms/tachyoncms/pull/548), which closed [#547](https://github.com/tachyon-cms/tachyoncms/issues/547) and shipped in v0.6.0, doesn't store it. It works it out from the job. A draft with a publish job queued or running reads as `scheduled`, in filters, counts, single reads, lists, joins and populated links. The job row was already what `GET …/schedule` reads, so it stays the one place the answer lives.

Working it out on every read has a cost, and the PR measured it on 50,000 posts. The first version, a SQL function, took many times as long to count the drafts as a stored column would have. What shipped comes close to the stored column. What shipped is a plain `CASE` with one subquery that Postgres runs once per query, plus a partial index that holds only pending publish jobs. A test checks the query plan really uses that index, so a later change can't quietly undo it.

One edge we chose on purpose: a live post with an update scheduled stays `published`. It's live. The publish box says so, and shows the `Scheduled for …` line beside it.

## The save nobody published, and the timestamp that would have told

The third bug is the oldest, and the only one you never ran. Drafts had been on main for three days when we caught it: on a collection with drafts, every save moved `updatedAt`, a draft-only save included, and published reads showed it.

Think about what that would have meant for a public site. Readers would watch a post's `updatedAt` tick while its content stayed put. Worse, `sort=-updatedAt`, or a filter on it, would list exactly which posts somebody was working on. The draft's text would stay private. Its timing wouldn't.

[#192](https://github.com/tachyon-cms/tachyoncms/pull/192) gave the published copy its own clock, and went out in v0.3.0, the same release as drafts. A new column records when the published copy last changed: a save without drafts, a publish, or a restore from the trash that brings the published copy back. Published reads, filters, sorts, cursors, populated links and joins use it. Draft reads keep the old one, so editors still see their own saves. The migration started every row from its existing `updatedAt`, which is right for everything written before drafts existed. With the fix reverted, the new test fails on its first published read.

Writing that test turned up another bug, too: filters on `createdAt` and `updatedAt` cut the value to milliseconds, though both are stored to the microsecond. It got its own issue rather than riding along.

<figure>
  <a href="/media/blog/scheduled-publish-undid/infographic.png"><picture><source type="image/avif" srcset="/media/blog/scheduled-publish-undid/infographic-680.avif 680w, /media/blog/scheduled-publish-undid/infographic-1000.avif 1000w, /media/blog/scheduled-publish-undid/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/scheduled-publish-undid/infographic-680.webp 680w, /media/blog/scheduled-publish-undid/infographic-1000.webp 1000w, /media/blog/scheduled-publish-undid/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/scheduled-publish-undid/infographic.png" alt="Three bugs in time. A scheduled publish ships the draft as it was when you scheduled it. That's on purpose. What was missing was anything telling the job you'd moved on. The same schedule, before and after v0.5.0. Before: schedule draft A for tomorrow, and the job keeps a snapshot of A; fix a typo and publish B by hand, and the job stays queued; tomorrow the job runs and ships A over B. After: schedule draft A for tomorrow, and the job keeps a snapshot of A; publish B by hand, and the pending publish is canceled under the same lock; B stays live, and a scheduled unpublish still runs. Three bugs, three fixes. One, the revert: a manual publish, batch publish or unpublish never canceled the scheduled job; now what you do by hand wins. v0.5.0, #460. Two, never scheduled: a scheduled draft still read draft; now scheduled is worked out from the pending job, not stored. v0.6.0, #548. Three, a leaky clock: a draft-only save moved the updatedAt published reads showed; caught before release, the published copy now keeps its own. v0.3.0, #192." width="1600" height="1473" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Three bugs in time, and the release that fixed each one.</figcaption>
</figure>

## Store it, or work it out?

Put the last two side by side and they seem to disagree. #192 added a column. #548 refused one.

They don't, really. The published copy's timestamp changes only when the published copy is written, and there are three ways to write it. Set it at those three writes and there's nothing else to keep in step. "Scheduled" is different. It's true for exactly as long as a job is pending, and a job can stop being pending in nine ways, one of them a failed run in a worker that doesn't hold the document's lock. Add a few servers sharing one database. Store that and you've signed up to keep a copy in step with a fact that lives somewhere else.

And the revert? That was the same mistake from the other side. The job held on to a moment, the draft as it was when you scheduled it, and nothing told it the world had moved on. The snapshot was right. What was missing was the line from "you published by hand" back to "so this job is done".

If you're building anything with a timer in it, that's the question we'd ask of every piece of state: when this stops being true, who finds out? If the answer is "whoever remembers to tell it", you'll get a bug like one of these. We got three.

The whole contract is in the [scheduling docs](https://docs.tachyoncms.com/scheduling/#publishing-or-unpublishing-by-hand), including what a scheduled publish ships and why a manual one wins.
