---
title: Setup wizard
description: "Create the first Admin in the browser, then start empty or from a starter: Blog, or from v0.6.0 Business or Docs. New in v0.5.0."
---

A new install has no accounts, and nothing can change until the first Admin exists. The setup wizard does that in your browser, then offers you a blog to write in straight away, so your first five minutes are spent writing rather than designing a content model.

New in v0.5.0, with the [admin](/admin). A script can still [create the first Admin with `curl`](/install#create-the-first-admin), the only way before v0.5.0.

:::note[The link in the log is the key]
Setup needs a one-time setup token, so a stranger who finds your server before you do can't become its Admin. The server logs it once, as a link: `setup needed: open http://localhost:3000/admin/setup#token=k3JwQ9vT1xZcL0mRb7NfYh2UaD8sEoGiW5pXtV6yHnA to create the first Admin`. Open that link and you're in. The token sits after the `#`, which a browser never sends, so no proxy's log has it.
:::

## Create your account

Open the link from the log. The wizard takes the token from it, removes it from the address bar, and keeps it in memory only, so a reload loses it. It asks for a `Name`, an `Email` and a `Password`, then `Create account`, on `Your account`.

Only the fragment counts. A `?token=` in the address is ignored and removed from it too, because a query string travels to every proxy on the way and no server prints that form.

Opened `/admin/` without the link? While setup is needed, every admin address still brings you here, and the form has one more field, `Setup token`, with the hint `It's in the server log, in the line that starts with setup needed.` Paste the token from that line: everything after `token=`. If it's wrong, the field says the hint again. Log gone, or this server isn't the one that made the token? Run [`tachyon setup-token`](/cli/tachyon-setup-token) on the host and open the link it prints.

The password rules are the server's own, and so are its words when it refuses one: at least 12 characters, not known from a data breach, not one character repeated and not your email. [Password rules](/sign-in#password-rules) lists them. Each problem shows under its field and in a list at the top, and each line in the list takes you to the field.

If someone finished setup while you were typing, you get `Setup has already been done.` with a `Sign in instead.` link.

Once the account exists, the wizard signs you in with the same email and password, so there's no second form to fill in. That needs a secure address: on anything other than `https` or `localhost`, the browser drops the sign-in cookie, and the wizard warns you before you start. [Signing in to the admin](/sign-in#signing-in-to-the-admin) explains.

## Choose what to start with

Next comes `Start with`. v0.5.0 offers `Blog` and `Nothing`; v0.6.0 adds `Business` and `Docs`:

- `Blog`: posts, pages, categories, media and site settings, ready to write in.
- `Business`: services, team, testimonials, pages built from blocks, media and site settings.
- `Docs`: docs in sections, media, site settings and a docs menu, ready to write in.
- `Nothing`: you'll add your own content model with `tachyon schema apply`.

Choose one and press `Finish setup`. `Nothing` takes you to the dashboard, which is empty until you make your own content types, [in the admin](/admin/content-types) from v0.6.0 or [from a schema file](/schema-files).

The wizard only asks someone who may change content types, on an install with no collections or globals of its own. The built-in `users` and `folders` don't count, and neither do shared blocks. Applied a schema before opening the admin? Then the wizard skips this step and takes you to the dashboard.

Changed your mind after choosing `Nothing`? Until the install has a collection of its own, anyone who may change content types, which out of the box means an Admin, sees `Nothing here yet. Create a content type or start from a template.` on the dashboard in v0.6.0, each part a link: one to [make a content type](/admin/content-types#create-a-content-type), the other to [the templates](/admin/content-types#start-from-a-template). Everyone else sees `Nothing here yet. Create a collection with tachyon schema apply.`

The Business and Docs templates behave as the Blog one does below. [Templates](/admin/templates) lists exactly what each one makes, and [Start from a template](/admin/content-types#start-from-a-template) offers all three again later.

## What the Blog starter makes

The starter makes five content types, one at a time, in this order, so that each exists before anything links to it:

| Slug | Sidebar | What it holds |
|---|---|---|
| `media` | `Media` | Images only, each with a required `Alt text`, a focal point and a 300 × 300 thumbnail |
| `categories` | `Blog`, as `Categories` | A title, and a slug made from it |
| `pages` | `Pages` | A title, a slug, and rich text content that can link to pages and hold images from `media`. Drafts on |
| `posts` | `Posts` | A title, a slug, an excerpt, rich text content that can link to pages and posts and hold images, and, in the edit screen's sidebar, a featured image and any number of categories. Drafts on, autosaved two seconds after you stop typing |
| `site` | `Settings`, as `Site` | A global with the site's title and tagline |

They're ordinary collections and a global, with [labels and list settings](/content-types#labels-and-list-settings) for the admin, so change them as you would anything you made yourself: export them with [`tachyon schema export`](/cli/tachyon-schema-export), edit the file, apply it again.

While it works, the wizard shows each one's progress: `Waiting`, `Adding…`, then `Added`. When all five are in, it says `Your blog is ready to write in.` and offers `Go to the dashboard`.

### When something's in the way

The starter never changes what's already there. A slug that's taken, say a `media` collection someone made a moment ago, is marked `Already there, skipped`, and the wizard carries on with the rest. At the end it tells you which ones it left alone, as in `Media already existed, so it was left as it was.` Check that the existing one has what the starter's `posts` and `pages` expect: their image fields point at `media`.

Any other refusal stops the starter at that content type, marked `Couldn't be added`, with the server's reason beside it. The ones after it are `Not added`. What was made stays made. Fix the cause and press `Try again`: whatever was added the first time is now skipped as already there, and the rest is made.

A large install can queue a schema change as a [job](/content-types#large-changes-run-as-a-job). The wizard waits for it, checking once a second for up to a minute. If it's still going after that, it tells you the job's ID and asks you to reload in a minute and try again.
