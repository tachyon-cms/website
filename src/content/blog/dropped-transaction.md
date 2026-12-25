---
title: 'A dropped transaction keeps its locks for a while'
description: "A sqlx transaction you drop instead of ending still holds its row locks until the pool rolls it back. How that bit us, and the lint that stops it now."
date: 2027-01-07T14:00:00Z
image: /media/blog/dropped-transaction/card.png
imageAlt: 'A dropped transaction keeps its locks. The line "let mut tx = pool.begin().await?;" crossed out, and under it "in_tx(&pool, async |tx| { ... }).await".'
---

Here's a sentence from the sqlx docs: if neither `commit` nor `rollback` is called before a transaction goes out of scope, `rollback` is called. Every word of it is true. What it doesn't say is *when*.

We found out the slow way. Inside TachyonCMS, a transaction that was dropped rather than ended went on holding its row locks after the function that owned it had returned. Not for long. Long enough, though, for the next piece of code that wanted those rows to be turned away.

Here's the bug, the sweep that fixed it, and the change that means it can't be written again. That last part is the one worth stealing.

## What a dropped transaction does

Rust runs `Drop` when a value goes out of scope, and `Drop` isn't async. It can't send a query to Postgres and wait for the answer. So sqlx does the only thing it can: it writes a `ROLLBACK` into the connection's outgoing queue and marks the transaction finished. The `ROLLBACK` goes out the next time anything uses that connection.

Normally that's when the pool takes the connection back, which it does on a task of its own. So the real sequence after a drop is: your function returns, a task gets spawned, the task gets scheduled, the `ROLLBACK` travels to Postgres, and Postgres releases the locks. Until the last step, every row you locked with `FOR UPDATE` is still locked, even though the code that locked it has moved on.

How do you drop a transaction without meaning to? The easiest way is an early return:

```rust
let mut tx = pool.begin().await?;
let key = lock_key(&mut tx, id).await?;
if key.in_use {
    return Ok(Skipped); // tx is dropped here: the ROLLBACK is only queued
}
delete_key(&mut tx, id).await?;
tx.commit().await?;
Ok(Deleted)
```

That's a simplified version of the first case we found, in the job that cleans up unused upload keys. When a key was still in use, the job skipped it and returned. The transaction went with it, half-ended.

## Why it mostly didn't matter

We want to be straight about the size of this. On the server's multi-threaded runtime, the gap between the drop and the rollback is the time it takes to spawn a task plus one round trip to the database. It's short. Most writes that ran into a leftover lock waited out that gap and carried on, and nobody would ever have noticed.

Where it bit was code that refuses to wait. A few places in TachyonCMS take locks with `NOWAIT`, or try a lock and back off if it's taken, because waiting there would be worse than coming back later. The background job that writes image sizes takes its file locks that way, and so does the lock that hands out numbered filenames. When one of those hit a lock some other code had already finished with, it reported the row as busy and deferred. The job came back later and did its work, but it had been turned away by a ghost.

So this was a correctness fix under load, not a bug anyone was filing reports about. We fixed it anyway: a lock that outlives its owner stays harmless right up until somebody writes the code that makes it harmful.

There's one thing that limited the damage, and it's worth knowing if you write Rust against Postgres. A transaction that has already hit an error (a `NOWAIT` refusal, say) is aborted inside Postgres, and an aborted transaction has already let go of its locks, `ROLLBACK` or no `ROLLBACK`. So a `?` that bails out after a *database* error drops a transaction holding nothing. The dangerous drops are the healthy ones: a transaction that worked fine, locked its rows, and was then abandoned on purpose because the code decided not to go ahead.

## The sweep

