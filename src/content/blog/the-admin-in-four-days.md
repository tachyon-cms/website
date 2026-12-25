---
title: 'The admin went from nothing to a release in four days'
description: 'On 5 December there was no admin app in the repo. On 8 December v0.5.0 shipped one. How: a reviewed design, one missing thing per pull request, and tests.'
date: 2026-12-30T14:00:00Z
image: /media/blog/the-admin-in-four-days/card.png
imageAlt: "The admin, from nothing to a release in four days. A pull request title reading: feat: there's no admin app in the repo. With 22 pull requests, one missing thing each, every change reviewed, and v0.5.0."
---

Early on 5 December, a pull request went up with a title that was simply true: "there's no admin app in the repo". There wasn't. Four releases of TachyonCMS had ended with the same sentence, that the admin screen doesn't exist yet, and anyone on your team who didn't write `curl` had no way to add a post.

On 8 December, v0.5.0 shipped with an admin. A setup wizard, sign-in, lists with search and filters, an edit screen with a publish box, drafts, scheduling, autosave, a rich text editor, a media library with crop and focal point, and all of it usable from the keyboard in three browser engines.

That's four days. It never got a post of its own at the time, so this is that post, three weeks late. It's also the honest account of how it happened, because "four days" sounds like either a stunt or a lie, and it was neither.

## The thinking happened first

Before any screen existed, there was a written design. It went through four revisions under review before it was approved. It covered twenty open issues, from "the binary can't serve the admin" to bulk actions, and it numbered every decision (D1, D2, and on) and every ruling on a question (R1, R2...) so a pull request could cite them instead of rearguing them. It also set the bar the admin still has to clear: someone who has only ever used WordPress should be able to run a site with it, without training.

And it split the work into 23 steps. Each step was one thing the admin couldn't do yet.

## One missing thing per pull request

Here's what the first few looked like, titles as they were merged:

- "the binary serves no admin"
- "there's no admin app in the repo"
- "a collection can't say how the admin should show it"
- "two editors overwrite each other's changes without knowing"
- "nobody can sign in to the admin"
- "the admin has no menu or dashboard"
- "there's no list of a collection's documents"
- "a document can't be edited in the admin"

Every one names a problem, not a task. That sounds like a style rule. It turned out to be a scope rule. A pull request called "add sign-in" can grow until someone stops it. One called "nobody can sign in to the admin" is finished the moment the sentence stops being true, and not before.

They weren't small in lines. The rich text editor added 7,713 of them. They were small in what they promised, and that's the kind of small a reviewer can hold in their head.

<figure>
  <a href="/media/blog/the-admin-in-four-days/infographic.png"><picture><source type="image/avif" srcset="/media/blog/the-admin-in-four-days/infographic-680.avif 680w, /media/blog/the-admin-in-four-days/infographic-1000.avif 1000w, /media/blog/the-admin-in-four-days/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/the-admin-in-four-days/infographic-680.webp 680w, /media/blog/the-admin-in-four-days/infographic-1000.webp 1000w, /media/blog/the-admin-in-four-days/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/the-admin-in-four-days/infographic.png" alt="The admin in four days: twenty-two pull requests, each named for one thing the admin couldn't do yet, by the day each merged in Mountain time. 21 merged to main; one was folded into the branch it was built on. 5 December, 15 merged: the binary serves no admin; there's no admin app in the repo; a collection can't say how the admin should show it; documents can't be listed by draft or published state; two editors overwrite each other's changes; nothing tells an Author which posts are theirs; nobody can sign in; no menu or dashboard; no list of documents; a document can't be edited; nested fields and errors don't show; documents can't be saved or trashed; drafts can't be published or scheduled; rows and blocks can't be edited; linked documents can't be chosen. 6 December, 3 merged: files can't be uploaded or browsed; lists can't be filtered (folded into the step before it); an image's crop and focal point can't be set. 7 December, 4 merged: rich text can't be written; lists have no bulk trash or publish; a fresh install has nothing to write in; nothing proves the admin works by keyboard. 8 December: v0.5.0 ships, with the admin built into every binary. The tests grew with the screens: admin unit tests from 46 to 809, passing browser test runs from 23 to 767, server tests from 2,004 to 2,095. Every change reviewed before it reached main." width="1600" height="2386" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The 22 pull requests, by the day they merged (Mountain time).</figcaption>
</figure>

## The server went first

None of the first six steps drew a screen. The first two taught the binary to serve an admin and put an empty app in the repo. Steps 3 to 6 were changes to the server that the screens would need:

