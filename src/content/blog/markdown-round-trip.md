---
title: 'Markdown that survives the round trip'
description: "Pull a post as Markdown, fix a typo, push it back. Only the typo should change. Four times something else did, one of them in a release."
date: 2027-01-21T14:00:00Z
image: /media/blog/markdown-round-trip/card.png
imageAlt: 'Markdown that survives the round trip. Read it as Markdown, fix one typo, write it back: only the typo changes.'
---

Read a post as Markdown. Fix one typo. Send it back. What should change? The typo, and nothing else.

That sounds too obvious to need saying, and TachyonCMS didn't always manage it. Between the end of November and Christmas week, we fixed four places where a round trip changed something nobody touched. One of them shipped. The other three we caught on our own content, or in review, before a release carried them. Then we built one check to keep Markdown from adding a fifth. Two of the bugs were Markdown's own; two belonged to the trip itself. One deleted a link you weren't allowed to see. Another made Git light up over a value that hadn't moved. A third left your images lying in the old folder without a word. Together they come down to one question, and it's at the end.

## The save that deleted what you couldn't see

Here's the worst one, and the oldest. Say a post's rich text links two documents, and you can read only one of them. Ask for the post with `?format=markdown`, and the one you can't read isn't there. That part's right: a link you can't follow is left out, so you can't tell it exists.

