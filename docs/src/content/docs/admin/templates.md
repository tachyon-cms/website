---
title: Templates
description: The Blog, Business and Docs templates in the setup wizard and the Content types screen, and exactly which content types and fields each one makes.
---

A template is a set of content types made for one kind of site, so you can start writing instead of designing a content model. There are three: Blog, from v0.5.0, and Business and Docs, from v0.6.0.

You'll meet them in two places. The [setup wizard](/admin/setup-wizard#choose-what-to-start-with) offers them as `Start with`, right after you create the first Admin. Later, `Start from a template` on the [Content types screen](/admin/content-types#start-from-a-template) offers all three again, to anyone who may change content types.

Whichever you pick, what it makes is ordinary: collections, globals and shared blocks, as if you'd built them yourself. Change them in the [builder](/admin/content-types), or export them with [`tachyon schema export`](/cli/tachyon-schema-export), edit the file and apply it again.

## How a template is added

Each content type is made in turn, in the order the tables below list them, so that each one exists before anything links to it. The screen shows each one's progress as it goes.

What happens when a slug is already taken depends on where you are:

- **In the setup wizard,** a slug that's taken is skipped, marked `Already there, skipped`, and the rest are made. [When something's in the way](/admin/setup-wizard#when-somethings-in-the-way) covers the messages.
- **On the Content types screen,** a template whose slugs already exist isn't added at all, and the dialog names them before anything is made.

Either way, if the server refuses one part-way through, the ones before it stay made, and `Try again` finishes the rest.

All three share the same `media` collection, so you can't add a second template on top of the first from the Content types screen. They're for a fresh site, or one without those content types.

## Blog

Posts, pages and categories, for a blog or a simple site with one. It makes four collections and a global:

| Slug | Kind | In the sidebar | Fields |
|---|---|---|---|
| `media` | Upload collection | `Media` | `alt` (`Alt text`, required). Images only, with a focal point and a 300 × 300 `thumbnail` size |
| `categories` | Collection | `Categories`, under `Blog` | `title` (required), `slug` made from the title |
| `pages` | Collection, drafts on | `Pages` | `title` (required), `slug`, `content` rich text that can link to pages and hold images from `media` |
| `posts` | Collection, drafts on, autosaved after 2 seconds | `Posts` | `title` (required), `slug`, `excerpt`, `content` rich text that can link to pages and posts and hold images; in the edit screen's sidebar, `featuredImage` from `media` and any number of `categories` |
| `site` | Global | `Site`, under `Settings` | `siteTitle`, `tagline` |

## Business

A small company's site: what you offer, who you are, what customers say, and pages built from blocks. It makes two shared blocks, five collections and two globals:

| Slug | Kind | In the sidebar | Fields |
|---|---|---|---|
| `media` | Upload collection | `Media` | `alt` (`Alt text`, required). Images only, with a focal point and a 300 × 300 `thumbnail` size |
| `hero` | Shared block | Not listed | `heading` (required), `text`, `image` from `media`, `buttonLabel`, `buttonLink` |
| `cta` | Shared block, `Call to action` | Not listed | `heading`, `text`, `buttonLabel` and `buttonLink`, all required but `text` |
| `services` | Collection, drafts on, at `/services/{slug}` | `Services`, under `Company` | `title` (required), `slug`, `summary`, `image` from `media`, `description` rich text, `price` |
| `team` | Collection | `Team`, under `Company` | `name` (required), `jobTitle`, `photo` from `media`, `bio`; `order`, a whole number, in the sidebar |
| `testimonials` | Collection | `Testimonials`, under `Company` | `quote` and `name` (required), `company`, `photo` from `media` |
| `pages` | Collection, drafts on, autosaved after 2 seconds, at `/{slug}` | `Pages` | `title` (required), `slug`, then two tabs. `Content` holds `layout`, rows of blocks. `SEO` holds `seo`: a `title` of up to 60 characters, a `description` of up to 160, and an `image` |
| `site` | Global | `Site`, under `Settings` | `siteName`, `logo` from `media`; `contact`, a group of `email`, `phone` and `address`; `openingHours`, rows of `days` and `hours`; `social`, rows of a `network` (Facebook, Instagram, LinkedIn, X or YouTube) and a `url` |
| `navigation` | Global | `Navigation`, under `Settings` | `header` and `footer` menus, each rows of a `label` and a `page` |

A page's `layout` takes five kinds of row: the shared `hero` and `cta` blocks, plus three of its own:

| Block | Fields |
|---|---|
| `text` | `content`, rich text |
| `features` | `heading`, and `items`: rows of a `title`, `text` and an `image` |
| `testimonials` | `heading`, and `items`: any number of documents from `testimonials` |

Because `hero` and `cta` are shared blocks, another collection can use them too. Change one, and every collection that uses it is checked and migrated in the same step. See [Blocks](/blocks).

## Docs

A documentation site: pages in sections, nested under each other, with a menu. It makes three collections and two globals:

| Slug | Kind | In the sidebar | Fields |
|---|---|---|---|
| `media` | Upload collection | `Media` | `alt` (`Alt text`, required). Images only, with a focal point and a 300 × 300 `thumbnail` size |
| `sections` | Collection | `Sections` | `title` (required), `slug`, `description`, `order` |
| `docs` | Collection, drafts on, autosaved after 2 seconds, at `/docs/{slug}` | `Docs` | `title` (required), `slug`, `summary`, `content` rich text; in the edit screen's sidebar, its `section`, a `parent` doc and an `order` |
| `site` | Global | `Site`, under `Settings` | `siteTitle`, `description`, `logo` from `media` |
| `docs_nav` | Global | `Docs navigation`, under `Settings` | `header`: rows of a `label` and a `link` to a doc |

A doc's `content` can link to other docs, hold images from `media` with a `caption` each, and hold a `callout` block, which has a `kind` (`Note`, `Tip` or `Warning`) and its `text` (required).

## Reading them from your site

Each template's content types answer over the API like any you'd make: `/api/posts`, `/api/services`, `/api/globals/site` and so on. [Fetch content](/guides/fetch-content) shows how to read them, and [Menus and site settings with globals](/guides/globals-for-navigation) reads a menu like Business's `navigation` in one request. [Globals](/globals) explains the `site`, `navigation` and `docs_nav` globals.

The `url` that `services`, Business's `pages` and `docs` carry tells the API where each document lives on your site, so rich text links to them come out as paths. Change it to match your routes. See [Rich text](/rich-text#add-a-rich-text-field).
