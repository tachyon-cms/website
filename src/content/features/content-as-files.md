---
title: "Keep your posts in Git. Push them from CI. Pull them back out."
summary: "One command turns a folder of Markdown into documents on your server. Run it again with nothing changed and it writes nothing at all. A second command brings the server back out as files you can push again. Both commands have shipped since v0.4.0."
description: "Keep posts as Markdown in Git, push them to TachyonCMS from your laptop or CI, images included, and pull the server back out as files."
status: today
sources:
  - README.md#what-works-today
  - README.md#pushing-and-pulling-content
  - https://docs.tachyoncms.com/content-files
  - https://docs.tachyoncms.com/guides/content-from-ci
  - https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.4.0
---

## Write it where you already write

Some posts never needed a form. The changelog, the docs, a blog that three developers write in their editors: you'd rather keep those in Git, review them in a pull request and ship them on merge, the same as the code beside them. So that's how it works. One folder per collection, one file per post:

```text
content/
  authors/rosa.md
  posts/sunday-hours.md
  posts/new-rye.md
  posts/img/sourdough.jpg
```

The file name is the slug. Front matter keys are field names, and the Markdown body lands in the post's rich text field. Got two of those? `_body` in the front matter says which one the body fills, and pull writes it back the same way. `author: rosa` names an author by slug, and push looks up the id for you. Anything starting with `.` or `_` stays home, so `_drafts/` never leaves your laptop.

## Push twice, and the second one writes nothing

That's the four runs at the top of the page, and it's the part that makes the rest safe. Push compares every file with the server's copy before it sends anything, so the second run prints nothing but `=` and stops. No new version, no new `updatedAt`. Change one summary and you get `~ update posts/sunday-hours: summary`, with only that field sent. Your history shows real edits and nothing else, even if CI pushes on every merge.

The picture went up once, too. Put an image beside a post, point at it from the body or the front matter, and push uploads it to your media collection with the alt text you wrote, if the collection has an `alt` field. Next time it hashes the file and finds the same upload already there, and so will a colleague's clone.

## From CI, with a key that can do one job

Your CI job doesn't need a database connection, or a VPN to reach one. Both commands talk to a running server over HTTP with an API key, the way your site does, so a GitHub Actions job can push to a server anywhere. The key is read from `TACHYON_API_KEY` and never from a flag, which keeps it out of your shell history and your CI logs. Scope it, too. The pull request check gets a key that can write posts and media and nothing else; only the one that runs on merge can publish. And every write goes through the same access rules and validation as any other.

`--dry-run` prints the same lines and writes nothing, so a pull request with an unknown field, a dead link or a missing image fails its check before anyone merges it. Exit codes are made for a script: 0 when everything went through, 1 when a file failed and the rest still did, 2 when it stopped on a bad flag, a missing key or a server it couldn't reach.

## Publishing that won't ship someone else's edit

Add `--publish` and each draft goes live after it's written: `^ publish posts/sunday-hours`. Unless it shouldn't. Say an editor fixed a typo in a summary in the admin, and your file doesn't set `summary`. Publishing would put their unreviewed change live, so push writes yours to the draft, leaves the live copy alone, and tells you why:

```text
! posts/intro: not published; the draft and your files differ on summary
```

The same goes for a post somebody scheduled, since their date wins, and a file that says `_status: draft`. Each gets a `!` line and the run still exits 0. Run `--dry-run --publish` first and you get the forecast.

## Pull it back out

`tachyon content pull` goes the other way. Point it at an empty folder and you get one file per document, in the shape push reads, so you can pull a server, push it straight back, and nothing changes. `--markdown` writes posts you can edit, front matter and a body, with the id and its `_status` at the top. `--files` downloads the uploads and checks each one against the hash the server stored. Use both and the posts link their images by path.

That makes it a backup you can read, and a way to carry a whole site from staging to production. Turn on `allow_id_on_create` on the server you're moving to, and every document keeps its id and its links.

## What it can't do yet

Push never deletes. A document with no file stays on the server, and renaming a file without an `id` in it makes a second post. Links to local files that aren't images, like a PDF, aren't uploaded yet. Users don't push, since passwords can't go in files. Version history, schedules and the trash stay on the server, and globals only come along with `--globals`. A dry run can't see a value only the server would refuse. And a post Markdown can't say exactly, one with a superscript for instance, comes out of a pull as JSON, with a line saying why.
