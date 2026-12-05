---
title: Tutorials
description: Step-by-step walkthroughs that build something with TachyonCMS v0.4.0, from an empty database to a working result, with the real responses at every step.
---

Each tutorial builds one thing with TachyonCMS v0.4.0, from an empty database to a working result. You run every command yourself, each step shows the answer you should get back, and each one ends by removing what it made. Under each title you'll find how long it takes and when it was last tested.

| | Tutorial | Time | You need | Cost |
|---|---|---|---|---|
| 1 | [Get started](/get-started) | 5 minutes | Docker, `curl` and `jq` | Free |
| 2 | [Build a blog](/tutorials/build-a-blog) | 30 minutes | Docker and `curl` | Free |

New here? Start with 1. It takes a post from Markdown to HTML in five requests, and 2 builds on the same ideas.

## Build a blog

In [Build a blog](/tutorials/build-a-blog) you start TachyonCMS and Postgres with Docker, then:

- add two authors who sign in with their own tokens;
- create a `posts` collection with a slug, an author and a `published` flag;
- write an access rule so drafts are visible only to the person who wrote them, and to Admins;
- query the front page, a single post and one author's posts, with each author's name filled in.

Both run on your own machine and cost nothing. If you'd rather learn one topic at a time, start with [Concepts](/concepts) instead.
