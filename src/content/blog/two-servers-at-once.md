---
title: 'Two servers started at once and waited for each other'
description: 'A migration lock, a concurrent index build and two servers starting together. What each lock does, why they deadlocked, and what we built instead.'
date: 2027-01-06T14:00:00Z
image: /media/blog/two-servers-at-once/card.png
imageAlt: 'Two servers started at once and waited for each other. Server A holds the migration lock and builds an index concurrently; server B waits for the lock inside a statement, holding a snapshot. A waits on B, and B waits on A.'
---

Start one TachyonCMS server and it comes up fine. Start two against the same database in the same moment, and one of them would have failed to start, leaving a broken index on the biggest table you have.

It never shipped. It came close, though. The change that would have caused it had already been approved when the deadlock turned up, still in review, before it merged. Then the same two locks bit three more times in the days that followed. Here's what each lock does, how they caught each other, and what we built instead.

## Three indexes on a busy table

The admin's default list is newest edit first, and nothing indexed `updated_at`, so every first page sorted the whole collection. The fix ([#584](https://github.com/tachyon-cms/tachyoncms/pull/584)) was three indexes on `documents`: one for the draft's `updated_at`, one for the published copy's own update time, and one for `created_at`.

`documents` holds every document on the site. On a site that's been running a while, it's the big one, and it's the one you can least afford to freeze. A plain `CREATE INDEX` takes a `SHARE` lock on its table, which blocks every insert, update and delete until the build ends. `CREATE INDEX CONCURRENTLY` doesn't. It builds in phases and commits between them, and before moving on it waits for every transaction still holding an older snapshot of the table. Writes carry on throughout.

Those commits in the middle are why Postgres refuses to run a concurrent build inside a transaction block. It has to commit its own work partway through, and it can't commit yours. sqlx, which runs our migrations, wraps each one in a transaction unless the file's first line is `-- no-transaction`.

So the first version did the textbook thing. Three migrations, each starting `-- no-transaction`, each a `CREATE INDEX CONCURRENTLY IF NOT EXISTS`, plus a repair step for the well-known trap: a build cut short leaves an invalid index, and `IF NOT EXISTS` sees the name and skips it. It looked right, and it was approved.

## Two locks, one cycle

Neither of the two locks involved looks dangerous on its own.

The first is the migration lock. A starting server runs any pending migrations, and so that two servers never run the same one twice, sqlx first takes a Postgres advisory lock. An advisory lock is a lock on a number rather than on a table. Postgres doesn't know what the number means, only who holds it. sqlx takes it with `pg_advisory_lock`, which blocks: the second server's `SELECT` sits there, mid-statement, until the first lets go.

The second is hidden inside the concurrent build: that wait for older snapshots. And here's the catch. A statement that's blocked is still a statement in progress, and it holds its snapshot the whole time it waits.

Start two servers together and this happens:

1. Server A takes the migration lock and starts building an index concurrently.
2. Server B asks for the migration lock and waits, inside a statement, holding a snapshot.
3. A's build reaches the phase where it waits out older snapshots. B's is one of them.
4. B is waiting for A's lock. A won't release it until the build ends. The build is waiting for B.

Nobody can move, so Postgres's deadlock detector steps in and cancels one side. When the same cycle showed up in a test two days later, the log put it in two lines:

```
Process A waits for ExclusiveLock on advisory lock [...]; blocked by process B.
Process B waits for ShareLock on virtual transaction ...; blocked by process A.
```

In the migration's case, what Postgres kills is the build. Server A's migration fails, so its start fails with it, and the cut-short build leaves an invalid index on `documents`. Two replicas are enough. No load, no bad luck beyond timing: a deploy that brings up two servers at once would do it.

Even with one server, a build inside the start waits behind any old snapshot in the database: a running `pg_dump`, a transaction somebody left idle. The start would hang on someone else's backup.

## Get the build out of the start

We can't change how sqlx takes its lock. We could change where the build happens.

