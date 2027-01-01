---
title: Trash
description: Find what was deleted in the admin's Trash tab, restore it, see why a restore was refused, delete it for good, or empty the Trash. New in v0.8.0.
---

Deleted the wrong post last week? It's still there. Every collection's list has a Trash tab, and from it you can bring a document back, find out why it won't come back, or get rid of it for good.

New in v0.8.0. Before it, the admin offered only the `Undo` right after a delete. The Trash tab uses the [trash routes](/trash), which work as before.

## Open the Trash

`Trash (3)` is the last of the status links above a list, with the number of documents in it. In a collection with drafts it sits after `Scheduled`. A collection without drafts has no status links otherwise, so there the links read `All (12) | Trash (3)`, and only while something is in the Trash.

You see the tab when you may delete in the collection, and, in a collection with drafts, read drafts too. That's the server's own rule for the trash routes. `users` has no Trash, and neither do globals.

The Trash is the list page with `?status=trash` in the address, so it works like a list:

- The columns are the collection's own, minus `Status`, plus `Deleted`: how long ago, with the full date and time when you hover.
- It's newest deleted first. Click a column heading to sort by it, `Deleted` included.
- Search, filters and paging work as they do on the list. Folders don't apply: the Trash shows everything, wherever it was filed.

An empty Trash says `The Trash is empty.`

## Look at a trashed document

Click a title and the document opens read-only, at `/admin/collections/posts/trash/{id}/`. Its title heads the page, with `Deleted 3d ago.` beneath and a note, `This is in the Trash. Restore it to edit.` The side box has `Restore` and `Delete permanently`.

A document that has left the Trash since says `That document isn't in the Trash.`, with a link back.

## Restore a document

Hover over a row, or Tab into it, and `Restore` and `Delete permanently` appear under the title. `Restore` brings the document back as it went in: published if it was published, with its draft beside it. The list says `“Spring sale” is back.` with `Edit it`, and the row leaves the Trash. Restoring from the read-only view takes you straight to the edit screen with the same banner.

Restoring doesn't ask first, since nothing is lost: you can move it to the Trash again.

### When a restore is refused

A document can sit in the Trash for months while the schema and the content around it change. So the server checks it again on the way out, against today's rules: it has to validate, its unique values have to be free, and every link has to reach a document that's there and that you can read. See [Restore a document](/trash#restore-a-document).

When a check fails, a dialog lists each problem: the field's label and the server's reason. In a collection with drafts, each line has a `Draft` or `Published` tag saying which copy is in the way.

If a link is the problem, because a document it points at was deleted, the dialog adds:

```text
A document it links to has been deleted. Restore that first, or remove the link after restoring.
```

Nothing is fixed automatically. Restore the linked document first, then try again. From the list, the dialog also has `Open read only`, to look at the document before you decide, and `Close`.

## Delete for good

`Delete permanently` asks first: `Permanently delete 1 document? This can't be undone.` It deletes the document and its whole history. There's no way back.

## Act on many at once

The checkboxes work as they do on the list, `Select all 42 items` included. In the Trash, the bulk actions are `Restore` and `Delete permanently`:

- `Restore` brings each back in turn, `Bringing back 2 of 4…`, then says `4 posts are back from the Trash.` One the server refuses is listed by title with its first reason, and `See why` opens the dialog above for it.
- `Delete permanently` asks `Permanently delete 4 documents? This can't be undone.`, then deletes them, counting as it goes: `Deleting 2 of 4…`. At the end it says `Deleted 4 posts.`, or names the ones it couldn't delete and why.

## Empty the Trash

`Empty Trash`, above the table, deletes everything in the Trash for good. It's there when the Trash isn't empty and you may delete. The confirm names the count: `Permanently delete all 12 documents in the Trash? This can't be undone.`

When it's done, the list says `Deleted 12.` If something changed while it ran, say someone restored a post, fewer go than the confirm said, and the list adds the difference: `1 changed while emptying and was left.`

### What an Author can empty

Everything in the Trash goes by the `delete` right. An Author may delete only what they created, so an Author's Trash shows only their own documents, and `Empty Trash` deletes only those. Ed's trashed posts stay where they were when Ann empties hers. An Admin's or Editor's Trash holds everyone's.

| Role | Sees in the Trash | `Empty Trash` deletes |
|---|---|---|
| Admin, Editor | Everything | Everything |
| Author | What they created | What they created |
| Viewer | No Trash tab | Nothing |

Custom roles and access rules change this as they change `delete`; see [Who sees what](/trash#who-sees-what).
