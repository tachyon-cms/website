---
title: Guides
description: Task guides for building a site on TachyonCMS v0.4.0, from fetching content and previewing drafts to seeding a database and pushing content from CI.
---

Each guide does one job from start to finish, with commands and code that run against TachyonCMS v0.4.0 as shown. They assume you have a server running; [Get started](/get-started) gets you one in five minutes, and [Develop locally](/guides/local-development) sets one up beside your front end.

## Build the site

| Guide | When you want to |
|---|---|
| [Fetch content for your site](/guides/fetch-content) | Read content from your site's server or build step, with a read-only key, small answers and cursor paging |
| [Call the API from a browser](/guides/call-from-the-browser) | Get content into a page when the browser has to make the call, through a proxy on your own origin |
| [Render rich text](/guides/render-rich-text) | Turn a rich text field into HTML, as the server writes it or with your own components |
| [Serve responsive images](/guides/responsive-images) | Write a `<picture>` with AVIF, WebP and a `srcset` from an upload's sizes |
| [Menus and site settings with globals](/guides/globals-for-navigation) | Keep the menu, footer and settings in one place editors can change |
| [SEO fields and a sitemap](/guides/seo-and-sitemap) | Give pages a search title and description, and build `sitemap.xml` |

## Publish and preview

| Guide | When you want to |
|---|---|
| [Preview drafts on your site](/guides/preview-drafts) | Show drafts to your team on a preview route, and to outside reviewers with share links |
| [Keep a static site up to date](/guides/static-site-updates) | Get a publish onto a static or cached site, with no webhooks |
| [Push content from CI](/guides/content-from-ci) | Check Markdown in pull requests and publish it from GitHub Actions on merge |

## Work on it

| Guide | When you want to |
|---|---|
| [Develop locally](/guides/local-development) | Run TachyonCMS in Docker beside your dev server, and start over in seconds |
| [Seed a database](/guides/seed-content) | Bring any empty database to the same state from files in Git, images included |

Looking for how a feature works rather than how to do a task with it? The topic pages under Content, Publishing, Media and Users and access cover each one in depth.