The three migrations were deleted; they'd never shipped. The indexes are now built by `ensure_time_indexes`, in the background heal that runs after start and already reconciles each collection's own indexes. Three things make it safe.

It takes the build lock by polling. That's TachyonCMS's own advisory lock, key `0x7461636879696478`, which spells "tachyidx" in ASCII if you're curious. `pg_try_advisory_lock` answers at once, yes or no, and on a no the server sleeps and asks again. Between tries it isn't in a statement, so it holds no snapshot, so a build on the other server has nothing of ours to wait for. The cycle needs a waiter with a snapshot. There isn't one any more. The comment above the function says it in a sentence:

```rust
/// Takes the session advisory lock `key`, trying again until it's free rather than waiting
/// in a statement: a statement waiting holds a snapshot, which a concurrent index build
/// waits out, while the build's session may hold the lock it waits for.
```

It looks only once it holds the lock. Then it drops any invalid index and any leftover of an interrupted `REINDEX CONCURRENTLY` (the `_ccnew` and `_ccold` copies), builds what's missing and leaves healthy indexes alone. Run it twice, crash it halfway, run it on two servers at once: it ends in the same place.

It builds one index at a time. The lock is released between builds and left free a little longer than a waiter's poll, so a schema change queued behind it waits out one build, not three.

And the start doesn't wait for any of it. Until the indexes exist, lists come back correct at the old speed. A server can't fail to start because of these indexes now.

## How it's tested

`ensure_builds_the_time_indexes_once_and_repairs_them` runs two `ensure_time_indexes` calls at once on a fresh database, under a 60-second timeout, and both have to finish. Then it breaks things on purpose. It marks one index invalid, drops another and plants leftovers: an invalid `_ccnew`, a `_ccold` and a numbered `_ccnew1`. One more call has to leave all three indexes valid and every leftover gone. A call over three healthy indexes has to leave them alone, down to the OIDs.

`a_waiter_gets_the_build_lock_between_time_indexes` holds the build lock from a second session as the builds start, lets go, polls for it, and checks that it gets back in before the third index is built. Take out the pause between builds and it fails.

## Then it bit three more times

Moving the builds fixed the start. It also meant indexes now got built while the server was answering requests: two of something at once, by definition.

