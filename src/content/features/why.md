---
title: "You've already done this sum."
summary: "Plugins, patches and a slow page, or a developer tool your editors can't use. TachyonCMS is built so you stop choosing which bill to pay."
status: today
sources:
  - README.md#why-another-cms
  - README.md#what-works-today
  - README.md#roadmap
  - README.md
  - Cargo.toml
  - crates/tachyon-db/src/query.rs
  - .github/workflows/release.yml
  - LICENSE
  - README.md#first-run
  - crates/tachyon-api/src/auth/routes.rs
  - admin/src/lib/setup/blog.json
  - https://docs.tachyoncms.com/upgrading/
  - https://patchstack.com/whitepaper/state-of-wordpress-security-in-2026/
  - https://almanac.httparchive.org/en/2024/cms
---

## The sum you already know

Run a WordPress site for a year and you learn the arithmetic. A theme, then a plugin for forms, one for SEO, one for caching, one for backups, and one for the thing the theme almost did. Each comes from a different team on its own release schedule. Each is code running on your server.

That's where the patches come from. Patchstack counted 11,334 new vulnerabilities in the WordPress ecosystem in 2025: 91% in plugins, 9% in themes, and six in WordPress itself, all of them low priority. Nearly half, 46%, had no fix from their developer by the day they were made public. The core is the part that's fine. What keeps you up is the dozen things bolted onto it.

The page pays as well. In the HTTP Archive's 2024 Web Almanac, 40% of WordPress sites passed Google's Core Web Vitals on mobile. Six in ten didn't.

So you try the other side: typed, API-first, a pleasure to code against. Then whoever writes the Tuesday newsletter opens it, finds a tree of fields where a Publish button should be, and messages you. Every Tuesday.

Two bills, and you've been told to pick one. We don't think you should have to.

## One file, one screen

The pair at the top of this page is the whole idea. One half is the posts type from the Blog starter, a schema file you can diff in a pull request. The other is what your editor gets from it: a title, a slug, an excerpt, a rich text editor, and the featured image and categories in the sidebar, with the Publish box where WordPress taught them to look for it.

Nobody drew that screen. The file did. Add a field to the file and the screen grows a box for it, so your code and your editor are always reading the same thing.

## What an update costs here

A TachyonCMS install is one binary, or one Docker image, with Postgres beside it. Upgrading means a new binary on the same database. The server runs its own migrations when it starts, so most upgrades are a restart, and [the upgrade guide](https://docs.tachyoncms.com/upgrading/) lists what each release asks of you first.

There are no plugins to keep in step, because there are no plugins yet. That cuts both ways, and the end of this page says so.

## Fast, and you can see why

It's Rust on Axum and Tokio, and published content is read from a single row. That's an argument from how it's built, not a number. Reproducible benchmarks against the popular CMSs come first, method and all, and only then will we quote one.

## Safe, by default rather than by checklist

There's no `unsafe` code; the compiler is told to refuse it. Fixed queries are checked at compile time, filters and sorts are built from a validated tree, and every value a request sends travels as a bound parameter. Access rules go into the SQL itself, so a hidden document never leaves the database. [Security](/security) has the rest, including how to check a release before you run it.

## Easy for editors, and the first admin is here

The bar is that someone who has only used WordPress picks it up without training. v0.5.0 is the first admin held to it: writing, drafts, scheduling and a media library, at `/admin/` on your own server, and since v0.6.0 the content types get built there too. [For editors](/editors) tells that story from the editor's chair.

## What you can run today

- An API that appears the moment you define a content type, with [twenty-two field types](/product/content-modelling).
- [Filters, sorting, cursors and populated links](/product/querying), trimmed to what the page needs.
- [Access rules](/product/access-control) down to a single field, compiled into the query.
- [Sessions, scoped API keys](/product/sign-in) and passwords checked against known breaches.
- A [schema file](/product/schema-as-code) you can diff in a pull request, where renames keep their data.
- [An admin](/product/admin) where your editors write, schedule and publish, built into the same binary.

Linux and macOS binaries and a Docker image come with every release, signed.

## When not to pick it yet

You'd find these out in an afternoon, so here they are first.

- Your editor needs to log in tomorrow and run the whole site. Users, roles, version history and the trash have no screen in the admin yet; they go through the API.
- You want a theme. There isn't one. TachyonCMS serves JSON, and the site that shows it is yours to build.
- You need a plugin for something. There are none, and no translations either.
- You're moving a big WordPress site. There's no importer yet. Bulk import is on the roadmap, after the rest of the admin.
- It has to face the public internet. It's pre-alpha, so keep it off public networks for now.
- You need GraphQL. It doesn't exist yet.

If one of those is you, WordPress is the right call today, and [the side-by-side](/compare/wordpress) says so too. If none is, and you're a developer who wants the content model in version control and your editors at a Publish button rather than a tree of fields, this was built for you. It's MIT licensed. And if early is the stage you like to join a project at, the door's open.
