---
title: 'Our timing tests were measuring the laptop'
description: "Tests in TachyonCMS kept failing whenever the machine was busy, with nothing wrong in the code. What they were really timing, and what we check instead."
date: 2027-01-12T14:00:00Z
image: /media/blog/timing-the-machine/card.png
imageAlt: 'Our tests were timing the laptop. The line "assert!(start.elapsed() < limit);" crossed out, and under it "assert!(cpu_time() - start < limit);".'
---

A test failed on a pull request. Somebody reran it and it passed. Nobody had touched the code it tested.

That happened often enough over about seven weeks that it stopped being bad luck and became a pattern. Test after test in TachyonCMS would fail on a busy CI runner, or on a laptop busy with other builds, and then pass the moment it was run on its own. Every one of them had something in common. Somewhere inside, it read a clock.

The lesson first: a test that measures time measures the machine. If the machine is busy, your test is busy too, and it can't tell the difference between slow code and a crowded processor.

## Why we time things at all

Most of these tests guard against something real. A rich text renderer that goes quadratic on a long document. An access check that does more work for every hidden error it finds. A sign-in that answers faster for an email nobody registered, which tells an attacker which emails are real. An admin screen that redraws every field when you type one letter.

You can't see any of those in a normal test. The output is correct. It just takes longer, or takes a different amount of time on one path than another. So the obvious move is to start a clock, do the work, and fail if it took too long.

The obvious move is the one that bit us.

## What "too long" meant on a busy day

The first one to go was a rich text scaling guard. It checked that doubling the input roughly doubled the time, and on a loaded CI runner the ratio drifted past its limit. The same test also counted the renderer's steps, and those counts were the real check: a quadratic renderer takes quadratically many steps on any machine. So the ratio came out and the counts stayed ([#56](https://github.com/tachyon-cms/tachyoncms/pull/56)).

That should have been the end of it. It was the start.