A schema change answered with an error after it had saved ([#585](https://github.com/tachyon-cms/tachyoncms/issues/585)). Change a content type so it needs a new index, and the server commits the change, then builds the index in the same request. That build waited for the build lock with no deadline. If another build held it, the three time indexes on the first start after an upgrade, say, the request sat there until the 30-second request timeout cut it off. You'd get an error for a change that had in fact saved. Meanwhile the request held one of the limited slots schema saves share, so other saves could be turned away too. This one turned up while the deadlock fix was in review.

[#586](https://github.com/tachyon-cms/tachyoncms/pull/586) bounds the wait at three seconds. Past that, the collection goes to a background worker and the answer is a success carrying `"indexesPending": true`. The admin adds a line: "Lists may be slower for a while: its indexes are still being built." One worker on one connection serves every queued collection, since builds take turns on `documents` anyway. A build that fails after the commit is logged and retried at the next start, rather than turning a saved change into an error.

Then a test made the very mistake we'd just fixed ([#599](https://github.com/tachyon-cms/tachyoncms/pull/599)). The helper that holds the build lock in the schema change tests took it with a blocking `pg_advisory_lock`, while startup's background build ran alongside. Same cycle: that test is where the two log lines above came from. On Postgres 16, under load, 4 of 27 runs failed. The helper polls now, the way the server does, and it went 0 for 100 on both 16 and 18.

A day later, another test ([#619](https://github.com/tachyon-cms/tachyoncms/pull/619)) built a plain `CREATE UNIQUE INDEX` on `documents` right after a schema change, and met the server's own concurrent builds. A plain build racing a concurrent one can deadlock as well. The test now retries its build on `40P01`, up to ten times. Any other error still fails it at once.

## A check for the next migration

One more thing came out of it, about a different failure on the same table. Our older migrations built their indexes inside the migration's transaction, with a plain `CREATE INDEX`. That was fine while no deployed database held content. It isn't now.

[#615](https://github.com/tachyon-cms/tachyoncms/pull/615) adds `scripts/check_migrations.py`, which CI runs on every migration newer than the last one we shipped. It fails a migration that builds an index on a table the same file doesn't create without `CONCURRENTLY`, and one that uses `CONCURRENTLY` without `-- no-transaction` as its first line, which Postgres would refuse at run time anyway. Shipped migrations are left alone, because deployed databases have recorded their checksums.

If you've read this far, you'll have spotted the tension. The check's answer, a concurrent build in a `-- no-transaction` migration, is the shape this whole story started with. For a table that has to keep taking writes, it's still the better of the two, and it's still exposed to two servers starting together. That's why the three time indexes went to the heal instead, and why the heal is where we'd look first for the next one.

<figure>
  <a href="/media/blog/two-servers-at-once/infographic.png"><picture><source type="image/avif" srcset="/media/blog/two-servers-at-once/infographic-680.avif 680w, /media/blog/two-servers-at-once/infographic-1000.avif 1000w, /media/blog/two-servers-at-once/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/two-servers-at-once/infographic-680.webp 680w, /media/blog/two-servers-at-once/infographic-1000.webp 1000w, /media/blog/two-servers-at-once/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/two-servers-at-once/infographic.png" alt="Two servers started at once and waited for each other. Two locks that look harmless alone form a cycle when two servers start on one database together; it was caught in review, before it merged. Before, with the indexes built by a migration: server A takes sqlx's migration lock and runs CREATE INDEX CONCURRENTLY; server B asks for the same lock with a blocking pg_advisory_lock and waits inside a statement, holding a snapshot; A's build waits for older snapshots to end, and B's is one; Postgres kills the build, A's start fails, and an invalid index is left behind. After, built in the background heal: the start never waits on the build, and lists are correct at the old speed until the indexes exist; the build lock is taken by polling pg_try_advisory_lock, so a waiter holds no snapshot; what's there is read once the lock is held, invalid indexes and leftovers are dropped and missing ones built; one index at a time, so a schema change waits out one build, not three. The deadlock log: process A waits for ExclusiveLock on advisory lock, blocked by process B; process B waits for ShareLock on virtual transaction, blocked by process A. What followed: pull request 586, a saved change answered with an error, now waits three seconds at most and answers with indexesPending true; pull request 599, a test took the build lock with a blocking call, 4 of 27 runs failed on Postgres 16, 0 of 100 after; pull request 619, a test's plain unique index build raced a concurrent one and now retries on 40P01 up to ten times; pull request 615, a CI check fails a new migration that indexes an existing table without CONCURRENTLY, or uses CONCURRENTLY without no-transaction. What we took from it: design for two; a waiting statement isn't idle; keep the start light." width="1600" height="2350" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The whole story on one page.</figcaption>
</figure>

## Two of anything

Look back at the list. Two servers. A server and a test. A schema change and a build. A plain build and a concurrent one. None of them shows up with only one of something, which is how all of them got as far as they did. One server, one request, one test at a time: that's the case that always passes.

So that's the case we've stopped trusting. When a change takes a lock, the question now is what happens when two of it run at once, and the test is the one that runs two.

The rest is smaller. A waiting statement isn't idle: it holds a snapshot, and a concurrent build will wait for it, so near one, poll for an advisory lock rather than block on it. And work the start waits on can fail the start. Move it out, and make "not built yet" a correct state rather than an error.

If you run more than one TachyonCMS server, you don't have to do anything. If you write migrations for it, [CONTRIBUTING.md](https://github.com/tachyon-cms/tachyoncms/blob/main/CONTRIBUTING.md) has the rule, and CI will remind you.
