---
title: Locking
description: The warning when someone else is editing a post, View only, Take over, what happens to your unsaved changes, and turning the lock off. New in v0.8.0.
---

Two people open the same post on a Monday morning. Without a warning, the second one to save quietly wins, and the first finds out at lunch. With locking, the second person is told as the post opens: `Ana is editing this post.`

New in v0.8.0. Locking is on for every collection and global unless you turn it off, and only the admin uses it. Scripts and the API carry on as before unless they ask to be checked; see [For scripts](#for-scripts).

## What the warning means

When you open a document you may change, the admin takes a lock on it before it loads the form. A lock is one person in one browser tab. While you hold it, anyone else who opens the document sees this, with the form read-only behind it:

```text
Ana is editing this post.
Last active 2m ago.

[Go back]  [View only]  [Take over]
```

A global says `Ana is editing Site settings.` instead. If no name can be shown, it reads `Someone`.

You have three choices:

- **`Go back`** returns to the list, or to the dashboard from a global.
- **`View only`** closes the dialog. You can read everything, but nothing is editable, and a banner says `Ana is editing. You're viewing only.` It has a `Take over` button for when you need it. The publish box says `Ana is editing this.`
- **`Take over`** moves the lock to you. The admin reloads the document first, so you start from Ana's last save, not from what you saw when you opened it. Then the form is yours.

Nobody is locked out. The warning is there so you talk to each other first, and `Take over` is there for when you can't, say when someone went home with a tab open.

### Your own other tab

A lock belongs to one tab, not to you. Open the same post in a second tab and that tab says `You're editing this in another tab.`, with `Edit here` and `View only`. `Edit here` moves the lock without asking anything else. The first tab then says `You took over in another tab.`

## When someone takes over from you

You find out the next time your tab checks in with the server: when you next save or autosave, or when the lock next renews, which happens every third of its length while you're working. The form turns read-only, autosave stops, and a banner says:

```text
Ana took over editing. Your changes since 10:42 AM weren't saved.
[Copy my changes]  [Take back]
```

### What happens to your unsaved changes

Nothing you typed is thrown away while you're on the screen. Everything since your last save stays in the form, read-only, until you leave or take the post back.

- **`Copy my changes`** copies each field you changed to the clipboard as plain text, one `Label: value` line each, so you can paste them somewhere safe or send them to Ana. If the browser won't let the admin copy, it says `Couldn't copy. Select and copy the text below.` and shows the text selected in a box.
- **`Take back`** asks first: `Taking back replaces your unsaved changes with Ana's last save.` Then the lock is yours again and the form reloads from Ana's last save, so copy your changes before you confirm if you want them.

If the lock lapsed while you were away and someone else opened the post, your next keystroke finds them, and the banner reads `Ana is editing now. Your changes since 10:42 AM weren't saved.` with the same two buttons.

## How long a lock lasts

A lock lasts 5 minutes unless the content type says otherwise, and the admin renews it every third of that while you're working: typing, clicking or pressing keys in the form, in a tab you can see.

- **Stop working** for the whole length, say over lunch, and the lock lapses. Your edits stay in the form, and your next keystroke takes the lock again if nobody else has it.
- **Switch to another tab** and renewing stops. Come back and the admin takes the lock again.
- **Leave the screen**, by a link inside the admin, closing the tab or signing out, and the admin gives the lock up straight away. If that message never arrives, because the laptop went to sleep, say, the lock lapses on its own.

If the admin can't reach the server to take the lock at all, the form opens editable with the note `Couldn't check whether someone else is editing this.`, and it tries again the next time you type. Every save is still checked by the server.

## What else respects a lock

Saves from the edit screen aren't the only writes that check:

- **History.** Restoring a version while someone is editing is refused: `Ana is editing this. Restore when they're done, or take over first.` See [History](/admin/history#when-a-restore-is-refused).
- **Bulk actions.** A row someone else is editing shows a lock icon before its title, with `Ana is editing` on hover, on focus and to screen readers; your own locks show nothing. You can still tick it. A bulk move to the Trash, unpublish or move to a folder leaves it alone, and the summary says `Ana is editing it`, like any other refusal. A bulk publish stops when it meets one, so nothing goes live that you didn't expect, and offers `Publish the others` for the rest; the summary counts what's waiting, as in `2 not published yet.` The [media library](/admin/media-library) grid shows the same icon on a file.
- **Scheduled publishes don't.** A publish you scheduled goes ahead at its time, whoever is editing. So does a restore from the [Trash](/admin/trash), since a trashed document has no lock.

## Who sees a lock

Only people who may change the document. Someone who can only read it, a Viewer or an Author looking at another's post, never learns who is editing it, and their screen takes no lock.

The built-in `users` collection never locks, and neither does Your account. Nor does `Add new`, since there's no document yet.

## Change the length, or turn it off

An Admin sets this per content type, in the [builder](/admin/content-types#settings), under Settings, then Editing:

- `Warn when someone else is editing` turns locking on or off.
- `Lock lasts 5 minutes` sets the length, from 1 to 1440 minutes.

`Review and save` says what the change does, as in `Turns off the warning when someone else is editing posts.` or `A lock on posts now lasts 10 minutes.`

In a schema file, it's the `lockDocuments` option:

| Value | Means |
|---|---|
| Left out, or `true` | On, 300 seconds. |
| `false` | Off. |
| `{"duration": 600}` | On, for that many seconds, from 60 to 86400. |

```json
{
  "slug": "posts",
  "lockDocuments": {"duration": 600},
  "fields": [{"name": "title", "type": "text"}]
}
```

Turning it off takes effect at once: locks already taken stop counting. `users`, `folders` and shared blocks never lock; any value there but `true` is refused with `lockDocuments: users, folders and shared blocks don't lock documents`. A length outside the range gets `lockDocuments.duration: must be from 60 to 86400 seconds`. [Content types](/reference/http-api/collections#content-types) has the full option.

## For scripts

Locks are advice for people. A script that `PATCH`es a document goes through whoever is editing it, as it always has. To be checked, send `Tachyon-If-Not-Locked: true` with the write: while someone else holds a live lock, the server refuses it with a `423` and says who. The admin sends that header on every save. [Document locks](/reference/http-api/documents#locks) has the routes, headers and answers.
