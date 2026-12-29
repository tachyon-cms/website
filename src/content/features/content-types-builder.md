---
title: "Build your content types like a form. Read the cost before you save."
summary: "Since v0.6.0 you shape your site in the admin: add fields in plain words, type into the screen your writers will get, and before anything saves, read what the change does to what's already written, with counts."
description: "Build content types in the admin field by field, preview your writers' screen, and see what a change costs stored content, with counts, before you save."
status: today
sources:
  - README.md#what-works-today
  - README.md#changing-your-content-types
  - https://docs.tachyoncms.com/admin/content-types
  - https://docs.tachyoncms.com/admin/field-settings
  - https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.6.0
---

## Every type on one page

Posts, a Site settings page, the Media library, a Hero block you reuse: they're all content types, and an Admin finds every one of them under `Content types`, at the foot of the menu. Each row says what it is in words, not jargon. `Content (many items)` is a collection, `Settings (one page)` is a global, `Files` holds uploads. Beside each: how many fields it has and, for a collection, how many items are in it.

<figure class="shot">
  <a href="/media/admin/s09-content-types.png"><picture><source type="image/avif" srcset="/media/admin/s09-content-types-680.avif 680w, /media/admin/s09-content-types-1000.avif 1000w, /media/admin/s09-content-types-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s09-content-types-680.webp 680w, /media/admin/s09-content-types-1000.webp 1000w, /media/admin/s09-content-types-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s09-content-types.png" alt="The Content types screen for the bakery's blog. A table lists Pages, Posts, Media, Categories, Site and Users, with columns for Name, What it is, Fields and Items, and an Edit fields link on every row. Above it are the buttons Add new and Start from a template." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>A blog a few posts in: the five content types the Blog template made, plus the built-in Users. Start from a template offers Blog, Business and Docs.</figcaption>
</figure>

Starting from nothing is fine. Starting from a Blog, a Business site or Docs is quicker, and `Start from a template` puts one in.

## Field by field, in plain words

`Add field` asks what kind you want, in five groups: Basic, Choices, Content, Layout and Advanced. The names are the ones you'd use out loud, like `Paragraph text`, `Yes / No`, `Link to other content` and `Image or file`. Give it a label and the name in the API follows on its own, so `Price (USD)` becomes `priceUsd`. Rather pick your own? `Change` is right beside it.

You're only offered what the server accepts at that spot, so a slug never lands inside a repeater by accident. Drag a row to reorder it. Or use its move buttons from the keyboard, and the builder announces where the field landed for anyone on a screen reader.

<figure class="shot">
  <a href="/media/admin/s09-builder.png"><picture><source type="image/avif" srcset="/media/admin/s09-builder-680.avif 680w, /media/admin/s09-builder-1000.avif 1000w, /media/admin/s09-builder-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s09-builder-680.webp 680w, /media/admin/s09-builder-1000.webp 1000w, /media/admin/s09-builder-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s09-builder.png" alt="The Posts content type in the builder. On the left, its fields: title, slug, excerpt, content, featuredImage and categories, each with its type in plain words, such as Paragraph text and Link to other content. On the right, the Editor view: the Add new post screen a writer will see." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The field list, and beside it the screen your writers will get, redrawn from changes you haven't saved.</figcaption>
</figure>

That right-hand column is the edit screen your writers will get, drawn from the changes you haven't saved yet. Type into it. See whether a limit feels right before anybody hits it on deadline. Nothing you type there is sent anywhere.

## Settings that say what they do

Open a field and its settings unfold under the row, in the same order for every type: Basics, Rules, Default value, Display, Advanced. `Help text`, `Min length`, `Show in the sidebar`, `Show only when…`. Each one writes a schema key you could have typed by hand, and the docs list which, so you can move between the admin and a schema file without guessing.

<figure class="shot">
  <a href="/media/admin/s11-field-settings.png"><picture><source type="image/avif" srcset="/media/admin/s11-field-settings-680.avif 680w, /media/admin/s11-field-settings-1000.avif 1000w, /media/admin/s11-field-settings-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s11-field-settings-680.webp 680w, /media/admin/s11-field-settings-1000.webp 1000w, /media/admin/s11-field-settings-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s11-field-settings.png" alt="The builder with the excerpt field open. Under Basics are Label, Name in the API: excerpt with a Change link, a Required box, Help text, Placeholder and Change type set to Paragraph text; under Rules, Min length and Max length. On the right, the editor view shows the Excerpt box with a dashed outline." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Basics first, then Rules, in the same order for every kind of field.</figcaption>
</figure>

The builder runs the server's own checks as you type. Set a maximum below the minimum and the row says `Fix this: Max length must be at least Min length` before you've gone near the save button. And `Change type` only offers the switches that keep what's stored, such as Text into Paragraph text.

## Read the cost before you save

`Review and save` asks the server what your change would do to the content that's already there, saves nothing, and tells you in sentences.

<figure class="shot">
  <a href="/media/admin/s10-review.png"><picture><source type="image/avif" srcset="/media/admin/s10-review-680.avif 680w, /media/admin/s10-review-1000.avif 1000w, /media/admin/s10-review-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s10-review-680.webp 680w, /media/admin/s10-review-1000.webp 1000w, /media/admin/s10-review-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s10-review.png" alt="The Review changes to Posts dialog. Under the heading These changes touch content that's already written, it reads: Excerpt is removed. 3 of 12 posts have one; it's deleted from them. The two buttons are Back to editing and Delete Excerpt from 3 posts and save." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The server counts the posts the change would touch before anything is saved. The button says exactly what it's going to do.</figcaption>
</figure>

`3 of 12 posts have one; it's deleted from them.` Not "are you sure?", which everyone clicks through, but the number, and a button that names the cost: `Delete Excerpt from 3 posts and save`. When nothing is lost, it just says `Save changes`. Renaming a field keeps what's in it, and the review says so. A change that can't work yet, such as making a field unique while two posts share a value, is refused up front, with a link to the list sorted by that field so you can find the clash.

Two more things you'd only notice when they matter. A change that has to touch more than 2,000 rows runs in the background, so you can close the tab. And if another Admin saved the same type while you were working, you're stopped before you overwrite them, told what they changed, and given the choice: reload their version, or review yours against it.

## Still a schema file underneath

Nothing here is locked inside the admin. A type you build exports with `tachyon schema export` like any other, the HTTP API still takes the same changes, and `tachyon schema apply` still works from CI. Build it by clicking, keep it in Git, or both.

## What it can't do yet

A content type's slug is fixed once it's created, and a saved change can't be undone, which is why the review comes first. Access rules and preview settings show as they're stored but aren't edited here yet. And it's for Admins: no other built-in role can open it.
