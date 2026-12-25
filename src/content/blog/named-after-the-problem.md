---
title: 'Why our pull requests are named after what was broken'
description: "\"Add sign-in\" says what someone did. \"Nobody can sign in to the admin\" says why it mattered. Why we title pull requests by the problem they fix."
date: 2026-12-31T14:00:00Z
image: /media/blog/named-after-the-problem/card.png
imageAlt: 'Named after the problem. The title "feat: add sign-in" crossed out, and under it "feat: nobody can sign in to the admin".'
---

There's a pull request in the TachyonCMS history called "nobody can sign in to the admin". It isn't a bug report. It's the change that built sign-in.

Most projects would have called it "add sign-in", and that title is accurate. It answers the wrong question, that's all.

## One change, two titles

"Add sign-in" says what somebody did. "Nobody can sign in to the admin" ([#440](https://github.com/tachyon-cms/tachyoncms/pull/440)) says what was wrong before they did it, and so what's right once it merges. The second title carries the first inside it: if nobody could sign in and the change landed, now somebody can. It doesn't work the other way round. "Add sign-in" never tells you whether sign-in was missing, broken or just slow.

A few more from the last month:

- "documents can't be saved or trashed in the admin" ([#459](https://github.com/tachyon-cms/tachyoncms/pull/459))
- "a lost laptop's session can't be ended in the admin" ([#625](https://github.com/tachyon-cms/tachyoncms/pull/625))
- "a deleted user's email can never be used again" ([#618](https://github.com/tachyon-cms/tachyoncms/pull/618))
- "a Publish pressed as the first autosave landed did nothing" ([#647](https://github.com/tachyon-cms/tachyoncms/pull/647))

Every one of those is something a person using TachyonCMS could have said out loud, mildly annoyed. That's the test.

## We didn't start this way

The first fifty or so pull requests got the usual titles. "feat: add blocks and rich text with HTML, Markdown and text output" ([#44](https://github.com/tachyon-cms/tachyoncms/pull/44)). "fix: clear the core hardening backlog" ([#10](https://github.com/tachyon-cms/tachyoncms/pull/10)). Around v0.2.0 they turned round: "fix(cli): a missing --config file or a misspelt key was ignored" ([#47](https://github.com/tachyon-cms/tachyoncms/pull/47)), then "test(db): nothing proved the drafts migration upgrades a filled database" ([#58](https://github.com/tachyon-cms/tachyoncms/pull/58)). Nearly every title has followed suit since.

What made it stick was review.

## A reviewer gets a claim to check

"Clear the core hardening backlog" asks a reviewer to trust a list. Which items? All of them? You read the diff and decide whether it looks tidy, which isn't the same as deciding whether it's right.

Compare "a role changed meanwhile could be overwritten or cut down" ([#633](https://github.com/tachyon-cms/tachyoncms/pull/633)). That's a claim you can test. After this change, can a role still be overwritten? Is there a test that tries? If the diff doesn't answer, the review's first comment has written itself.

It flags scope creep, too. When the title names one problem, a file with nothing to do with that problem stands out in the diff. "Add X" will happily swallow a refactor on the side. "X is broken" won't.

And it's hard to fake. You can't write a problem title for a change you don't understand. Try, and the sentence comes out vague, which is the cue to stop and find out what you're fixing before you fix it.

## Release notes that are half written

We squash-merge, so every pull request title becomes one commit on `main`. When a release goes out, the merged titles since the last tag are the raw material for its notes, and problem titles arrive most of the way to readable.

Take [#524](https://github.com/tachyon-cms/tachyoncms/pull/524), "a required field the admin hides still blocks the save". In the [v0.6.0 notes](/blog/v0-6-0) it became "A required field that its condition hides isn't required any more", and the line goes on to say where. Flip the title and you have the line. The reader learns what used to go wrong and that it's gone, in words about their day rather than our code. "Refactor conditional field validation" would describe the same diff and tell them nothing about whether to care.

## A log you can search by symptom

Run `git log --oneline` on TachyonCMS and it reads like a list of things that used to be wrong. Useful, in an unglamorous way. When something behaves oddly, you search for the behaviour, not for a function name you'd have to guess:

```bash
git log --oneline | grep -i autosave
```

Out come "a Publish pressed as the first autosave landed did nothing", "save-draft clicks race autosave on a slow step" and others like them. The words in the log are the words you'd use to describe the bug.

## The rules

There are three, and they fit on an index card.

<figure>
  <a href="/media/blog/named-after-the-problem/infographic.png"><picture><source type="image/avif" srcset="/media/blog/named-after-the-problem/infographic-680.avif 680w, /media/blog/named-after-the-problem/infographic-1000.avif 1000w, /media/blog/named-after-the-problem/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/named-after-the-problem/infographic-680.webp 680w, /media/blog/named-after-the-problem/infographic-1000.webp 1000w, /media/blog/named-after-the-problem/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/named-after-the-problem/infographic.png" alt="How we title pull requests. Say what was wrong before the change, not what the change does. The fix goes in the body. Three rules: a Conventional Commits prefix such as feat, fix or test, with an optional scope; the problem, not the action; 72 characters at most. Before and after: feat: change a collection's fields after it has documents becomes feat: a collection's fields are fixed once it has documents. test: stop the stale-schema tests racing the listener becomes test: stale-schema tests race the listener. fix(api): large schema changes timed out; run them on the jobs worker becomes fix(api): a large schema change times out. Where a title goes: the pull request, then one squashed commit on main, then the log and the release notes." width="1600" height="1700" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The index card.</figcaption>
</figure>

1. A [Conventional Commits](https://www.conventionalcommits.org/) prefix: `feat:`, `fix:`, `test:`, `docs:`, `perf:`, `refactor:`, `build:`, `ci:`, `style:` or `chore:`, with a scope when it helps, like `fix(admin):`. The prefix says what kind of change it is, so the rest of the line doesn't have to.
2. The problem, not the action. Describe the world before the change. Features have problems too: before one lands, you can't do something. "feat(admin): you can't see or add your API keys" ([#626](https://github.com/tachyon-cms/tachyoncms/pull/626)) is a feature title. So is "feat: Blog is the only starter template" ([#536](https://github.com/tachyon-cms/tachyoncms/pull/536)).
3. 72 characters at most, prefix included. Longer than that and tools start cutting it off, and a problem that needs more room usually wants splitting in two. The detail goes in the body.

## Before and after

Four titles from our own history, and how they'd read today:

- "feat: add blocks and rich text with HTML, Markdown and text output" becomes "feat: long posts have no rich text or blocks to live in".
- "feat: change a collection's fields after it has documents" becomes "feat: a collection's fields are fixed once it has documents".
- "test: stop the stale-schema tests racing the listener" becomes "test: stale-schema tests race the listener".
- "fix(api): large schema changes timed out; run them on the jobs worker" becomes "fix(api): a large schema change times out". The fix belongs in the body.

## Where it gets awkward

Not everything fits. Dependency bumps keep the bot's titles, "ci: bump taiki-e/install-action from 2.91.1 to 2.91.2", because "a newer version exists" isn't much of a sentence. Releases are "chore: release 0.6.0". And a title can read strangely out of context: "feat: me doesn't say what the caller's role can do" ([#621](https://github.com/tachyon-cms/tachyoncms/pull/621)) makes sense only once you know `me` is the endpoint that tells you who you're signed in as.

The bigger catch is that a log of problems can look alarming to someone skimming it. "A deleted user's email can never be used again" sounds like a bug you have today. It isn't; it's one that merged away in [#618](https://github.com/tachyon-cms/tachyoncms/pull/618). Read every title as "this was true, until this commit", and the log makes sense. Forget that, and it reads like a list of complaints.

We'll take that trade. A list of complaints you can search is worth more than a list of verbs you can't.

## Try it on your next one

If you send us a pull request, try it once: write down what's wrong before you touch the code. If the sentence won't come, that's worth knowing too. [CONTRIBUTING.md](https://github.com/tachyon-cms/tachyoncms/blob/main/CONTRIBUTING.md) has the rest of how we work. Happy New Year.