The first fix ([#573](https://github.com/tachyon-cms/tachyoncms/pull/573)) went looking for exactly those: every place a healthy transaction was dropped while later work assumed its locks were gone. There were about twenty of them. The cleanup job, when a key was in use, when it was being claimed, and when storage refused a delete or timed out. The image-size job, in most of the ways it can decide not to go ahead. Restores from the trash and from version history. Saving a global. Turning away a client at sign-in. Refusing a share link.

Each one got an explicit rollback through a small helper, `roll_back`, which awaits the `ROLLBACK` and hands back whatever outcome had already been decided. If the rollback itself fails, it logs that and keeps the outcome, rather than swapping a perfectly good answer for an error about cleanup.

Proving it took a test trick. Against a local database, the drop-to-rollback gap is too short to catch reliably. So the tests use a slow pool: a pool whose connections go back slowly, but only while one of them is still inside a transaction. A transaction that was ended properly costs nothing. A dropped one shows up as a row that's still locked. Four tests then run the risky paths and check, with `FOR UPDATE NOWAIT`, that the row is free the moment the call returns. On the old code, all four failed with Postgres error `55P03`, lock not available. On the new code they pass.

That fixed the bug. It didn't fix the reason the bug existed.

## Make the right thing the only thing you can write

Twenty-odd sites had the same mistake because the mistake is the natural way to write the code. `pool.begin()` hands you a transaction, and from then on every `return`, every `?`, every branch that bails out is another chance to forget it. Review catches some. A sweep catches the rest, once, and the next new function starts the cycle again.

So the follow-up ([#575](https://github.com/tachyon-cms/tachyoncms/pull/575)) took `begin` away. Every transaction in TachyonCMS now starts and ends in one helper, `in_tx`:

```rust
in_tx(&pool, async |tx| {
    let key = lock_key(tx, id).await?;
    if key.in_use {
        return Ok(End::Rollback(Skipped));
    }
    delete_key(tx, id).await?;
    Ok(End::Commit(Deleted))
})
.await
```

The work inside gets a connection, not a transaction. There's no transaction in its hands to commit or to drop. All it can do is say how it ended. `End::Commit` commits. `End::Rollback` rolls back. An error rolls back and returns the error. Whichever it is, `in_tx` awaits the commit or the rollback before it returns, so by the time your code sees the answer, the locks are gone.

The second half is the part that makes it stick. Rust's linter, clippy, has a setting called `disallowed-methods`, and our `clippy.toml` now lists four of them: `Pool::begin`, `Pool::try_begin`, `Connection::begin` and `Acquire::begin`. Call any of them and CI fails, with a message pointing you at `in_tx`. The few places that genuinely need a raw transaction (`in_tx` itself, one snapshot read and three job savepoints) say so with an `#[expect]` that names the reason. Tests that hold a transaction open on purpose are allowed to.

<figure>
  <a href="/media/blog/dropped-transaction/infographic.png"><picture><source type="image/avif" srcset="/media/blog/dropped-transaction/infographic-680.avif 680w, /media/blog/dropped-transaction/infographic-1000.avif 1000w, /media/blog/dropped-transaction/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/dropped-transaction/infographic-680.webp 680w, /media/blog/dropped-transaction/infographic-1000.webp 1000w, /media/blog/dropped-transaction/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/dropped-transaction/infographic.png" alt="When a transaction lets go. Rust can't wait inside a destructor, so sqlx queues a dropped transaction's ROLLBACK for the connection's next use, and until it runs the row locks stay held. Dropped: rows locked with FOR UPDATE; an early return drops tx and the ROLLBACK is queued; the function has returned and the locks are still held; the pool takes the connection back on its own task and the ROLLBACK runs. Ended through in_tx: rows locked with FOR UPDATE; the work returns End::Rollback; the ROLLBACK is awaited and the locks released; the function returns and the row is free. What we changed: one way in, in_tx begins the transaction, runs the work and awaits the commit or the rollback before it returns; every way out, End::Commit, End::Rollback, or an error, which rolls back and is returned; a lint, not a habit, clippy's disallowed-methods refuses Pool::begin and three cousins everywhere else." width="1600" height="1449" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The same function, two ways out.</figcaption>
</figure>

Nobody has to remember the rule any more, because the compiler remembers it for them. A lint that's never been seen to fire proves nothing, so before merging we deliberately broke the rule once for each of the four entries and checked that every one of them fired.

## What it turned up on the way

Moving every transaction onto one helper meant touching every transaction, one module at a time, keeping the same SQL in the same order with the same commit points. Two came up in review: a job row that stayed locked across the code that marks a job failed, when an error followed the point where the job was completed, and some refusals that returned while still holding locks. Both went away as a side effect of the move.

It also produced a pile of new tests for the moments when a background job discovers that another worker has taken it over and backs out. Six of them fail if that branch commits instead of rolling back.

## What it doesn't fix

One limit, and the code says it out loud. If the caller's future is cancelled halfway through (a request hits its time limit, or the client hangs up) or the work panics, the transaction is still dropped, and the rollback is still only queued. `in_tx` controls every way out that the work *returns* by. It can't control a way out where the work never returns at all. The docs say so, and a test pins it down.

That's a narrower hole than the one we started with, and it's one you have to go looking for. The common case, the early `return` in a function that decided not to go ahead, can't be written any more.

## The lesson, for your own code

If a mistake is easy to make, a checklist won't save you for long. Fix the instances, yes. Then look at the API that made the mistake natural, wrap it in one that makes the right thing the default, and get the tools to refuse the old way. In Rust that took a helper and four entries in `clippy.toml`. Whatever you're writing in, it's worth asking which of your bugs could be turned into a compile error instead of a code-review comment.

The helper lives in [`crates/tachyon-db/src/tx.rs`](https://github.com/tachyon-cms/tachyoncms/blob/main/crates/tachyon-db/src/tx.rs), and it's short enough to read over a coffee.
