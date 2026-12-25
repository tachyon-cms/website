---
title: 'The save button says what it deletes'
description: "Delete a field in the content types builder and the save button reads \"Delete Excerpt from 3 posts and save\". Here's the server work that makes the 3 true."
date: 2027-01-19T14:00:00Z
image: /media/blog/change-cost-before-save/card.png
imageAlt: 'The save button says what it deletes. A review line reads: Excerpt is removed. 3 of 12 posts have one. The button beside it reads: Delete Excerpt from 3 posts and save.'
---

You're tidying up the Posts content type. Excerpt never caught on, so you delete it, and while you're there you rename Subtitle to Strapline. How many posts are about to lose an excerpt?

In the TachyonCMS [content types builder](/product/content-types-builder) you know before anything is saved. Press `Review and save` and the review says `Excerpt is removed. 3 of 12 posts have one; it's deleted from them.` The rename gets a line too, ending `What's in it moves with it.`, and no place on the button, because nothing is lost. The button doesn't say Save. It says `Delete Excerpt from 3 posts and save`, because if you're going to agree to a loss, the loss should be printed on the thing you click.

That button is the last piece of five pull requests across three releases, and most of the work in them never shows up on screen. What it took was making the 3 true.

## v0.1.0: ask before you change anything

The first piece came before there was an admin to put it in. [#6](https://github.com/tachyon-cms/tachyoncms/pull/6), merged on October 12, 2026 and shipped in v0.1.0, let a collection's fields change after it already had documents. The change itself was never the dangerous part. What it does to content somebody already wrote is.

So #6 split a change in two. `POST /api/admin/collections/{slug}/preview` answers "what would this do?" and saves nothing. It says what changes and how many documents it touches. It also names the documents that won't validate anymore, the duplicates that would block a new unique field, and the links that get cleared. `PUT` applies it. Remove a field, retype one, or leave documents that won't validate, and the `PUT` comes back as a `409` carrying that same preview. It only goes through when you send it again with `"confirm": true`.

That rule still holds everything else up. Losing data is never the default. It's something you agree to after you've been shown it. Documents, links and the schema's version change in one transaction, so you get all of a change or none of it, and a preview never holds up anyone's save while it counts.

## v0.3.0: when the honest answer takes a while

On a blog with 12 posts, counting is instant. On a big collection, a change could run into the 30-second request limit and die there, and the only way through was `tachyon schema apply` from a shell on the server.

[#189](https://github.com/tachyon-cms/tachyoncms/pull/189), in v0.3.0, sends anything past 2,000 rows (documents, trashed ones too, and their versions) to a job worker. Since v0.6.0 a setting moves that number. You get `202 Accepted` and a job to poll, and when it finishes, its result holds exactly what the request would have answered.

Here's the part that matters for counts. Nothing is taken on trust from the moment you asked. The job runs every check again, as whoever queued it, against the schemas as they are when it runs. Removed that user since? Revoked the key? The result is a 403. A change that loses data without `"confirm": true` fails with the `409` and a fresh preview. A number you were shown a while ago doesn't get to approve anything now.

## v0.6.0: the count that was missing

Before v0.6.0, the preview said how many documents a change touched and how many links it cleared. For a removed or retyped field it couldn't say how many documents would lose a value, and those are different numbers. Delete a field from 12 posts and all 12 are touched, but only the 3 that held a value lose anything.

[#506](https://github.com/tachyon-cms/tachyoncms/pull/506) added `holding`: for each changed path, the live documents that lose something.

- **A removed field** counts documents holding any value there. An empty group or empty rich text doesn't count.
- **A retyped field** counts only documents whose value no longer fits, checked value by value against the new field.
- **A retargeted link** counts documents holding a link the new targets refuse, and the total agrees with `cleared`.

"Live" needed pinning down too. It means published copies and drafts, and a document counts once if either copy loses the value. Trashed documents and old versions aren't counted, which is what you'd mean if you said "3 posts lose their excerpt" out loud.

Then there's the edge. Validation stops listing errors at 1,000 per document. What happens to a retyped value in a document that's past that? It counts as lost. So the number can come out too high, never too low, and the approving review on #506 put it plainly: the builder "may overstate a loss but never understates one." None of this added a second pass over the data either. The counts come out of the scan that was already running, and a collection with no lossy change pays nothing for them.

## A count belongs to one version

"3 of 12 posts" is a fact about one version of the schema. If another Admin saved the same content type while you were reviewing, your 3 might be 30, or Excerpt might already be gone.

Before [#505](https://github.com/tachyon-cms/tachyoncms/pull/505), the last save simply won. Now the builder sends the `schemaVersion` it last read, and if that's no longer the version stored, you get a `409` with `code: "stale"` instead of a save. What about the save that slips in while yours is waiting? Every schema writer holds the same lock until it commits, so yours waits, then comes back stale. Even deleting the content type and making a new one with the same name won't bring an old version number back to life; the database keeps a high-water mark. Send no version and nothing changes, so `tachyon schema apply` and older clients work as they always did.

## Turning numbers into sentences

[#534](https://github.com/tachyon-cms/tachyoncms/pull/534) is the piece you see. The preview becomes plain sentences: what's removed and from how many posts, what's renamed, retyped or retargeted, links cleared, files lost, versions pruned. A shared block lists every content type it reaches. A global reads by its name instead of "1 of 1". And the button names the costliest effect.

What the dialog refuses to do is just as careful. It sends `confirm` only for the review on screen, for the draft as it is right now. Edit something after reading the review and that old answer won't confirm what you never saw. If someone else saved first and only the version number moved, it retries once without bothering you. Anything more, and you get their changes listed, with `Reload their version` or `Review mine against theirs`. If the answer to a save goes missing on the network, the builder asks the server what it holds before it tells you it's saved or keeps your draft.

One note from the review of #534 belongs here, since it's the same question this whole post is about. That silent retry reuses the confirmation from the review you read. For an identical schema that's right, but document counts could have grown in between. The reviewer called it a nit, not a blocker, because the server runs its checks again under that `confirm` anyway.

The end-to-end tests save real changes and check the sentences and counts against documents made through the API. Running them found, and the PR fixed, four bugs: example titles that never loaded, a stale-save dialog that put focus on the button that throws your work away, a wrong "will be lost" warning during your own save, and long one-word labels that scrolled the screen sideways.

<figure>
  <a href="/media/blog/change-cost-before-save/infographic.png"><picture><source type="image/avif" srcset="/media/blog/change-cost-before-save/infographic-680.avif 680w, /media/blog/change-cost-before-save/infographic-1000.avif 1000w, /media/blog/change-cost-before-save/infographic-1600.avif 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/blog/change-cost-before-save/infographic-680.webp 680w, /media/blog/change-cost-before-save/infographic-1000.webp 1000w, /media/blog/change-cost-before-save/infographic-1600.webp 1600w" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" /><img src="/media/blog/change-cost-before-save/infographic.png" alt="What a change costs, before you save. Removing a field from 12 posts touches 12. Only the 3 that hold a value lose anything. That second number is the one the save button shows. Five pull requests, three releases. One, ask first: a preview that saves nothing, and a lossy change is a 409 until you confirm it. v0.1.0, #6. Two, big ones wait: past 2,000 rows, a job runs it, and runs every check again first. v0.3.0, #189. Three, count the loss: holding, per changed path, the live documents that lose something. v0.6.0, #506. Four, one version: a save against a schema someone changed since is stale. v0.6.0, #505. Five, say it: plain sentences, and a button that names the costliest effect. v0.6.0, #534. What holding counts. Removed field: documents with any value there; an empty group or empty rich text doesn't count. Retyped field: only values that no longer fit, checked one by one; past the error cap, a value counts as lost. Retargeted link: documents holding a link the new targets refuse." width="1600" height="1214" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Five pull requests behind one save button, and the release each shipped in.</figcaption>
</figure>

## Put the number on the button

"Are you sure?" asks you to do the counting yourself, from memory, with the dialog open. It's easy to click yes, and that isn't carelessness: the dialog gave you nothing to be unsure about.

A number changes that, but only if it's the right number. Touched or lost? Published, drafts, or both? Too high when it's unsure, or too low? True for the schema you're looking at, or for the one somebody saved a minute ago? Every one of those questions got an answer on the server before the admin printed a single digit.

If you're building anything with a destructive save in it, that's what we'd copy. Count what's actually lost, round the uncertain part toward caution, and tie the count to the version it describes. Then put it where the finger goes.

The [builder docs](https://docs.tachyoncms.com/admin/content-types#what-each-line-means) list every line the review can show and what each one does to stored content.