Now fix a typo and send the Markdown back. Until [#362](https://github.com/tachyon-cms/tachyoncms/pull/362), the whole field was replaced by what you sent. So an author fixing a typo could delete an editor's link to a draft they never knew was there. JSON never had this problem, because a hidden link stays in a JSON read as a bare ID and comes back on the next write. Markdown has nowhere to put one.

There were two ways out, and [#325](https://github.com/tachyon-cms/tachyoncms/issues/325), the issue behind it, named both. Refuse the write with a `409` that says the field holds content you can't see. Or put the hidden content back. The `409` gives the game away: the error itself tells you something hidden is there. So we put it back.

What you couldn't see goes back in after your write validates. So where does it go, when you may have rearranged the page? Behind the block it followed when you read it. Add a line at the top, delete the intro, and it still finds its place, because old and new blocks are matched by their Markdown before anything is counted. A hidden link goes back on its own words. And none of this is a tell. The status and every error are identical with or without hidden content, missing and trashed documents count as hidden so "hidden" and "gone" look alike, and the Markdown read stopped writing a `<br>` for a hidden node in a table cell, which used to give one away.

It isn't perfect, and the PR says where. Move a paragraph and edit it too, and a hidden link on it can be dropped. Each hidden link is looked for in three windows of 1 KiB. One long edit ahead of it is fine: the tests paste 900 bytes in front of a link, then 1,100, and it comes back both times. Long rewrites on both sides of it can still lose it. The review tried one more thing worth trying: with the put-back turned off, three of the rich text tests failed. It shipped in v0.3.0.

## Knowing before you write

#362 fixed one way Markdown loses things. Markdown can't say everything, though. There's no Markdown for a superscript, a table cell that spans two columns, or a link set to open in a new tab. Write any of those out as a `.md` and the next push quietly throws it away.

So before pull could write Markdown at all, it needed a way to ask whether Markdown would lose part of a document. [#397](https://github.com/tachyon-cms/tachyoncms/pull/397) built it. It renders the document, reads it back the way push would, and compares the two. Nothing lost, and the answer is "nothing". Otherwise it names what went and where: `a superscript at content.0.content.1`.

The `--markdown` flag on pull uses it. A document that wouldn't survive is written as JSON instead, with a line saying why:

```text
! posts/winter-hours.json: written as JSON; Markdown would lose a superscript at content.0.content.1 in body
```

A check like this is only as good as its idea of "the same", and that's where it could lie. So the test doesn't trust it. A seeded fuzz throws 5,000 documents at it, and every time it says nothing was lost, the test checks the raw read-back on its own terms: node counts by type, marks by type, upload and block fields, and all the text in order. Plant a bug in the comparison and the fuzz fails. That shipped in v0.4.0, along with a fix from [#409](https://github.com/tachyon-cms/tachyoncms/pull/409) that made the superscript reason point at the text carrying it, not the first text in its paragraph.

## The pull that made Git show a change

#409 came from writing the docs page for content as files, which meant running every command on it against real servers. The next two came from using pull on our own content, and they're the kind you only find that way. Both were fixed before pull shipped at all.

The first: pull wrote any front matter string over 80 columns as a folded YAML scalar, wrapped at whitespace, a little unevenly. A `summary` written on one line came back on three. The value was exactly right. Read it back and you got the same string. But pull into a Git repo, and every such field showed up as a change. Nobody wants to review a diff where nothing happened.

[#425](https://github.com/tachyon-cms/tachyoncms/pull/425) turned folding off. A string without newlines now stays on one line however long it is, and text with newlines still goes as a `|` block. What it left alone is quoting. Pull still picks single, double or no quotes by what the value needs, because once a value is stored, nobody knows how the source file quoted it.

## The images left behind

The second came from pulling a site back into the folder it was pushed from, with `--markdown --files`. Every post was rewritten to point at `../media/…`, and the images were written to the upload folder. Right so far. But the originals stayed in `posts/img/`, pointed at by nothing. Pull exited 0, printed nothing to stderr, and left you with two copies of every picture and no hint which ones mattered.

The reason was narrow. Pull only looked at `.md`, `.json` and upload-folder files as leftovers. An image in a post folder wasn't any of those. [#426](https://github.com/tachyon-cms/tachyoncms/pull/426) lists them:

```text
? posts/img/boat.png: nothing this pull wrote points at it; left as it is
```

It doesn't delete them, and it shouldn't. Nothing pull writes points into a post folder, so a file there is one this run left behind, but it might still be yours. Pull first went out in v0.4.0, with #425 and #426 already in it.

## The draft you couldn't read

The last one is the newest, and the sneakiest, because the file pull wrote looked perfectly current.

Some keys read drafts only where a rule allows it: an Author's key, say, or one bound by `readDrafts: {title: {equals: "open"}}`. Ask for a list with `draft=true` and you get each document's draft where you may read it, and its published copy where you may not. Pull lists that way, and v0.6.0 is where lists started doing it. So for about a week on main, pull wrote those documents from their published copy as if that were the working copy. If someone had a newer draft behind it, your file was stale and nothing said so. Push would always refuse your edit, so nothing was lost. You'd just spend time on a file that was never going back.

[#557](https://github.com/tachyon-cms/tachyoncms/pull/557), closing [#523](https://github.com/tachyon-cms/tachyoncms/issues/523), makes pull skip those documents and tell you:

```text
! notes: 2 skipped; their drafts are hidden from this key
```

How does pull know which rows to skip? The list didn't say which copy each row came from, so the PR added the smallest signal it could: a row read as the published copy because you can't read its draft carries `"_draftHidden": true`. Does that leak anything? Nothing new. The marked rows are exactly the ones where a draft `GET` is already a `404` to the same caller, and the test checks that `404` right beside the mark. The other way to find them was a draft `GET` per document. For an Author pulling a few thousand posts, that's a few thousand extra requests.

Skipping a document isn't enough on its own, though. Its old file has to survive too. The first version protected the file at the document's current name. A review pointed out that two of the new tests had been failing in CI for five days, and that one of them rested on a case the server rules out: the second upload of `x.txt` is stored as `x-1.txt`.

Behind those tests sat a real gap, and the next commits closed it. A skipped document's file under an older name, left by an earlier pull before a slug changed, wasn't protected. Now, before writing a collection that skips anything, pull walks its folder and claims every file holding a skipped document's id, whatever it's called. A folder it can't read fails that collection instead of leaving those files unguarded. That shipped in v0.6.0, the same release as the list change, so no release ever wrote the stale copy.

## The question we hold it to

Line them up and the bugs are one bug in different clothes. Read something, write it back untouched, and something changed: a link, a line break, a folder's contents, which copy you were holding. None of them was a crash. All of them were silent.

<figure>
  <a href="/media/blog/markdown-round-trip/infographic.png"><picture><source type="image/avif" srcset="/media/blog/markdown-round-trip/infographic-680.avif 680w, /media/blog/markdown-round-trip/infographic-1000.avif 1000w, /media/blog/markdown-round-trip/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/markdown-round-trip/infographic-680.webp 680w, /media/blog/markdown-round-trip/infographic-1000.webp 1000w, /media/blog/markdown-round-trip/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/markdown-round-trip/infographic.png" alt="Markdown that survives the round trip. Read it, change nothing, write it back: nothing should move. Four times something did, without a word, and one check now stops Markdown from adding a fifth. Five changes, and the release each shipped in. One, the hidden link: a Markdown save replaced the whole field, deleting links its writer couldn't read; now what you couldn't see goes back in, and nothing tells you it was there. v0.3.0, #362. Two, the superscript: Markdown has no word for some rich text; pull now checks first, and writes that document as JSON with a line saying why. v0.4.0, #397 and #409. Three, the noisy diff: a long front matter string came back folded over three lines; same value, but Git showed a change; now it stays on one. v0.4.0, #425. Four, the images left behind: old images stayed in the post folder, pointed at by nothing; pull exited 0 and didn't mention them; now each gets a question-mark line. v0.4.0, #426. Five, the stale draft: a key that can't read a draft got the published copy, written as if it were current; now pull skips it, says so, and leaves the old file alone. v0.6.0, #557." width="1600" height="1482" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Four round-trip bugs and one check, with the release each shipped in.</figcaption>
</figure>

So that's the question we ask of anything that turns content into a file and back. Pull, change nothing, push: does the server end up where it started? Pull twice: is the second diff empty? And when the honest answer is "it can't", whether that's Markdown with no word for a superscript or a draft this key can't read, do we say so out loud and write something safe instead?

Three of these five changes end in a line of output. That's most of the job. The round trip that loses something isn't the dangerous one. The one that loses something quietly is.

The details are in the [content as files docs](https://docs.tachyoncms.com/content-files/#why-some-files-are-json), including which documents come out as JSON and what the `?` lines mean.
