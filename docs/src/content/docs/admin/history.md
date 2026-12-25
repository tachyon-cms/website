---
title: History
description: See every saved version of a post in the admin, compare any two field by field and word by word, and restore an old one without publishing it. New in v0.8.0.
---

Somebody rewrote the intro on Tuesday, and now the post reads worse. History shows you what it said before, who changed it, and puts the old words back in the draft with two clicks.

New in v0.8.0. It reads the same [version history](/versions) the API serves, so anything you see here you can also fetch with curl.

## Open it

History needs a collection or global with [`versions`](/drafts#turn-drafts-on) turned on. Once a document has a version, its publish box gets a line under the buttons:

```text
Revisions: 12  Browse
```

`Browse` opens History. Until the count arrives the line reads `Revisions  Browse`. A document with no versions yet, or one you're still creating, has no line.

History lives at its own address, `/admin/collections/posts/{id}/history/` for a post and `/admin/globals/site/history/` for a global, so you can bookmark it or send it to someone. If you have unsaved changes, the edit screen asks before you leave, as it does for any link.

The page is headed `History of “Spring sale”`, with `Back to “Spring sale”` above it. A global reads `Back to Site settings`, or whatever the global is called.

## Read the versions

On the left, under `Versions`, is every version, newest first, 20 to a page. `Older` and `Newer` move through the pages, and the total sits underneath: `12 revisions`.

Each row says what kind of save it was, who made it and when:

```text
Draft · Ana · 2h ago
```

Hover over the time, or let a screen reader read it, and you get the full date and time in your browser's time zone.

Who made a version reads one of these:

| Shows | When |
|---|---|
| `You` | You saved it. |
| The person's name | Anyone else with a name. |
| `Ana (deleted)` | Their account has been deleted since. The name stays. |
| `A deleted user` | Their account has been deleted, and it had no name. |
| `Someone` | There's no name to show: the account has none, a rule on `users.name` keeps it from you, or the version was saved by no one in particular. |

History never shows an email address.

Two rows can sit above the list:

- `Current draft`, in a collection with drafts, when you may read drafts. It's the draft as it is now, saved or autosaved.
- `Published (live)`, when there's a published copy you can read. It's what your site serves.

On a screen narrower than 960 pixels, the list becomes a dropdown above the comparison.

## Compare two versions

Pick a row and History compares it with the version just before it. That answers the usual question, what changed in this save, in one click:

- A version compares with the next one down. The last row on a page compares with the first row of the next page.
- `Current draft` compares with the newest version.
- `Published (live)` compares with the current draft.
- The oldest version of all has nothing before it, so it shows on its own, read-only. It says `The first revision.`, or `The oldest revision kept. Older ones were removed after 100.` when older ones were dropped to stay within [`maxVersions`](/versions#what-gets-recorded).

To compare any two, use the pair of dropdowns under `Comparing`: `Compare` one side `with` the other. Each lists the two fixed rows and every version loaded so far. Change either and the comparison updates. The list on the left follows the `with` side.

### Read the changes

Each change is a row: the field on the left, then before → after.

```text
Title          Spring sale → Spring sale 2027
Price          40 → 35
SEO › Title    Shop the sale → Shop the 2027 sale
Gallery › 2    removed (photo-3.jpg)
```

The table's caption names the two sides, as in `Changes from Published (live) to Current draft`, and the count of changes is read out to screen readers. Two identical sides say `No differences`.

How a value reads depends on the field:

- Text, numbers, choices and dates read as text, with dates in your browser's time zone. A yes/no reads `Yes` or `No`.
- A link or a file reads as the linked document's title, or its ID if the admin can't find one.
- JSON and points read as compact JSON in a code block. Past 2,000 characters they're cut short, with `Show all`.
- A field that went from nothing to something shows `— → value`, and the other way `value → —`.
- A row added to or removed from an array or blocks field reads `added` or `removed`, with the row's title. Rows that only moved read `Rows reordered`, with the old and new order.
- A field that has since been removed from the schema shows its raw path, such as `subtitle`, in code type.

### Rich text, word by word

Rich text is compared as words, not as a block of JSON. Removed words are struck through in red and added words underlined in green, so a one-word fix in a long article is easy to spot:

```text
…save [-40%-] {+35%+} on everything in the shop…
```

Screen readers hear `removed:` and `added:` before each change.

If only the formatting changed, say a word turned bold, the row says `Same words, different formatting.` When either side runs past 5,000 words, History shows both texts side by side instead, with `Too long to compare word by word.`

## Restore a version

`Restore this version`, at the top right, writes the version on the `with` side back. It's there when that side is a version, not the current draft, and when you may change the document. On a narrow screen the button appears again under the comparison.

A confirm comes first, `Restore this version?`, and what it says depends on the collection:

| Collection | The confirm says | Button |
|---|---|---|
| With drafts | `This copies the version from Dec 23, 2026, 4:10 PM MST into the draft. Nothing changes on the site until you publish.` | `Restore to draft` |
| Without drafts | `This replaces the document with the version from Dec 23, 2026, 4:10 PM MST. The change is live at once.` | `Restore` |

A global without drafts names itself: `This replaces Site settings with the version from …`. If the schema has fields you can't change, the confirm adds `Fields you can't edit keep their current values.`

### Why a restore doesn't publish

Restoring is a save, not a publish. With drafts, the old version lands in the draft and your site keeps serving what's live until someone presses `Publish`. That way you can check the restored draft, fix what's changed since, and publish when it's right. Someone who may edit but not publish, an Author by default, can restore their own posts without putting anything live.

After a restore, the admin takes you to the edit screen with a banner: `Restored the version from Dec 23, 2026, 4:10 PM MST. It's in the draft; publish when you're ready.` Without drafts it reads `Restored the version from Dec 23, 2026, 4:10 PM MST. It's live.`

The restore is recorded as a new version, so a restore you regret can be undone the same way.

### When a restore is refused

The server checks a restored version as it checks any save:

- **It doesn't validate against today's schema.** A required field added since, say. The admin lists each problem against its field, the way the [Trash](/admin/trash#when-a-restore-is-refused) does.
- **Someone is editing the document.** A restore never overwrites an open edit screen. History says `Ana is editing this. Restore when they're done, or take over first.` That includes you, if you have the document open in another tab. See [Locking](/admin/locking).
- **A file was renamed while it ran.** In an upload collection, the confirm shows the server's sentence, and its button becomes `Try again`.

## Who sees History

History follows the same rights as the [versions routes](/versions#who-sees-history):

- You need `readVersions` on the document. Built in, that's Admins and Editors on everything, and Authors on their own documents. Viewers don't see History.
- Versions saved as drafts also need `readDrafts`. Without it you see only the published ones.
- Restoring needs the right to change the document.

Without `readVersions`, the publish box has no `Revisions` line, and opening History's address says `You can't see this document's history.` with a link back.
