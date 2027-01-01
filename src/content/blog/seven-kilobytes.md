---
title: 'Seven kilobytes'
description: "The admin had 0.1 KB to spare, and the next change failed the build. How four cuts found 25 KB in v0.7.0, beside the one raise the plan allowed."
date: 2027-01-20T14:00:00Z
image: /media/blog/seven-kilobytes/card.png
imageAlt: 'Seven kilobytes. Four cuts to the admin bundle: TipTap extensions 2.1 KB, link finder 10.1 KB, one startup file 5.9 KB, short text keys 6.7 KB.'
---

On December 23 the admin's JavaScript and CSS came to 399.9 KB, gzipped. Its budget was 400. The next pull request tipped it to 400.0, and `npm run build` refused to finish.

You've used an admin that got slower every release and couldn't say when. This is how we stop ours from doing that.

That's the job a size budget has. Ours lives in `admin/scripts/size.mjs`, and on every build it measures, among other things, the JS the sign-in page loads, the largest single chunk, the CSS, the builder route, and the JS and CSS together. Break any of them and the build fails. Raising one is allowed, but the file's own comment says what that costs: after a raise earlier in December, "more room now needs a saving or a ruling, not a re-measure."

So we went looking for savings. Four pull requests found about 25 KB between them, and every one of them shipped in v0.7.0, the release this post covers. None of them took a feature away, and the last one gave this post its name.

## Code the editor never called

The rich text editor is built on TipTap, and TipTap's packages create every extension when the module loads, with `Extension.create(...)`. The bundler can't prove those calls have no side effects, and the packages don't say so either. So extensions our editor never registers shipped anyway: CharacterCount, Placeholder, Focus, Selection and ListKit.

`Extension.create` only builds a config object. It doesn't touch globals or register anything. [#594](https://github.com/tachyon-cms/tachyoncms/pull/594) tells the bundler as much, listing `Extension.create`, `Node.create` and `Mark.create` as pure in `vite.config.ts`. Anything the editor passes to `new Editor()` is still referenced, so it stays. The rest drops out.

That freed 2,163 bytes and took the total from 399.9 to 397.8 KB. Small, but it meant the change that had tipped the build over now fit.

The review flagged the one risk in it. If a future TipTap release made `create()` register something globally, marking it pure would drop that silently. Catching that is cheap, though: after a TipTap upgrade, check that the editor still loads its extensions.

## An address grammar for addresses we refuse

Two kilobytes of headroom doesn't last long. The next cut was the biggest.

When you type or paste a web address into the editor, the link extension uses `linkifyjs` to find it. Linkify is thorough. It knows bare domains, email addresses and the full list of top-level domains. Our editor, though, only turns an address into a link when it starts with `http://` or `https://`, and a second check, `isAllowedUri`, screens every result again. Everything else linkify found, we threw away. We were shipping a grammar so we could ignore what it told us.

