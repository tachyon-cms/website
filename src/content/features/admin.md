---
title: "An admin your editors already know how to use."
summary: "Open /admin/ and you're on familiar ground: a menu down the left, a publish box on the right, drafts, scheduling, a media library and a builder for your content types. It's a first admin, and it says plainly what it can't do yet."
description: "Open /admin/ for lists, a publish box, drafts, scheduling, media and a builder for your content types, laid out like WordPress. A first admin, plainly labeled."
status: today
sources:
  - README.md#what-works-today
  - README.md#first-run
  - README.md#who-can-do-what
  - README.md#roadmap
---

## What's there in v0.7.0

Open `/admin/` on your server. On a fresh install, the setup wizard makes your Admin account, then offers you somewhere to start: a Blog, a Business site with services, a team and testimonials, or Docs. So the first thing you see isn't an empty dashboard.

<figure class="shot">
  <a href="/media/admin/s03-dashboard.png"><picture><source type="image/avif" srcset="/media/admin/s03-dashboard-680.avif 680w, /media/admin/s03-dashboard-1000.avif 1000w, /media/admin/s03-dashboard-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s03-dashboard-680.webp 680w, /media/admin/s03-dashboard-1000.webp 1000w, /media/admin/s03-dashboard-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s03-dashboard.png" alt="The TachyonCMS dashboard for a small bakery's blog. A dark menu down the left lists Dashboard, Pages, Posts, Media, Categories, Site and Content types. An At a glance box counts 1 page, 10 posts, 4 media files and 3 categories, each with an Add new link, and a Recently edited list names the latest posts and pages." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Straight after the Blog template, with a made-up bakery's posts in it. The menu is built from your content types.</figcaption>
</figure>

After that, it's the layout WordPress taught everyone. A menu down the left. Lists with status tabs, search and bulk actions. An edit screen with the publish box on the right and the permalink under the title. Move to Trash comes with Undo.

<figure class="shot">
  <a href="/media/admin/s05-edit.png"><picture><source type="image/avif" srcset="/media/admin/s05-edit-680.avif 680w, /media/admin/s05-edit-1000.avif 1000w, /media/admin/s05-edit-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s05-edit-680.webp 680w, /media/admin/s05-edit-1000.webp 1000w, /media/admin/s05-edit-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s05-edit.png" alt="The edit screen for a post called We're open on Sundays now. On the left: title, slug, excerpt, and a rich text editor holding a table of opening hours. On the right: a Publish box reading Status: Published, with Save draft, Unpublish, Move to Trash and Update, then boxes for the featured image and the categories." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Fields on the left, the publish box on the right, where years of WordPress taught you to look.</figcaption>
</figure>

Behind that sit drafts, scheduling in your own time zone and autosave, a rich text editor, and a media library where you crop an image and set its focal point. And if someone else saved the post while you were typing? You're told what they changed before anything gets overwritten.

<figure class="shot">
  <a href="/media/admin/s08-focal-point.png"><picture><source type="image/avif" srcset="/media/admin/s08-focal-point-680.avif 680w, /media/admin/s08-focal-point-1000.avif 1000w, /media/admin/s08-focal-point-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s08-focal-point-680.webp 680w, /media/admin/s08-focal-point-1000.webp 1000w, /media/admin/s08-focal-point-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s08-focal-point.png" alt="The Edit image dialog over a picture of the sun rising behind green hills. A round focal point marker sits on the sun, crop handles frame the edges, and beside the image are crop settings for X, Y, width and height, with a note that the arrow keys move the focal point." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>Click the part of the picture that matters, or move the point with the arrow keys. Image sizes are cropped around it.</figcaption>
</figure>

Admins get one more screen, Content types. That's where your site gets its shape: collections like Posts, one-off pages like Site settings, and blocks you reuse inside others, built field by field in plain words like "Paragraph text". Beside the fields sits the edit screen your writers will get, so you can type into it before they do.

<figure class="shot">
  <a href="/media/admin/s09-builder.png"><picture><source type="image/avif" srcset="/media/admin/s09-builder-680.avif 680w, /media/admin/s09-builder-1000.avif 1000w, /media/admin/s09-builder-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s09-builder-680.webp 680w, /media/admin/s09-builder-1000.webp 1000w, /media/admin/s09-builder-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s09-builder.png" alt="The Posts content type in the builder. On the left, its fields: title, slug, excerpt, content, featuredImage and categories, each with its type in plain words, such as Paragraph text and Link to other content. On the right, the Editor view: the Add new post screen a writer will see." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The field list, and beside it the screen your writers will get, redrawn from changes you haven't saved.</figcaption>
</figure>

And before a change saves, you're told what it does to what's already written: "Excerpt is removed. 3 of 12 posts have one; it's deleted from them." Nothing happens until you press the button.

<figure class="shot">
  <a href="/media/admin/s10-review.png"><picture><source type="image/avif" srcset="/media/admin/s10-review-680.avif 680w, /media/admin/s10-review-1000.avif 1000w, /media/admin/s10-review-1600.avif 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><source type="image/webp" srcset="/media/admin/s10-review-680.webp 680w, /media/admin/s10-review-1000.webp 1000w, /media/admin/s10-review-1600.webp 1600w" sizes="(min-width: 64rem) 63rem, calc(100vw - 32px)" /><img src="/media/admin/s10-review.png" alt="The Review changes to Posts dialog. Under the heading These changes touch content that's already written, it reads: Excerpt is removed. 3 of 12 posts have one; it's deleted from them. The two buttons are Back to editing and Delete Excerpt from 3 posts and save." width="1600" height="1000" loading="lazy" decoding="async" /></picture></a>
  <figcaption>The server counts the posts the change would touch before anything is saved. The button says exactly what it's going to do.</figcaption>
</figure>

Since v0.7.0 the people are here too. Add someone with a temporary password, change their email or role, or remove one or many at once, and see what each role can do and how many people hold it. Your own account sits in the top-right menu: your profile, your password, the sessions you're signed in on and your API keys.

## Built into the binary

There's nothing else to deploy. The admin ships inside the same `tachyon` binary and Docker image as the API, and every button follows what the server would let you do. An Author sees straight away that a post isn't theirs to change, instead of finding out when the save fails.

It works from the keyboard, from setup to a published post, and holds up on a 320 px screen. We test it in Chromium, Firefox and WebKit.

## What it can't do yet

It's a first admin, not a finished one. What's still missing is a screen for the trash and one for version history, and there's no live preview pane. The trash and history still go through the API. The [roadmap](/roadmap) has them next. And in the builder, you can't rename a slug yet, and a saved change can't be undone.

## The test it has to pass

Someone who has only ever used WordPress should be able to sit down and run a site with it, without training: adding a content type, writing a post, scheduling it. Since v0.6.0 all three happen in the admin, and a test builds a Products type by keyboard alone in three browsers. We haven't sat a real WordPress user down with it yet, so we're not calling the test passed until we have.
