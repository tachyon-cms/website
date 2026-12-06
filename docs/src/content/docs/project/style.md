---
title: Style guide
description: How the TachyonCMS docs are written, so each new page follows the same rules instead of settling them again.
---

These are the decisions every docs page follows. If you're adding a page or changing one, read this first; it's short. [Write and test docs](/project/write-docs) covers the tooling: how to run the docs, show code in tabs, draw a diagram and add a video.

## Voice

Write to one reader, as *you*. Say *we* for the project. Use contractions. Somebody is reading this between two other things, so get to the point in the first sentence and cut any sentence that only announces the next one.

- Lead with what the reader gets, then how. "Turn drafts on and each document keeps two copies" beats "The `versions` option configures draft behaviour".
- Be concrete. A real field name, a real response, a real number. "Up to 1,000 fields" rather than "a large number of fields".
- Vary sentence length. A long sentence that carries the detail, then a short one that lands it.
- Say what isn't there. If something hasn't shipped, the page says so plainly and doesn't describe it as if it had. The [roadmap](https://tachyoncms.com/roadmap) is where plans live.
- The claims check (`scripts/claims.mjs`) fails the build on filler words and on benchmark-style numbers. We make no claims about speed until there are published benchmarks to back them.

## Page types

Each page is one of these. Don't mix them on one page.

| Type | Where | What it does |
|---|---|---|
| Topic | Docs | Explains one part of TachyonCMS, with working examples, from what it's for to its edge cases |
| Task guide | Docs | One job, start to finish, and the trade-offs. No tour of the feature |
| Tutorial | Tutorials | Builds one thing from nothing, every step with the answer you should see |
| Reference | Reference, CLI | Every option, route or error, to look up rather than read through |
| Internals | Docs | How it works inside, for contributors and the curious |

A tutorial opens with what you'll have at the end, then:

1. **Time**, **cost** and **tested** in its front matter, which the page shows under its title. Leave `cost` out when it's free.
2. Prerequisites.
3. Numbered steps as `##` headings, each ending with the answer you should get.
4. A way to check it works.
5. Clean up: every command that removes what the tutorial made.
6. Where to go next.

## Headings and structure

- Sentence case: `Turn drafts on`, not `Turn Drafts On`.
- One short intro, then the content. No "Overview" heading.
- Numbered lists for steps that must happen in order, bullets for everything else, tables for anything a reader compares or looks up.

## Words

| Write | Not | Why |
|---|---|---|
| collection | content type, model | The API's word: `/api/admin/collections` |
| global | singleton | `/api/globals/{slug}` |
| document | entry, record, item | One row of content in a collection |
| upload collection | media collection | A collection with `upload` set |
| field | attribute, property | `fields` in the schema |
| Admin, Editor, Author, Viewer | admin user, editor role | The built-in roles, capitalised as names |
| sign in | log in | The routes say login; the prose says sign in |
| API key | token, when you mean a key | Session tokens (`tcs_`) and API keys (`tcy_`) are different things |

"Content type" is fine in prose about the idea, as in [Content types](/content-types). The schema itself is always a collection or a global.

## Examples

Examples are where readers copy from, so they have to work exactly as shown.

- Every response comes from a real run on the release the page describes. Never write one by hand.
- Show the request, then the response. Trim long responses to the part that matters, and say so: "(trimmed to `layout`)".
- Use `localhost:3000`, and `curl -g` whenever a URL has square brackets in it.
- Shorten tokens to their prefix: `tcs_…`, `tcy_…`. Never publish a whole one, even from a throwaway run.
- The same people appear across the docs: Ann, an Author; Ben, another Author; Ed, an Editor; and you, the Admin. Their passwords are long passphrases, because short ones are refused.
- Mark a block that the docs-examples job should run as ```` ```sh run ````. Code in tabs comes from snippet files, which it always runs. [Write and test docs](/project/write-docs#run-the-examples) explains both.

## Asides

Asides work because they're rare. Most pages need none.

| Aside | Use it for |
|---|---|
| `:::caution` | Something that costs money, loses data or weakens security. Put it right before the step it's about |
| `:::note` | A fact the reader would otherwise trip over, such as what changed in a release. Sparingly |
| `:::tip` | A shortcut the page doesn't depend on |
| `:::danger` | Something that can't be undone. We haven't needed one yet |

Give a caution a title that says the risk: `:::caution[This deletes every upload]`. A unit test (`docs/scripts/components.test.mjs`) fails on any other kind of aside.

## Code, diagrams and video

- Backticks for commands, routes, field names, settings, environment variables and file paths.
- A diagram earns its place when a flow is hard to follow in prose: what calls what, in which order, with which outcome. It never replaces the text. Its alt text says what the diagram says, and the line under it says what it shows.
- A video or clip shows a real run, with captions. The page around it still says everything the video does, so nobody has to watch to follow along.
- Terminal output is text in a code block, never a screenshot.
