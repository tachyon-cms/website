---
title: "Write it today. Put it live when it's ready."
summary: "A draft stays a draft until someone who may publish presses the button, or until the time you picked comes round. Schedule in your own time zone, publish forty posts at once, and if someone else saved while you were typing, see what they changed before anything is lost."
description: "Drafts that never go live by themselves, scheduling in your own time zone, batch publishing, and a warning before you overwrite someone else's save."
status: today
sources:
  - README.md#what-works-today
  - README.md#drafts-versions-and-publishing
  - README.md#scheduling
  - README.md#history
  - README.md#the-trash
  - README.md#who-may-do-what
  - https://docs.tachyoncms.com/admin/writing-and-publishing
  - https://docs.tachyoncms.com/scheduling
  - https://docs.tachyoncms.com/versions
  - https://docs.tachyoncms.com/trash
---

## A draft stays a draft

Ever saved half a rewrite into a live post? Here you can't. Turn on drafts and every post keeps two copies: the one your readers see, and the one you're working on. Save the working copy as often as you like. Nothing on your site moves until somebody publishes it.

That includes the typo fix. It waits too, which sounds fussy right up to the day it saves you.

The publish box always says where you stand. `Draft` means nothing is out yet. `Published, with unpublished changes` means readers still get the old words, and the button reads `Publish changes`. An Author gets `Save draft` and no publish button at all; an Editor or an Admin puts the post live.

<figure class="shot">
  <a href="/media/admin/s05-edit.png"><picture><source type="image/avif" srcset="/media/admin/s05-edit-680.avif 680w, /media/admin/s05-edit-1000.avif 1000w, /media/admin/s05-edit-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s05-edit-680.webp 680w, /media/admin/s05-edit-1000.webp 1000w, /media/admin/s05-edit-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s05-edit.png" alt="The edit screen for a post called We're open on Sundays now. On the left: title, slug, excerpt, and a rich text editor holding a table of opening hours. On the right: a Publish box reading Status: Published, with Save draft, Unpublish, Move to Trash and Update, then boxes for the featured image and the categories." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The publish box sits on the right, and its buttons follow the post: Update for a live post whose draft matches, Publish changes once it doesn't.</figcaption>
</figure>

With autosave on, the draft saves itself when you stop typing for as long as the content type says, two seconds for instance, and the status line reads `Saved 10:42 AM (autosaved)`. It only ever touches the draft. Simply opening a post never saves it, either; only a change you make counts.

## Nine on Monday, without being awake

Under the status, `Publish: Immediately` has an `Edit` button. Pick a date and a time. They're in your browser's own time zone, and the box names it, so nobody has to work out what 14:00Z means for Denver. The blue button turns into `Schedule`. Running a sale that ends on Sunday? Set an unpublish time as well.

<figure class="shot">
  <a href="/media/admin/s06-schedule.png"><picture><source type="image/avif" srcset="/media/admin/s06-schedule-680.avif 680w, /media/admin/s06-schedule-1000.avif 1000w, /media/admin/s06-schedule-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s06-schedule-680.webp 680w, /media/admin/s06-schedule-1000.webp 1000w, /media/admin/s06-schedule-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s06-schedule.png" alt="The edit screen for a draft post called Meet the new oven. The Publish box is open on Publish on, with a date of 12/25/2026, a time of 7:00 AM and America/Denver written under both. Below it, Unpublish on is optional and empty, and the button at the foot of the box reads Schedule." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The time zone comes from your browser, and it's written under each pair of boxes.</figcaption>
</figure>

What goes out is the draft as it stood when you pressed `Schedule`. Whoever scheduled it read that version, and nothing they didn't read gets to ride along. Keep editing and the box tells you: `Changes since scheduling will wait for the next publish.`

<figure class="shot">
  <a href="/media/admin/s06-scheduled.png"><picture><source type="image/avif" srcset="/media/admin/s06-scheduled-680.avif 680w, /media/admin/s06-scheduled-1000.avif 1000w, /media/admin/s06-scheduled-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s06-scheduled-680.webp 680w, /media/admin/s06-scheduled-1000.webp 1000w, /media/admin/s06-scheduled-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s06-scheduled.png" alt="The same post once scheduled. The Publish box reads Scheduled., Status: Scheduled, and Scheduled for Dec 25, 2026, 7:00 AM MST, with Edit and Cancel buttons beside it and a Publish now button at the foot." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Scheduled for Christmas morning, with Edit, Cancel and Publish now still in reach.</figcaption>
</figure>

The server runs the publish itself, acting as the person who scheduled it. If they've lost the right to publish by then, nothing goes out. And if you publish by hand before the time comes, the scheduled publish is cancelled, so an older copy can never land on top of a newer one.

## Two people, one post

Every save carries the moment you opened the post. If somebody saved it since, nothing is written. When all that moved was a time stamp, because a scheduled publish ran or you published from another tab, the admin quietly saves again. When words changed, it stops and shows you which fields changed on their side.

<figure class="shot">
  <a href="/media/admin/s07-someone-saved.png"><picture><source type="image/avif" srcset="/media/admin/s07-someone-saved-680.avif 680w, /media/admin/s07-someone-saved-1000.avif 1000w, /media/admin/s07-someone-saved-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s07-someone-saved-680.webp 680w, /media/admin/s07-someone-saved-1000.webp 1000w, /media/admin/s07-someone-saved-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s07-someone-saved.png" alt="A dialog over the edit screen of a page called About us, headed Changed since you opened it. It reads: This page changed since you opened it, possibly in another tab or by a scheduled publish. Changed there: Content. Their changes to Content stay. Three buttons follow: Save my changes, Reload the saved version and Keep editing." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Their change to Content stays if you save yours, and the dialog says so before you press anything.</figcaption>
</figure>

You get three ways out. `Save my changes` sends only the fields you touched, so theirs stay. Did you both change the same one? The dialog says yours will replace it before you press anything. `Reload the saved version` throws yours away, after asking. `Keep editing` closes the dialog and pauses autosave until you save by hand.

## Forty posts, one click

Tick the posts in a list, choose `Publish`, and they go out in batches of up to 100. Drafts that link to each other go live together, so a series and its first post don't wait on each other. If one post gets a batch refused, the admin goes back through that batch one at a time, so the rest still go live. At the end it tells you which ones didn't, and why.

## A way back

Every publish records a version, and so does every draft save that isn't an autosave. You can list a post's versions, compare any two field by field, and put an old one back into the draft without publishing it. A deleted post waits in the trash until you restore it or delete it for good. In the admin, `Move to Trash` comes with an `Undo`.

## What it can't do yet

What's missing is the screen. In v0.6.0 there's no history screen and no trash screen, so getting an old version back, or a post from last week out of the trash, goes through the [version routes](https://docs.tachyoncms.com/versions) and the [trash routes](https://docs.tachyoncms.com/trash). Both get screens of their own in a later release.
