---
title: Writing and publishing
description: Find documents in the admin's lists, edit them, write rich text, save drafts, publish, schedule, act on many at once and use the trash. New in v0.5.0.
---

Click a collection in the sidebar and you get its list. Click a title and you're in the edit screen, with the publish box on the right. That's most of the admin, and this page walks through both, from a quick search to publishing forty posts in one go.

New in v0.5.0. All of this also works over the API: see [Querying](/querying), [Drafts and publishing](/drafts) and [Scheduled publishing](/scheduling).

## Find what you're after

A list shows ten documents a page, most recently updated first, unless the collection's `admin.pagination` sets another page size.

The columns come from the collection's `admin.defaultColumns`. Without it, you get the title, the next two top-level fields that hold one plain value, `Status` when the collection has drafts, and `Updated`. Each cell shows its value the short way: a yes/no as `Yes` or `No`, a date in your browser's time zone, a link by the linked document's title, rich text as its first 80 characters, an array or blocks field as `3 rows`. A document's title is its `admin.useAsTitle` field, else a text field called `title` or `name`, else its slug, else `Untitled` and the start of its ID. [Labels and list settings](/content-types#labels-and-list-settings) has every option.

Hover over a row, or Tab into it, and `Edit` and `Trash` appear under the title. On a narrow screen they're always there.

- Search: the box searches `admin.listSearchableFields`, or the title when there's none and the title is text. Without either, there's no box. A search matches any part of a value, ignoring case.
- Status: in a collection with drafts, tabs above the list read `All`, `Published`, `Drafts` and `Scheduled`, each with a count of the whole collection. You see them if you may read drafts. They use the [`_status` filter](/querying#filter-by-state). `Scheduled` counts posts that aren't live yet and have a publish time; a live post with an update scheduled stays under `Published`. From v0.8.0 the `Scheduled` tab adds a `Publishes` column, and `Unpublishes` when any row has one, each in your browser's time zone; hover for how far off it is, such as `in 3h`. It lists the soonest first, and the column heading sorts both ways. `Trash` comes last, for the [Trash](/admin/trash).
- Filter: `Filter` opens a builder. Each row picks a field, a condition and a value: `is`, `is not`, `contains`, `is one of`, `is before`, `is after`, `is set`, `is not set` and so on, depending on the field. `Apply filters` adds them, and every one has to match. A list takes up to 20. Each shows as a chip you can remove.
- Sort: click a column heading to sort by it, again to reverse. Top-level fields that hold one value can be sorted, and so can the dates.
- Pages: pick how many per page under the list. The choices are 10, 20, 50 and 100, unless `admin.pagination` sets others.

Everything you pick lands in the address bar. So a filtered, sorted list can be bookmarked or sent to someone, and the browser's Back button goes back through what you did.

A collection with [folders](/uploads#folders) shows its folders above its documents, with a trail such as `All posts › Recipes › Cakes` to climb back out. `New folder` makes one where you are. A search or filter looks across every folder and says so: `Searching all folders.`

## Edit a document

`Add new` on a list, or on the dashboard, opens an empty form headed `Add new post`. A title opens `Edit post`. The words come from the collection's `labels`.

Fields appear in the order the schema gives them, with their label, `(required)` where it applies, and the field's `admin.description` underneath. Fields with `"position": "sidebar"` sit in the right-hand column under the publish box. Groups, rows, collapsibles and tabs lay the form out as the schema says, and a field with an `admin.condition` shows only while its condition holds. [Fields](/fields#admin-hints) lists the hints.

Some fields work a little differently from a plain box:

- Relationships search as you type, by the linked collection's title field. Pick with the arrow keys and Enter, or the mouse. `Add new Category` opens a new tab to create one, then you pick it here. A field that links to `users` is read-only unless you [manage users](/roles#abilities), and a field that defaults to the person saving shows `You (set on save)`.
- Arrays and blocks add rows with `Add row` or `Add block`. Each row has move up, move down, duplicate and remove buttons, named for screen readers as, say, "Remove Row 2", and a handle to drag it. Past three rows, `Collapse all` and `Expand all` appear. Removing a row doesn't ask first, but in a collection without autosave a row removed by mistake comes back if you leave without saving.
- Slugs made from another field say `Made from Title when you first save`, and the server fills them in.
- Uploads open the [media library](/admin/media-library#pick-a-file-for-a-field) to choose a file, or upload one.

When a collection has a `url`, the line under the title shows where the document will live: `Permalink: /blog/hello-world`. Its `Edit` button takes you to the slug field. Below the publish box sit the document's `ID`, with a `Copy` button, and an `API URL` link to its JSON, unless `admin.hideAPIURL` is set.

Ctrl+S, or Cmd+S, saves. Leave with unsaved changes and the admin asks first: `Leave without saving? Your changes will be lost.`

From v0.8.0, if someone else has the document open, you're told before you type: `Ana is editing this post.` [Locking](/admin/locking) covers what you can do then. And where the collection keeps versions, the publish box has a `Revisions: 12  Browse` line that opens the document's [History](/admin/history).

### When a save is refused

Before saving, the admin checks what it can: required fields, lengths, numbers, row counts, email and URL shapes. The server checks everything again, and its answer wins. Either way, a box at the top says `There are 2 things to fix:` and lists each problem. Each line takes you to its field, opening the tab, the collapsible or the row it's in. A problem clears as soon as you change that field.

A link to a document in the trash, or one that isn't published yet, is refused on publish with the field's name and `links to a document it can't take: one in the Trash, not published, or outside what the field allows`. Publish the linked document first.

## Save, publish and unpublish

In a collection without [drafts](/drafts), the publish box has one button. It reads `Create` on a new document and `Save` after that, with `Last saved 5m ago` and `Move to Trash` in the box too.

In a collection with drafts, the buttons follow the document's state:

| State | `Status:` reads | Buttons |
|---|---|---|
| New, or never published | `Draft` | `Save draft`, `Publish` |
| Published, draft the same | `Published` | `Save draft`, `Unpublish`, `Update` |
| Published, draft changed since | `Published, with unpublished changes` | `Save draft`, `Unpublish`, `Publish changes` |
| Scheduled | `Scheduled`, or the live state if a copy is already live; `Scheduled for …` beneath | `Save draft`, `Unpublish` if a copy is live, `Publish now` |

`Save draft` saves without touching what's live. The publish buttons save your changes first, then publish the draft. `Unpublish` asks before it takes anything down: `Unpublish “Hello, world”? It will no longer be on the site.`

If you may write but not publish, which is an Author's lot by default, you get `Save draft` only. Someone who can publish puts it live.

### Schedule it

Under the status, `Publish: Immediately` has an `Edit` button. It opens `Publish on` and `Unpublish on`, each a date and a time in your browser's time zone, with the zone shown. Set a publish time in the future and the publish button becomes `Schedule`.

A scheduled document reads `Scheduled for Dec 6, 2026, 9:00 AM GMT+13`, with `Edit` and `Cancel`. The server publishes the draft as it was when you scheduled it, so if you keep editing, the box says `Changes since scheduling will wait for the next publish.` Publishing by hand cancels the scheduled publish; unpublishing by hand cancels the publish and the unpublish. [Scheduled publishing](/scheduling#publishing-or-unpublishing-by-hand) has the detail.

### Autosave

A collection with `"drafts": {"autosave": {"interval": 2000}}` saves your draft once you've stopped typing for that long, here two seconds. The status line says `Saving…`, then `Saved 10:42 AM (autosaved)`. An autosave doesn't record a [version](/versions#autosave); `Save draft` does.

Opening a document never saves it, even when the editor tidies the stored rich text on the way in. Only a change you make counts.

If an autosave fails, the line says `Autosave failed:` and the reason, with `Try again`. It doesn't keep retrying behind your back; your next change or `Try again` does.

### When someone else saved first

Every save carries the `updatedAt` the admin last read, in the [`Tachyon-If-Updated-At`](/drafts#save-only-what-you-read) header. If the document has changed since, nothing is written, and the admin checks what changed.

When nobody's words changed, only the time stamp, as when a scheduled publish ran or you published from another tab, the admin saves again quietly. Otherwise a dialog, `Changed since you opened it`, says `This post changed since you opened it, possibly in another tab or by a scheduled publish.` and lists the fields that changed there. You choose:

- `Save my changes` sends only the fields you changed. Theirs stay, and the dialog says which: `Their changes to Excerpt stay.` If you both changed the same field, it says yours replace theirs.
- `Reload the saved version` asks `Discard your changes?`, then loads what's saved.
- `Keep editing` closes the dialog. Autosave waits until you save by hand: `Autosave is paused until you save.`

## Move to the trash

`Move to Trash` in the publish box, or `Trash` under a title in the list, moves the document to the [trash](/trash) without asking. The list says `Moved “Hello, world” to the Trash.` with an `Undo` button, which brings it straight back. Globals have no trash.

To bring something back later, or delete it for good, open the list's [Trash](/admin/trash) tab, new in v0.8.0.

## Act on many at once

Where you may do something to more than one document, each row has a checkbox. The one in the heading picks the whole page. Once it has, `Select all 42 items` picks everything the list matches: every page, with the current search, filters, tab and folder. That works up to 1,000 documents; past that, the admin asks you to `Narrow the list to 1000 items or fewer`. Where what you may do depends on the document, as it does for an [Author](/admin/roles-in-the-admin#author), only the rows you could act on have a checkbox, and `Select all 42 items` isn't offered.

Then pick an action:

| Action | Shown when | Does |
|---|---|---|
| `Move to Trash` | you may delete | Moves each to the trash, four at a time |
| `Publish` | the collection has drafts and you may publish | Publishes them in batches of up to 100 |
| `Unpublish` | the same | Unpublishes each, four at a time |
| `Move to folder` | the collection has folders and you may change them | Files each in the folder you pick |

A batch publish goes through [`/api/publish-batch`](/drafts#drafts-that-link-each-other), so drafts that link each other go live together. When a batch is refused because of what's in it, the admin publishes those documents one by one, so the rest still go live.

From v0.8.0, a document someone else is editing is left alone, and a batch publish stops at it and offers `Publish the others`; see [What else respects a lock](/admin/locking#what-else-respects-a-lock).

At the end, a summary says what happened and why anything didn't: `Moved 11 posts to the Trash. 1 couldn't be moved: Spring sale (you don't have permission to do this).` After a move to the trash, `Undo` brings back the ones that moved.

There's no bulk edit. Setting one field across many documents waits for a server route that can do it all at once or not at all.

## Write rich text

A rich text field is an editor with a toolbar above it. The toolbar shows only what the field's [`features`](/rich-text#add-a-rich-text-field) allow, in this order:

1. `Bold`, `Italic`, `Underline`, `Strikethrough`, `Code`, `Subscript`, `Superscript`.
2. `Text style`, a menu of `Paragraph` and `Heading 1` to `Heading 4` (and 5 or 6 when the text already has one), then `Bullet list`, `Numbered list`, `Task list`, `Quote`, `Code block` and `Horizontal line`.
3. `Link`, `Table` and `Insert`, which adds a linked document, a file from an upload collection, or one of the field's blocks.

The usual shortcuts work, each named on its button: Ctrl+B for bold, Ctrl+Shift+8 for a bullet list, Ctrl+Alt+2 for a heading, and so on, with Cmd on a Mac. A feature the field doesn't allow has no shortcut either.

`Link` opens a dialog with two tabs. `Web address` takes an address starting with `http://`, `https://`, `mailto:`, `tel:`, `/` or `#`. `Link to a document` searches the collections the field's `relationTo` names. Either can tick `Open in a new tab`. In the editor a link doesn't navigate when you click it; the bar that appears under it has `Open` for a web address.

Linked documents, files and blocks sit in the text as cards. A file card has the node's own fields under it, such as a caption, and a block card has the block's fields, laid out like any other form.

Paste from Word, Google Docs or a web page and the formatting the field knows survives. Colours, fonts, images by address and anything else it doesn't know are dropped. Paste or drop an image file and it uploads to the field's first upload collection, then lands in the text.

Two notices can appear above the editor:

- `This text uses formatting this field no longer allows: Tables. Remove it before saving, or ask an Admin to turn it back on.` The field was [narrowed](/rich-text#narrowing-a-field-later) after the text was written. Everything still shows; the server refuses the save until the formatting goes.
- `This text can't be edited here without losing part of it. Edit it through the API or ask an Admin.` The admin shows the text read-only and never sends it, rather than lose any of it.

Text written through the API, as Markdown or with `tachyon content push`, is stored exactly as it was until you change it in the admin. Then, on that first save, some of its JSON is written more tidily, without changing how it reads: see [Edited in the admin](/rich-text#edited-in-the-admin).
