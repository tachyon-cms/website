---
name: Contentful
summary: "Contentful is a hosted content platform with editors, previews and a CDN ready to go. TachyonCMS is software you run yourself, with a first admin where you write, publish and build your content types."
description: "Contentful is a hosted platform with editors, previews and a CDN ready to go. TachyonCMS is software you run yourself, with a first admin."
checked: 2026-10-28
rows:
  - topic: Where it runs
    tachyon: On your server, as a release binary or a Docker image, beside your own Postgres.
    them: Contentful runs it for you. Content goes out through a CDN from data centers around the world, with EU data residency as an option.
    source: https://www.contentful.com/developers/docs/references/api-basics/
  - topic: Reading content
    tachyon: REST, with filters, sorting, cursor paging and populated links. Reading needs no sign-in unless a rule says so.
    them: The Content Delivery API, read-only JSON over the CDN, plus a GraphQL Content API whose schema follows your content types.
    source: https://www.contentful.com/developers/docs/references/api-basics/
  - topic: Writing content
    tachyon: The same REST API, signed in with a session, a bearer token or a scoped API key.
    them: The Content Management API, which Contentful's own web app is built on.
    source: https://www.contentful.com/developers/docs/references/api-basics/
  - topic: Previews and images
    tachyon: Drafts that only people allowed to read them see, with `?draft=true`, and image sizes in WebP and AVIF, cropped around a focal point and made in the background. Live preview on your own site, with short-lived tokens and share links; the admin has no pane to drive it yet.
    them: A Content Preview API for unpublished content, and an Images API that resizes, crops and converts.
    source: https://www.contentful.com/developers/docs/references/api-basics/
  - topic: Editing
    tachyon: A first admin at `/admin/` with lists, an edit screen for every field type, rich text, drafts, scheduling and a media library. Admins build the content types there too, and add people and set their roles. History and the trash still go through the API.
    them: A web app with a rich text editor, scheduled publishing, content versioning, comments and live preview, depending on your plan.
    source: https://www.contentful.com/pricing/
  - topic: Roles
    tachyon: Four built-in roles plus your own, and access rules per collection, global and field that go into the SQL query.
    them: Admin and Editor on Free, Author too on Lite, and custom roles on Enterprise.
    source: https://www.contentful.com/pricing/
  - topic: Languages
    tachyon: Not yet. Localization is planned, with no date.
    them: Two locales on Free, three on Lite, and as many as you agree on Enterprise.
    source: https://www.contentful.com/pricing/
  - topic: Limits
    tachyon: Whatever your server and database can take. There are no quotas.
    them: Free has 10 users and 100K API calls a month, and its Starter Space holds 25 content types and 10,000 records. Lite raises those.
    source: https://www.contentful.com/pricing/
  - topic: Price
    tachyon: Free, under MIT. You pay for your own server and database.
    them: Free for learning and exploring, Lite at $300 a month, and Enterprise quoted.
    source: https://www.contentful.com/pricing/
notYet:
  - The admin is a first one, with no comments, no version history screen, and no trash screen yet.
  - No locales, and no preview pane in the admin yet.
  - No GraphQL. It's planned, with no date.
  - No CDN or hosted service. You run it and keep it up.
  - No apps or webhooks. Both are planned, with no date.
  - It's pre-alpha, so keep it off the public internet for now.
---

## Who should pick which

**Pick Contentful** if you'd rather nobody on your team ran a server. Editors get a finished web app, developers get REST and GraphQL from a CDN, and the plans grow with you. For a marketing team that needs to ship this quarter, that's the safer bet, and it isn't close.

**Pick TachyonCMS** if your content has to stay on infrastructure you control, you don't want record or API-call quotas, or you'd like the whole thing under MIT. It'll ask more of you: you host it, and anything the first admin doesn't cover, you do through the API.

Already on Contentful's free plan and bumping into its limits? That's a fair reason to look around. Just weigh the editing extras you'd be giving up today.
