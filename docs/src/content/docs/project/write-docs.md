---
title: Write and test docs
description: Run the docs on your machine, show examples in tabs, draw diagrams, add a video, and keep every page inside the CSP and at Lighthouse 100.
---

The docs live in the [website repo](https://github.com/tachyon-cms/website), under `docs/`, and build with Astro and Starlight. Every written page has an **Edit page** link at the bottom, so for a typo or a wrong sentence that's all you need. The CLI pages don't: they're generated from the release binary, so a fix to one goes in the command's help text in the [main repo](https://github.com/tachyon-cms/tachyoncms). This page is for bigger changes: a new page, runnable examples, a diagram or a video. Read the [style guide](/project/style) for how to write it.

## Run the docs

You need the Node version in `.nvmrc`, and Docker if you want to run the examples.

```sh
npm ci
npm -w docs run dev
```

The dev server reloads as you edit. To check a change the way CI does, build both sites and run the checks in `CONTRIBUTING.md`: unit tests, links, metadata, the claims check, the browser tests and Lighthouse.

Pages are in `docs/src/content/docs`. A page is `.md` unless it needs a component (tabs, a snippet or a video), and then it's `.mdx`. Add every new page to the sidebar in `docs/astro.config.mjs` and to `docs/public/llms.txt`.

## Show an example in several clients

A request someone might send from a script gets curl, JavaScript and Python tabs. The reader's choice carries over to every page, so someone who picks Python sees Python everywhere.

Each tab is a file in `docs/snippets/<page>/`, named after the example:

```text
docs/snippets/sign-in/bearer.sh     curl
docs/snippets/sign-in/bearer.mjs    Node 22, with fetch
docs/snippets/sign-in/bearer.py     Python, with requests
```

Show all three with one line in an `.mdx` page:

```mdx
import Snippet from '../../components/Snippet.astro';

<Snippet name="sign-in/bearer" />
```

Leave a file out and its tab goes with it. Each file prints the response body as JSON, so the runner can check it against the page. [Sign-in](/sign-in#bearer-tokens) has a working example.

For anything that isn't a request, such as npm, pnpm and yarn, use Starlight's own `<Tabs syncKey="pkg">` and `<TabItem>`. Put each tag on a line of its own, so the page's Markdown copy comes out clean.

## Run the examples

`docs/scripts/run-page.mjs` starts TachyonCMS and Postgres from empty (`docs/tests/compose.yml`, the release the docs describe), then runs a page's examples in order:

- every code block marked ```` ```sh run ````;
- every `<Snippet>`, in each client it has.

When a ```` ```json ```` block comes straight after one of them, with no prose between, that's the answer it has to give. IDs, timestamps and tokens are swapped for placeholders before comparing, and a response may hold more than the page shows, so trimmed responses still match. A shell block with no answer after it still has to succeed: curl runs with `--fail-with-body` there, so a `4xx` fails the step. Shell blocks share their variables, so a later block, or a JavaScript or Python tab, can use a token an earlier one saved.

```sh
npm -w docs run examples                                       # every page that has examples
node docs/scripts/run-page.mjs docs/src/content/docs/sign-in.mdx   # one page
TACHYON_PORT=3091 npm -w docs run examples                     # if port 3000 is taken
```

Each page's steps start in an empty folder of their own. A page that needs files there, a photo to upload say, keeps them in `docs/tests/fixtures/<page>/`, such as `docs/tests/fixtures/guides/responsive-images/harbour.jpg`, and the folder starts with a copy. Steps can also run `tachyon`, for pages about `tachyon content`, and `docker compose`, which reaches the examples stack the way a reader's reaches theirs.

The Python examples need `requests` (`pip install requests`), and the `tachyon` steps need the release binary on your `PATH` ([Install](/install)). CI runs every page in the `docs-examples` job on each pull request, with both.

## Draw a diagram

Write the diagram in Mermaid, in `docs/diagrams/<name>.mmd`, then render it:

```sh
npm -w docs run diagrams
```

That draws it in the brand colours in a headless browser and writes `docs/src/assets/diagrams/<name>.svg`, with no script, no styles and no fonts to fetch. Commit both files. Show it with a Markdown image and a line that says what it shows:

```md
![What the diagram says, in a sentence or two.](../../assets/diagrams/drafts.svg)

*What it shows, in one line.*
```

Keep diagrams tall rather than wide (`flowchart TB`): the column is narrow, and a wide drawing shrinks its text. The docs build fails if a render is missing or out of date with its source, the Mermaid version or the colours, and a unit test fails one that holds anything the CSP would block. [Drafts and publishing](/drafts) has one.

## Add a video

Clips are cut from our walkthrough videos and served from the docs themselves, with no player from another site:

| File | Where |
|---|---|
| The clip, H.264 MP4 with `faststart` | `docs/public/media/video/<slug>.mp4` |
| Its captions, WebVTT | `docs/public/media/video/<slug>.vtt` |
| A poster frame, WebP, under 120 KB | `docs/src/assets/video/<slug>.webp` |

```mdx
import Video from '../../components/Video.astro';

<Video slug="start-here-compose" title="What the clip shows, and how long it is." />
```

The player downloads nothing but its poster until someone presses play, shows captions by default, and puts the transcript under the video for anyone who'd rather read. Pass `youtube` with the full address of the same video on YouTube, and the caption links to it. [Deploy with Docker](/deploy/docker#run-it-with-postgres) has one.

Each clip must stay under the 25 MiB a static asset can be. A clip of a terminal comes to about 2 MB a minute at 1080p.

## Tutorial front matter

A tutorial says how long it takes, what it costs and when it was last tested, under its title:

```yaml
time: about 30 minutes
cost: about 10 cents          # leave out when it's free
tested: { version: 0.4.0, date: 2026-12-05, by: hand }
```

`by` is `ci` when the docs-examples job runs the page on every release, and then `version` has to be the current release or a test fails. A tutorial run by hand, such as one on a cloud account, keeps the version it last ran on until someone runs it again.

## What every page has to keep

The docs serve a strict Content Security Policy and Lighthouse scores 100 in every category, on mobile and desktop. A change that breaks either fails CI.

- **No inline styles.** The build moves Starlight's own `style=""` attributes into one hashed stylesheet, and fails on any it can't move. Style a component in its `<style>` block.
- **No inline event handlers,** and no script from another origin. An inline `<script>` is allowed by its hash, which the build works out itself.
- **Nothing from another origin.** No iframes, embeds, web fonts or images from elsewhere: the docs send `Cross-Origin-Embedder-Policy: require-corp`, which blocks them even if the policy didn't.
- **Images through `astro:assets`,** so they get a size, a modern format and a long cache life. Image sources stay under 120 KB.
- **Link text that makes sense alone.** "Read more" fails the link check.
- **A description of 50 to 160 characters** in the front matter.

Each page also comes out as Markdown, at its URL plus `.md` and in `llms-full.txt`. Tabs become one labelled code block per tab, a video becomes a link to its file and captions, and a diagram links to its SVG. A browser test fails if a component or an `import` line is left in any of them.