[#602](https://github.com/tachyon-cms/tachyoncms/pull/602) points `linkifyjs` at a small finder of our own that looks only for `http(s)://` addresses. Finding where one starts is easy. Finding where it ends is the hard part, so the finder follows linkify 4's own rules for scheme URLs: which punctuation an address may run through but never end on, how brackets pair up (fullwidth and corner brackets included), and which characters count as a word boundary before the scheme. `xhttps://` stays text. `詳細はhttps://` links.

How do you know a replacement behaves like the thing it replaces? You run them side by side. The PR fed both finders through the editor's three paths, typing, pasting over a selection and paste rules, on a 217-case corpus, then 300,000 fuzzed inputs, then two runs of a million each with emoji, zero-width spaces and combining marks thrown in. Not one difference turned up.

One exists all the same, and it was found by hand, not by the fuzzer: an `https://` address glued straight onto a bare domain or `mailto:` with no space, like `www.example.com/https://b`. Linkify swallowed the whole run, our editor refused it, and nothing linked. Now the `https://` part links. Matching linkify exactly would have meant shipping its domain list again, so the PR kept the difference and wrote it down.

The first version of the finder didn't follow linkify's rules that closely, and the editor tests show it: 18 of the cases that ship fail against it. The review asked about an edge of its own, a sentence that ends in an address and a period, and a later commit answered it by adopting linkify's rules outright. `isAllowedUri` never changed. `javascript:` and `data:` addresses are refused exactly as before.

The total went from 397.9 to 387.8 KB, and the largest chunk from 131.9 to 121.9.

## Fourteen small files

Then the line moved. v0.7.0 adds screens for users, roles and your own account. The second of them, the Password and sessions tab, took the total to 403.1 KB. Our plan for those screens allowed the total to rise to 420, so on December 24 it did. That raise is written into the same comment in `size.mjs`, with the reason beside it.

420 wasn't a target, though. The plan for these screens treated it as a line to cut before, not one to raise a second time. With the Users screen, the total was at 417.7 KB, and the user edit screen and the Roles screens still had to fit, about 8 to 10 KB between them.

[#629](https://github.com/tachyon-cms/tachyoncms/pull/629) found the next saving in how the files were cut, not what was in them. Sign-in already loads Svelte's runtime, SvelteKit's client and our shell, but split across about 14 small files. Each file pays its own gzip overhead, and the budget gzips each file on its own. So the PR puts those modules into one startup chunk. It's the same code, and nothing new loads at startup. There are just fewer files. A shorter prefix on Svelte's scoped class names rode along in the same PR.

The first version broke something, and the tests caught it. Grouping modules pulls in what they depend on, so the new chunk swallowed the small SvelteKit file that hands the app its startup data. The shell then ran before that data was in place, read an empty version, and a missing chunk reloaded the page instead of offering to. `shell.spec` failed on all three browser engines. A rule that keeps that file on its own fixed it, and `size.mjs` now fails the build if that mistake comes back.

Against main, as the PR measured it: 414.4 down to 408.5 KB. Sign-in JS dropped from 64.8 to 61.6.

## Long names, written twice

Here's the title: [#632](https://github.com/tachyon-cms/tachyoncms/pull/632) freed 6.7 KB, near enough to seven.

Every word the admin shows comes from a text file, looked up by key. Keys are written for people, so they're long: `account.keys.secret.copyFailed`. And each one is spelled out twice in the bundle, once in the text file and again in the `t("…")` call that looks it up. There are more than 1,300 of those calls.

So at build time a small Vite plugin swaps every key for a short base-36 id, in the text files and in every call. Dev and the tests keep the full keys, so nobody reads ids while they work.

A step like that can go wrong quietly, and quietly here means a button that reads `k3` where its label should be. The plugin is built to fail loudly instead. It stops the build on a `t()` call whose key isn't a string literal, on a key no text file has, and on the same key carrying different text in two files. Afterward, `size.mjs` checks that no original key is still spelled out anywhere in the build.

It has one limit, and the plugin's header says so: the id map assumes one language. Add more languages and it has to run once per language, or be turned off.

Down went the total, from 411.8 to 405.1 KB. Sign-in JS fell from 61.8 to 60.4, and the builder route from 49.2 to 47.2.

<figure>
  <a href="/media/blog/seven-kilobytes/infographic.png"><picture><source type="image/avif" srcset="/media/blog/seven-kilobytes/infographic-680.avif 680w, /media/blog/seven-kilobytes/infographic-1000.avif 1000w, /media/blog/seven-kilobytes/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/seven-kilobytes/infographic-680.webp 680w, /media/blog/seven-kilobytes/infographic-1000.webp 1000w, /media/blog/seven-kilobytes/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/seven-kilobytes/infographic.png" alt="Four cuts, no features lost. The admin's JS and CSS together, gzipped, each cut measured against the build it landed on. One: unused TipTap extensions, 399.9 to 397.8 KB, 2.1 KB, #594. Two: a link finder in place of linkifyjs, 397.9 to 387.8 KB, 10.1 KB, #602. Three: fourteen startup files made one, 414.4 to 408.5 KB, 5.9 KB, #629. Four: short text keys at build time, 411.8 to 405.1 KB, 6.7 KB, #632. About 25 KB in all, every cut in v0.7.0. One raise along the way, from 400 to 420 KB, for the new users, roles and account screens." width="1600" height="1484" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Four cuts to the admin bundle, each measured against the build it landed on.</figcaption>
</figure>

## Why bother over a few kilobytes?

Add them up: 2.1, 10.1, 5.9 and 6.7. About 25 KB, from bytes that did nothing for you. Each cut is measured against the build it landed on, so the four don't subtract neatly from one starting number.

A budget doesn't make an app small. It makes growth visible, at the moment it happens, to the person causing it. Without the line, 0.1 KB is nothing, and so is the next 0.1, and a year later the sign-in page is twice the size and nobody can say when it happened.

What the line did here was force a question each time: what's in the bundle that we don't use? The answers were an editor's spare parts, a grammar for addresses we refuse, the overhead of fourteen files, and every key name spelled out twice. Not one of them was a feature. And the last two left checks in `size.mjs`, so the build fails if their mistakes come back.

v0.7.0 ships with the total at 420 KB. It didn't stay there. The next screens, History, Trash and document locking, took two more raises, 420 to 440 in [#657](https://github.com/tachyon-cms/tachyoncms/pull/657) and 440 to 460 in [#661](https://github.com/tachyon-cms/tachyoncms/pull/661), and `size.mjs` records the reason beside each: the total counts every lazily loaded chunk, and cutting deep enough to stay under would have dropped screens we'd planned. So the line moves. When it does, it moves in the open, with the reason written next to it.