An access check had to finish in 20 seconds, and a busy machine could push it past. So it was rewritten to compare: time one eighth of the rows, time all of them, and fail if eight times the rows took more than 24 times as long ([#367](https://github.com/tachyon-cms/tachyoncms/pull/367)). Quadratic work would take 64 times as long, so the gap looked comfortable.

Three weeks later it failed anyway, on a machine held at a load of about 33 across 12 cores ([#568](https://github.com/tachyon-cms/tachyoncms/pull/568)). Linear work, the thing the test is supposed to pass, was measuring between 26 and 36 times as long. The reason is a little sneaky. A short run on a small input can slip in between two interruptions. A run eight times longer can't. On a crowded machine, the long run collects every interruption going, and the short one collects almost none. So the ratio didn't measure the code's growth. It measured how much longer the machine was busy during the long run.

The fix was to stop comparing a short run with a long one. The test now times one body of 8n rows against eight bodies of n rows, checked back to back. Both runs do the same amount of work and last about as long, so a busy machine gets in the way of both alike. Linear work comes out at about 1x and is allowed 3x. Quadratic work takes 8x. Under 36 busy processes on 12 cores, three runs measured between 0.9x and 1.2x. All three passed.

## The sign-in test that guarded a real secret

The one that mattered most was a security check. When someone signs in with an email that doesn't exist, TachyonCMS still runs a full Argon2 password check against a dummy hash, so the answer takes as long as a wrong password on a real account. A test timed one real check and one dummy check and wanted them within 3x of each other.

One of each. On a busy machine, if either one got pushed off the processor for a moment, the test failed. Run alone under load, the old test passed 38 runs of 40. With eight to twelve copies running at once, it passed 48 of 64, then 50 of 64.

The rewrite ([#572](https://github.com/tachyon-cms/tachyoncms/pull/572)) ran 30 rounds, each timing one real check and one dummy check back to back, swapping the order each round, and compared the fastest of each. Load only ever adds time, so the fastest of many runs is close to what the work itself costs. That version passed 30 of 30 alone and 160 of 160 with copies running beside it. Versions with 9 and 15 rounds each failed once in the heaviest case, which is why it's 30.

And then the same pull request admitted the limit of the whole idea. A 3x bound can't catch a dummy hash that's only a bit cheaper, say half the memory. So a second test stopped timing altogether. It reads the dummy hash and a fresh one as PHC strings and requires the same algorithm, version, memory, passes, parallelism, salt length and output length. Built with half the memory on purpose, that test failed and the timing test passed. That's the tell. The deterministic check caught what the clock couldn't.

## Two that timed the wrong thing

Some tests weren't even timing the code they named. A login timing test paid for warm-up on its first request, so its first sample was slow for reasons that had nothing to do with passwords ([#445](https://github.com/tachyon-cms/tachyoncms/pull/445)). One untimed login now goes first.

The admin's keystroke budget was worse. On a fast machine, the editor's real update took about a quarter of what the test reported ([#566](https://github.com/tachyon-cms/tachyoncms/pull/566)). The rest was waiting. The test subtracted a fixed allowance for the editor's typing pause, so a timer that fired late counted as render time. Then it waited two animation frames before stopping the clock. A loaded runner stretches both. The fix noted when the pause timer really fired, and stopped the clock the moment the DOM it was waiting for appeared, using a MutationObserver instead of waiting for the next frame.

It still flaked. On three separate CI runs it missed its line by a sliver, then passed on rerun ([#603](https://github.com/tachyon-cms/tachyoncms/pull/603)).

## What replaced the clock

By late December the pattern was clear enough to fix it everywhere at once, and every replacement fell into one of three shapes.

**Count the work.** The keystroke budget existed to catch the editor doing too much when you type: redrawing every field, or redrawing on every key instead of after a pause. So now the test checks exactly that. The pause is set once. Nothing in the view changes before it's over. Nothing changes outside the edited field. Wrap the fields so they all redraw on each pause, and the test fails with 743 changes outside the field's frame ([#603](https://github.com/tachyon-cms/tachyoncms/pull/603)). No stopwatch involved.

The sign-in had gone the same way a few hours earlier, in [#598](https://github.com/tachyon-cms/tachyoncms/pull/598). A counter that only exists in test builds counts every Argon2 run. A successful login, an unknown email, each of five wrong passwords, and the right password on a locked account must each run exactly one. Pair that with the parameter check from earlier and you have a stronger guarantee than the old ratio ever gave. A path that quietly does a second hash fails the count. A dummy that's a little cheaper fails the parameters.

**Read the thread's CPU time, not the wall clock.** Some guards really are about cost, like a fuzz test that must not blow up on a hostile file. For those, #598 and [#604](https://github.com/tachyon-cms/tachyoncms/pull/604) switched from elapsed time to the time the test's own thread spent on the processor:

```rust
/// This thread's CPU time. A guard on how long work takes reads this, not the wall clock:
/// other work on a busy machine, such as tests running beside it, doesn't add to it.
pub fn cpu_time() -> std::time::Duration {
    let t = rustix::time::clock_gettime(rustix::time::ClockId::ThreadCPUTime);
    std::time::Duration::try_from(t).expect("CPU time is never negative")
}
```

The neatest proof is in #598. About a second of busy-looping added to an image check made the test fail. The same second spent asleep didn't. Time the machine spends on someone else no longer counts against you. It isn't perfectly still, since crowded caches slow real work a little, so the bounds keep their headroom.

**Ask the thing that knows.** Tests in the database's job suite set due times from the host's clock while Postgres compared them with its own `now()`. With the host a few milliseconds ahead, a due job wasn't due yet. Simulating that skew failed 8 of the suite's 14 ([#367](https://github.com/tachyon-cms/tachyoncms/pull/367)). That one had been fixed weeks earlier: the tests take the time from the database, because the database is the one deciding.

<figure>
  <a href="/media/blog/timing-the-machine/infographic.png"><picture><source type="image/avif" srcset="/media/blog/timing-the-machine/infographic-680.avif 680w, /media/blog/timing-the-machine/infographic-1000.avif 1000w, /media/blog/timing-the-machine/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/timing-the-machine/infographic-680.webp 680w, /media/blog/timing-the-machine/infographic-1000.webp 1000w, /media/blog/timing-the-machine/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/timing-the-machine/infographic.png" alt="A test that measures time measures the machine. The wall clock counts everything the machine does while your test runs, so on a busy runner the same code takes longer and the test can't tell why. The same work timed two ways on a busy machine: by the wall clock, time spent on other tests and builds counts against you, and near its limit the test fails on a crowded day; by thread CPU time, only the test's own thread counts, so about a second of busy-looping fails it and the same second asleep doesn't. What replaced the clock: one, count the work, checking what the timer stood in for, such as the steps taken, the fields redrawn and the hashes run, so every login runs Argon2 exactly once; two, read CPU time, measuring the thread's own time with ThreadCPUTime where cost is the point, so fuzz tests keep their bounds under load; three, ask the thing that knows, taking times from the clock that decides rather than the one on the host running the test, so due times come from Postgres now()." width="1600" height="1370" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Three ways to stop timing the machine.</figcaption>
</figure>

## What it bought

Partway through, CI grew a list called `TIMING`: tests too fragile to run beside the others, run one at a time after everything else. After #598, nothing was left on it, so the list and its extra step were deleted. Every affected test was then run together under load, 20 times. All 20 passed.

Nearly every rewrite came with the same check before merging: break the thing the test guards, on purpose, and watch it fail. Once, the broken version passed, and the limit was tightened until it didn't. A guard nobody has seen fail is a guess.

## When the clock is the right answer

Not every timer went. A test that checks an upload gets enough time for its size is testing a real timeout, so it still reads the clock, with a bigger allowance after a slow runner tripped it ([#558](https://github.com/tachyon-cms/tachyoncms/pull/558)). Tests that time whole requests through Postgres keep wall-clock limits too, because thread CPU time can't see work done in another process. Those stayed, written down in #604 with the reason for each.

The rule we ended up with is short. If time is the behaviour, measure time. If time is standing in for something else, like work done, or the same work on two paths, go and check that something directly. The build stops failing because the laptop was busy, and nobody has to click rerun and hope.