- a schema that can say what to call a collection, which field is its title and which columns a list starts with;
- a filter by draft or published state, for the list tabs;
- a way to save only if nobody changed the document since you opened it, and a `409` if they did;
- an answer to "can I change this one?", settled for a single document rather than "it depends".

That last one matters more than it looks. An Author opening someone else's post used to find out they couldn't save it by trying. With the server answering first, the admin hides the buttons the server would refuse. The release notes for v0.5.0 put it in one line, and it held for every screen after: every button follows what the server would let you do.

## Every change reviewed, and the reviews had teeth

Step after step, the pull requests record the same routine. Each task got two reviews before it went up: one against its spec, one of the code itself. Anything touching sessions or credentials got a separate security review on top. Findings were fixed, then re-reviewed. Then [@foothillsdigital](https://github.com/foothillsdigital), a maintainer, reviewed every change before it reached main.

The task reviews, the ones before a pull request went up, didn't stop at reading. They drove real browsers to reproduce bugs, and found the worst ones that way: a Create that made the document twice, a Save that didn't notice an edit to a JSON field, an Unpublish that dropped what you'd just typed, a warning dialog that came back after you'd dismissed it.

They also broke the code on purpose. On several steps, that review reverted the key pieces one at a time (the debounce on search, the check for stale answers, the rule for who may read drafts) and confirmed that a test failed each time. When one didn't, on nested lists of rows, that gap got its test before the step merged.

## Two languages, one set of examples

The server is Rust. The admin is TypeScript. Some rules have to live in both: how a filter is written into a URL, when a condition hides a field, what a post's permalink comes out as. Write the same rule twice and the copies drift, quietly, until a button shows something the server disagrees with.

So those rules share their test cases. The permalink has 21 of them, read by the admin's tests and by a Rust test alike. Filters, conditions and rich text work the same way. Change either side alone and a test fails.

## A flaky test gets a cause, not a retry

On the evening of 5 December the main branch went red. Two tests timed out clicking Save draft, now and then, in different browsers. The tempting fix is to retry them.

Instead, [@foothillsdigital](https://github.com/foothillsdigital) filed it, and the traces got read line by line. The test ran an accessibility scan between its last edit and its click. On a slow runner the scan took longer than two seconds, autosave fired first, the form came clean, and Save draft correctly disabled itself. The click then waited on a button that would never enable. The app was right; the test was racing it. The fix was to wait for the real condition, and the proof was a forced pause that failed all four cases before the fix and passed after it. An earlier report of theirs, a login timing test that paid for warm-up on its first request, went the same way.

## The last test found three real bugs

The final step's title was "nothing proves the admin works by keyboard". It added a test that runs the whole WordPress scenario without a mouse, from setup to a published post with links and an image, then a bulk Move to Trash and its Undo. Another checked every screen at 320 px wide.

They found three bugs nobody had noticed. In Firefox and Safari, the text style list sent focus back into the text on every arrow key, so a keyboard user couldn't get past Heading 1. Safari parked fields reached by Shift+Tab underneath the sticky top bar. And publishing a saved draft dropped focus to the page.

That last fix missed the merge by one commit, and went in as its own pull request the same afternoon. I'd rather tell you that than pretend the process is perfect. It catches things; it doesn't catch everything on the first pass.

## What the four days taught

Speed came from scope, not from hurrying. Twenty-two pull requests landed between 5 and 7 December: 21 merged to main, and one was folded into the branch it was built on. Each answered one sentence, and each was reviewed against a design that had already settled the arguments. While one step was in review, the next was built on top of it.

The tests grew with the screens rather than after them. The admin's unit tests went from 46 to 809. Its browser test runs went from 23 passing, in Chromium and Firefox, to 767 across Chromium, Firefox and WebKit. The server's suite went from 2,004 to 2,095, because the screens kept asking it for things.

And "done" included saying what wasn't. Before the release, everything the design had deferred was filed as its own issue, so v0.5.0's notes could list what was missing with an issue beside nearly every line: no screens for users or roles, no content type builder, no trash view, no version history. v0.6.0 brought the builder two weeks later, and v0.7.0 the users and roles screens a week after that. Their posts tell those parts: [v0.6.0](/blog/v0-6-0) and [v0.7.0](/blog/v0-7-0).

## Try it

The admin is in every release since v0.5.0. Pull the image, open `/admin/`, and the setup wizard takes it from there. The [admin docs](https://docs.tachyoncms.com/admin) walk through each screen, and the [v0.5.0 release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.5.0) have the full list of what shipped.

It's still pre-alpha, so keep it off public networks for now. And if you've only ever used WordPress, I'd like to hear how far you get without help. That's the test.
