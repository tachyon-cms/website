---
title: Content types in the admin
description: Build collections, globals and shared blocks in the admin, see what a change does to stored content before saving, and start from a template.
---

A content type is the shape of your content: Posts with a title, a slug and a body, a Site settings page with a logo. In the admin you build one the way you'd lay out a form, field by field, and before anything is saved you're told, with counts, what the change does to what's already written. "3 of 12 posts have one; it's deleted from them" comes before the save, not after.

New in v0.6.0. Everything here still works over the [HTTP API](/content-types) and with [`tachyon schema apply`](/schema-files), and what you build in the admin exports with [`tachyon schema export`](/cli/tachyon-schema-export) like anything else.

Rather watch first? [Build content types in the admin](https://www.youtube.com/watch?v=E45Y1dKqLbU) builds one, changes it, and shows what the change deletes before it's saved, with captions.

## Who can use it

Content types need the `schemas` ability, which among the built-in roles only an Admin has. For anyone with it, the sidebar ends with `Content types`, and each collection's list and each global's edit screen gets an `Edit fields` link to its builder.

Anyone else who opens `/admin/content-types/` gets `You don't have permission to change content types.` There's no read-only view.

## The Content types screen

`Content types` lists everything you can build, one row each, with `Name`, `What it is`, `Fields`, `Items` and an `Edit fields` link:

| What it is | Means |
|---|---|
| `Content (many items)` | A collection |
| `Files` | A collection that holds files, such as `media` |
| `Settings (one page)` | A global |
| `Block (used in 2)` | A [shared block](/blocks#shared-blocks), and how many content types use it |
| `Built in` | `users`, whose profile fields you can add to |

Collections and globals come first, in sidebar order, then any hidden from the sidebar, A to Z, then shared blocks A to Z, then `users`. The built-in `folders` collection isn't listed, since the folder screens depend on it. `Items` counts each collection's documents; globals, blocks and `users` show a dash.

While a change to a content type is running in the background, its row says `Changing…` with the time it started, and the list reloads when it's done.

## Create a content type

`Add new` opens a menu with the three kinds:

- `Content (many items, like Posts)`: a collection. It asks for a `Plural name` and a `Singular name`.
- `Settings (one page, like Site settings)`: a global. It asks for one `Name`.
- `Reusable block (used inside Flexible content)`: a shared block, with a plural and singular name.

The `Slug` fills in from the name as you type: `Site settings` becomes `site_settings`. It's the content type's name in the API and in web addresses, and as the form says, `You can't change it once it's created.` Edit it before you go on if you want something else. A slug that's taken is caught here: `There's already a content type called products.`

`Create and add fields` opens the builder. Nothing is on the server yet. A new collection starts with one field, a required `Title` that names its documents in lists, which you can remove; a global and a block start empty. When you're done, `Review and save` shows `Creates Products with 4 fields.` and `Create Products` makes it. A new collection or global is in the sidebar straight away; a shared block never is.

## The builder

The builder is the page behind `Edit fields`, headed `Posts › Edit fields`. It has two tabs over one set of changes, and one `Review and save` button for both. Nothing you do on either tab reaches the server until you confirm the review.

- **Fields**: the field list, with the editor view beside it.
- **Settings**: names, drafts, the list screen and the rest of the content type's own settings.

Leave with unsaved changes and the admin asks first: `Leave without saving? Your changes to Posts will be lost.` With nothing changed, the button reads `No changes` and does nothing.

### The field list

Each row shows the field's label, its name in the API, its type in words (`Paragraph text`, `Link to other content`) and `required` if it is. Click a row to open its settings in place. One row is open at a time, and opening another keeps what you typed in the first.

Groups, repeaters, rows, collapsible sections, tabs and blocks show their own fields indented underneath, each with its own `Add field to SEO` button.

To reorder, drag a row by its handle, or use its move up and move down buttons. The keyboard way announces where the field landed: `Moved Meta title to position 1 of 2 in SEO.` The `⋯` menu on each row has `Edit`, `Duplicate`, `Move to…` and `Delete`.

Moving a field between rows, collapsible sections and unnamed tabs only changes the layout, so its content stays put. Moving it into or out of a group, a repeater, a block or a named tab is different: content is stored by where the field sits, so what's in it doesn't follow. Dragging won't do that. `Move to…` lists those places under `These start the field empty` and asks first: `Subtitle will start empty in SEO. What's in it now is removed when you save.`, with `Move anyway`.

A deleted field moves to `Removed when you save:` under the list, with an undo for each. It's only gone once you confirm the review.

### Add a field

`Add field` asks for a type, in five groups:

| Group | Types |
|---|---|
| Basic | Text, Paragraph text, Number, Yes / No, Date, Email, Web address, Slug (part of the URL) |
| Choices | Dropdown, Radio buttons |
| Content | Rich text, Image or file, Link to other content, Group, Repeater, Flexible content (blocks) |
| Layout | Side by side (row), Collapsible section, Tabs |
| Advanced | Code, JSON, Map point, Items that link here (join), Value from linked content (virtual) |

Then a `Label`, a `Required` box and whatever the type can't do without: the choices for a dropdown, what a link points at, the first block type. The name in the API comes from the label, so `Price (USD)` gives `priceUsd`. `Change` beside it lets you pick your own.

Only types the server accepts at that spot are offered. A slug field goes at the top level only. A join can't go inside a repeater or a block, or on a settings page. `Image or file` stays greyed out until a content type holds files, with `No content type holds files yet. Create one with Files on.`

[Field settings](/admin/field-settings) has every type's settings, in the builder's words.

### The editor view

Beside the list, the editor view draws the edit screen your writers will get, from the changes you haven't saved yet: `Add new post` for a collection, the page itself for a global, a row of Flexible content for a block. Type into it to see how the checks behave. Nothing you type is sent anywhere. Link and file pickers search your real content, and anything that would create something says `Works on real posts` instead.

Each field there has an `Edit field` button that opens its row in the list. On a screen narrower than 1100 pixels, the editor view becomes a third tab, `Editor view`; under 960 pixels it sits below the list.

### Settings

The Settings tab holds what belongs to the content type rather than to one field:

| Section | What you set |
|---|---|
| Names | Plural and singular. The slug shows as `Slug: posts (fixed)` |
| Editing | `Drafts: save work before it's published`, autosave, how many old versions each document keeps, and, from v0.8.0, `Warn when someone else is editing` with how long a lock lasts (see [Locking](/admin/locking#change-the-length-or-turn-it-off)) |
| List screen | Title field, columns, what search looks in, page sizes, sidebar heading, description, `Hide from the sidebar`, `Hide the API link on edit screens`. A settings page has no list, so it gets only the sidebar heading, description and the two hide options |
| Permalink | Where a document lives on your site, such as `/blog/{slug}`. Collections only |
| When linked | `Other content that links here gets:` the fields a populated link carries. Collections only |
| Files | Whether the collection holds files, and everything about them: types, largest file, image sizes, crop, focal point, storage. Collections only |
| Folders | `Let writers file posts in folders`. Collections only |
| Access | Custom rules, shown as they are, not edited here yet |
| Preview | Shown as stored, not edited here yet |
| Danger zone | Deleting the content type |

Turning `Files` on asks first: `Hold files? Each post gets a file upload, and the media library shows it.` `Largest file (MB)` and `Decode limit (pixels)` show an error past the server's own [`[uploads]`](/reference/config#uploads) limits, `Up to 25 MB, this server's limit`, and `Storage` offers the storages the server has. Three upload options, `skipSafeFetch`, `allowRestrictedFileTypes` and `modifyResponseHeaders`, are for the schema file only and show read-only when set.

`users` gets only Names, read-only, and List screen. A shared block gets Names, the places it's `Used in:`, and its delete button.

### Mistakes, before the server sees them

The builder runs the server's checks as you type. A field with a problem says so on its row, `Fix this: Max length must be at least Min length`, and a list at the top links to each one. `Review and save` waits until they're fixed. If the server still refuses something at review time, its reason lands on the row it's about in the same way.

## Review and save

`Review and save` asks the server what the change would do to the content that's already there, saves nothing, and shows the answer in two parts: `These changes touch content that's already written:` and `These don't touch content:`. For a Posts collection with 12 posts it might read:

```text
Review changes to Posts
These changes touch content that's already written:
  Excerpt is removed. 3 of 12 posts have one; it's deleted from them.
  The API name of Subtitle changes from subtitle to strapline. What's in it moves with it.
  Summary becomes Paragraph text. Every post still fits.
These don't touch content:
  Adds Rating (Number).
  Moves fields around the edit screen.
  Turns on drafts. Each post's draft starts as what's published.
                         [Back to editing]  [Delete Excerpt from 3 posts and save]
```

The button names the costliest thing the change does. When nothing is lost, it's `Save changes`. `Back to editing` keeps everything as it was in the builder.

Once saved, the builder says `Saved. Posts now has 7 fields.`, and other admin tabs open in the same browser offer to reload.

### What each line means

| You'll read | What happens to stored content |
|---|---|
| `Excerpt is removed. 3 of 12 posts have one; it's deleted from them.` | The values go, from those 3 posts |
| `Excerpt is removed. None of the 12 posts use it.` | Nothing stored is lost |
| `Subtitle is renamed to Strapline. What's in it moves with it.` | Values move to the new name |
| `Summary becomes Paragraph text. Every post still fits.` | The type changes and what's stored is kept |
| `Tags changes shape (one value to a list).` | Rare: only for a schema written outside the builder, which reads these switches as fixed once saved. Every stored value stops fitting, and the line counts them |
| `Title's rules change. 2 posts don't meet them:` | Those posts won't save until fixed; up to five of them are linked |
| `Title: label change. No stored values change.` | Nothing stored changes |
| `The Hero block is removed from Layout. 4 pages use it; they won't save until those blocks are taken out.` | Pages keep the blocks until edited |
| `Category now links to Topics.` and `5 posts lose a link that no longer fits.` | Those links are cleared |
| `Related can now link to Pages.` and `Existing links are kept.` | Nothing is lost |
| `Gallery now holds one link, to Media.` and `3 posts lose links; only the first that still fits is kept.` | Extra links are cleared |
| `Stops holding files.` and `31 media lose their file.` | Their files are deleted |
| `Deletes 120 old versions.` | Versions past the new limit go |
| `Makes every image's sizes again (31 files), in the background.` | Each image's sizes are remade |
| `Makes Price faster to filter and sort.` | An index is built |

A change to a shared block is reviewed in each content type that uses it, under `In Pages:`, `In Posts:` and so on.

Some changes are refused whatever you confirm:

- `Title can't be unique yet: some posts share a value. Change them first.`, with a link to the list sorted by that field. The review shows it in place of the save button, with only `Back to editing`, until the values differ. Files that would share a name are handled the same way.
- `Drafts can't be turned off while posts have unpublished changes. Publish or discard them first.` This one comes when you press save: the dialog shows it in place of the review, with `Review again`.
- A change that would break another content type, such as a field another one reads through a link. The review is refused with the server's reason.

### Rename a field, or replace it

A field's label and its name in the API are separate. Changing the label never renames anything.

To rename, press `Change` beside the name. The builder warns you: `Renaming keeps what's in it. Code that reads subtitle from the API must change to the new name.` The row then says `Renamed from subtitle`, and the review line says the content moves with it. If an access rule or another content type reads the field, the rename lists it, `Posts › Author name reads this field; it must change too`, since the server refuses the save until that's changed too.

Deleting a field and adding a new one is not a rename, even with the same label. There's one catch. A new field given a removed field's name, at the same level, picks up what's stored under that name, and its row says so: `Uses what's stored under subtitle by the removed field.` To start a field truly empty, save the removal first.

`Change type` in a field's Basics only offers changes that keep what's stored: Text, Paragraph text and Code into each other; Dropdown and Radio buttons into each other; Link to other content and Image or file into each other, when every content type it links to holds files. For anything else, `To make this a different kind of field, add a new field and remove this one.`

The same goes for the switches that change how a value is stored: `Holds a list of values` (Text), `Holds a list` (Number), `Allow more than one` (Dropdown) and `Date only, no time`. You choose them when you add a field. On a saved field they're read-only, with the way out: `To change this, add a new field with the setting you want and remove this one. What's stored now doesn't fit the other shape.`

### Big changes run in the background

A change that has to go through more than 2,000 rows (documents, trashed ones and old versions) runs as a [job](/content-types#large-changes-run-as-a-job) instead, so your browser isn't left waiting. Both the review and the save can. The dialog says `This is a big change, so it runs in the background. You can leave this page; it carries on.`, and on a save, where the count is known, `This is a big change (4800 posts), so it runs…`, with a line that reads `Waiting to start`, then `Running`. The server's [`schema_inline_rows`](/reference/config#jobs) setting moves the 2,000.

Come back while it's running and the builder opens read-only: `A change to Posts is running (started 10:42 AM). You can edit once it's done.` It reloads when the change finishes.

### When someone else saved first

Two Admins can open the same content type. If someone saves it while you're editing, your save is stopped before it overwrites theirs: `Someone changed Posts since you opened it: added Rating.` `Reload their version` asks first, then drops your changes and opens theirs. `Review mine against theirs` keeps your changes and reviews them against what's now stored.

## Delete a content type

Deleting lives at the foot of the Settings tab, under `Danger zone`. The built-in `users` and `folders` have no delete.

`Delete Products…` first counts what would go:

```text
Delete Products?
This deletes the content type and everything in it, for good:
  · 48 products (3 in the Trash), with 310 old versions
  · 31 files they hold
  · Products disappears from the sidebar and the API (/api/products)
There's no undo. Download the 45 live products as JSON first if you may need them.
Type "Products" to confirm: [          ]
                              [Cancel]  [Delete Products and everything in it]
```

The download pages through every live document you can read and saves them in one file. As the dialog's small print says, it's `A convenience, not a backup: it holds what you can read now, without files, old versions or the Trash.`

If another content type depends on this one, there's no delete button. The dialog names what's in the way instead, as in `Posts › Product links here. Change it first.` Change those first.

A big delete runs in the background, like a big change. When it's done, you're back on the Content types screen with `Deleted Products.`

A shared block deletes from its Settings with `Delete this block`. While anything uses it, the button gives way to `Used in Pages › Layout. Remove it there first.`

## Start from a template

`Start from a template`, on the Content types screen, offers three ready-made sets. Each one lists what it adds before you choose, and [Templates](/admin/templates) lists every field.

| Template | Adds |
|---|---|
| Blog | Media, categories, pages, posts and site settings. The [setup wizard](/admin/setup-wizard#what-the-blog-starter-makes) has the details |
| Business | Media; hero and call-to-action blocks; services, team and testimonials, grouped under Company; pages built from blocks, with an SEO tab; site settings with contact details, opening hours and social links; and a navigation global with header and footer menus |
| Docs | Media; sections; docs with rich text, a callout block, a section, a parent and an order; site settings; and `docs_nav`, a docs menu |

A template is for a fresh site, or one without those content types. If any of its slugs already exist, it isn't added at all, and the dialog says which: `Business can't be added: this site already has media, pages and site. Templates are for a fresh site, or one without those content types.` That check comes before anything is made. If the server refuses one part-way through, the ones before it stay made, and `Try again` finishes the rest.

The templates are ordinary content types once they're in. Change them in the builder like anything you made yourself.

## What it doesn't do yet

Some things are still out of the builder's reach. Whatever it doesn't edit is kept as stored when you save:

- Access rules and preview addresses are shown, not edited. They come in later admin releases.
- A collection's slug can't be renamed ([#538](https://github.com/tachyon-cms/tachyoncms/issues/538)), and nor can a block type's ([#539](https://github.com/tachyon-cms/tachyoncms/issues/539)).
- Filters with OR groups are kept and shown but not edited ([#276](https://github.com/tachyon-cms/tachyoncms/issues/276)), and so are populate selections deeper than the top level ([#544](https://github.com/tachyon-cms/tachyoncms/issues/544)).
- Values aren't converted during a change, from text to number for example ([#219](https://github.com/tachyon-cms/tachyoncms/issues/219)).
- An inline block type can't be turned into a shared block, or back ([#541](https://github.com/tachyon-cms/tachyoncms/issues/541)).
- There's no "Edit as JSON" view ([#540](https://github.com/tachyon-cms/tachyoncms/issues/540)), and nothing warns that someone else has the same content type open until one of you saves ([#542](https://github.com/tachyon-cms/tachyoncms/issues/542)).
- A saved change can't be undone, and there's no history of changes ([#543](https://github.com/tachyon-cms/tachyoncms/issues/543)). [`tachyon schema export`](/cli/tachyon-schema-export), kept in git, is the record for now.

The [roadmap](https://tachyoncms.com/roadmap) says what's planned.
