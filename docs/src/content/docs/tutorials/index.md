---
title: Tutorials
description: Step-by-step walkthroughs that build something with TachyonCMS v0.4.0, from an empty database to a working result, with the real responses at every step.
---

Each tutorial builds one thing with TachyonCMS v0.4.0, from an empty database to a working result. You run every command yourself, each step shows the answer you should get back, and each one ends by removing what it made. Under each title you'll find how long it takes and when it was last tested.

| | Tutorial | Time | You need | Cost |
|---|---|---|---|---|
| 1 | [Get started](/get-started) | 5 minutes | Docker, `curl` and `jq` | Free |
| 2 | [Build an information website](/tutorials/info-website) | 40 minutes | Docker, Node, `tachyon`, `curl` and `jq` | Free |
| 3 | [Add a blog to it](/tutorials/info-website-with-blog) | 40 minutes | Tutorial 2's folder | Free |
| 4 | [Build a blog](/tutorials/build-a-blog) | 30 minutes | Docker, `curl` and `jq` | Free |

New here? Start with 1. It takes a post from Markdown to HTML in five requests. Building a website? Do 2 and then 3: they make a real site with Astro from content you keep in Git. 4 stays on the API side, with access rules and sign-in.

## Build an information website

In [Build an information website](/tutorials/info-website) you make Harbour Café's site:

- describe pages built from hero, text, image and call-to-action blocks, a photo library with two image sizes, and a `site` global for the menu and footer, all in one schema file;
- write every page as Markdown and push the folder with `tachyon content push`;
- build static HTML with Astro, with each photo as a `<picture>` in AVIF, WebP and JPEG.

[Add a blog to it](/tutorials/info-website-with-blog) carries on from there: posts, authors and categories, pages of posts walked with a cursor, an RSS feed, and drafts you see in a preview build before you publish them.

## Build a blog

In [Build a blog](/tutorials/build-a-blog) you start TachyonCMS and Postgres with Docker, then:

- add two authors who sign in with their own tokens;
- create a `posts` collection with a slug, an author and a `published` flag;
- write an access rule so drafts are visible only to the person who wrote them, and to Admins;
- query the front page, a single post and one author's posts, with each author's name filled in.

They all run on your own machine and cost nothing. If you'd rather learn one topic at a time, start with [Concepts](/concepts) instead.
