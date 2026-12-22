---
title: "An admin your editors already know how to use."
summary: "Open /admin/ and you're on familiar ground: a menu down the left, a publish box on the right, drafts, scheduling, a media library and a builder for your content types. It's a first admin, and it says plainly what it can't do yet."
description: "Open /admin/ for lists, a publish box, drafts, scheduling, media and a builder for your content types, laid out like WordPress. A first admin, plainly labelled."
status: today
sources:
  - README.md#what-works-today
  - README.md#first-run
  - README.md#who-can-do-what
  - README.md#roadmap
---

## What's there in v0.6.0

Open `/admin/` on your server. On a fresh install, the setup wizard makes your Admin account, then offers you somewhere to start: a Blog, a Business site with services, a team and testimonials, or Docs. So the first thing you see isn't an empty dashboard.

After that, it's the layout WordPress taught everyone. A menu down the left. Lists with status tabs, search and bulk actions. An edit screen with the publish box on the right and the permalink under the title. Move to Trash comes with Undo.

Behind that sit drafts, scheduling in your own time zone and autosave, a rich text editor, and a media library where you crop an image and set its focal point. And if someone else saved the post while you were typing? You're told what they changed before anything gets overwritten.

Admins get one more screen, Content types. That's where your site gets its shape: collections like Posts, one-off pages like Site settings, and blocks you reuse inside others, built field by field in plain words like "Paragraph text". Beside the fields sits the edit screen your writers will get, so you can type into it before they do. And before a change saves, you're told what it does to what's already written: "Excerpt is removed. 3 of 12 posts have one; it's deleted from them." Nothing happens until you press the button.

## Built into the binary

There's nothing else to deploy. The admin ships inside the same `tachyon` binary and Docker image as the API, and every button follows what the server would let you do. An Author sees straight away that a post isn't theirs to change, instead of finding out when the save fails.

It works from the keyboard, from setup to a published post, and holds up on a 320 px screen. We test it in Chromium, Firefox and WebKit.

## What it can't do yet

It's a first admin, not a finished one. There's no screen yet for users and roles, for your own password and API keys, or for the trash and version history, and there's no live preview pane. Those still go through the API. The [roadmap](/roadmap) has them next. And in the builder, you can't rename a slug yet, and a saved change can't be undone.

## The test it has to pass

Someone who has only ever used WordPress should be able to sit down and run a site with it, without training: adding a content type, writing a post, scheduling it. As of v0.6.0 all three happen in the admin, and a test builds a Products type by keyboard alone in three browsers. We haven't sat a real WordPress user down with it yet, so we're not calling the test passed until we have.
