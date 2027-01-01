---
title: The admin
description: "TachyonCMS's editing screens at /admin/, served by the same binary as the API, for writing, publishing and managing media without curl. New in v0.5.0."
---

Open `/admin/` on your server and you get a place to write. A menu of your collections down the left, a table of documents for each, and an edit screen with a publish box on the right. If you've used WordPress, you already know where everything is.

New in v0.5.0. Everything it does also works over the [HTTP API](/reference/http-api) and with the [`tachyon` command](/cli), as it did before.

Rather watch first? [TachyonCMS gets an admin](https://www.youtube.com/watch?v=CTrZJ0NiUQ4) goes from a fresh install to a written, published and scheduled post without touching curl, with captions.

## Open it

The admin is built into the `tachyon` binary and served by the same server as the API, so there's nothing else to install or run. On your own machine that's `http://localhost:3000/admin/`. `/` and `/admin` both send you there.

On a fresh install the server's log points at it, with a link that carries the one-time setup token:

```text
setup needed: open http://localhost:3000/admin/setup#token=k3JwQ9vT1xZcL0mRb7NfYh2UaD8sEoGiW5pXtV6yHnA to create the first Admin
```

Until that first Admin exists, every admin address opens the [setup wizard](/admin/setup-wizard), which takes the token from the link. After that, the admin asks you to sign in, and takes you to the dashboard or back to the page you were trying to open.

Release binaries and the Docker image carry the admin. `tachyon --version` says so on its second line, `admin: built`.

A binary you build from source carries it only if you built the admin first. Without it, `/admin/` answers with a line of text instead: `The admin isn't in this build. Run npm --prefix admin ci && npm --prefix admin run build, then build tachyon again.`

## Sign in

Sign in with your email and password. A wrong password and a locked account both read `Email or password is wrong.`, on purpose, as they do [over the API](/sign-in#wrong-passwords-and-lockout). There's no password reset by email; the sign-in screen says `Forgot your password? Ask an Admin to reset it for you.`, and an Admin does that by [setting a new password](/admin/users#set-a-new-password) on the Users screen.

The session cookie only survives on `https` or on `localhost`, so open the admin at one of those. Anywhere else, the admin says so before you type anything. [Signing in to the admin](/sign-in#signing-in-to-the-admin) has each message and what to change.

When your session ends while you're working, say after a week away from a tab, the admin doesn't throw your work away. A dialog titled `Your session has expired` asks for your password again, and whatever you were saving goes through once you're back in. `Sign in as someone else` takes you to the sign-in screen instead. If another tab has signed in as a different person meanwhile, the admin never saves your changes under their name: it says `You're now signed in as {name}; your unsaved changes weren't saved.` and reloads.

To sign out, open the menu with your name and role at the top right, `Ann Lee (Editor)` for example, and choose `Sign out`. The same menu has [`Your account`](/admin/account), for your profile, password, sessions and API keys.

## Find your way around

The sidebar lists what you can read, in this order:

1. Collections with no `admin.group`, in the order the server lists them.
2. Upload collections with no group, under `Media`.
3. Each `admin.group`, A to Z, with its collections and globals A to Z.
4. Globals with no group, under `Settings`, followed by `Roles` if you manage users.
5. `Users` if you manage users, then `Content types` if you can change them.

Collections and globals with `admin.hidden` are left out, though their pages still open from a link. So is the built-in `folders` collection, and anything [your role](/admin/roles-in-the-admin) can't read. The built-in `users` collection appears only as `Users`, and only for those who [manage users](/admin/users#who-sees-it). A collection is named by its `labels.plural` and a global by its `labels.singular`; with no labels, the slug is turned into words, so `blog-posts` reads `Blog posts`. [Content types](/content-types#labels-and-list-settings) covers every setting the admin reads. On a narrow screen, the sidebar folds away behind a `Menu` button.

The dashboard has two panels. `At a glance` counts each collection in the sidebar, with `Add new`, or `Upload` for media, where you may create. `Recently edited` lists the ten documents changed most recently across them. Both look at the first eight collections in the sidebar, so a big install doesn't fire off dozens of requests every time you open it.

## What you can do in it

- [Setup wizard](/admin/setup-wizard): create the first Admin, and start with a ready-made blog if you like.
- [Writing and publishing](/admin/writing-and-publishing): lists, the edit screen, rich text, drafts, autosave, scheduling, bulk actions and the trash.
- [Media library](/admin/media-library): uploads, folders, crop and focal point.
- [Users](/admin/users): add people with a temporary password, change their email, role and password, and delete accounts, new in v0.7.0.
- [Roles in the admin](/admin/roles-in-the-admin): what an Admin, Editor, Author and Viewer each see, and the Roles screen for custom roles, new in v0.7.0.
- [Your account](/admin/account): your profile, email, password, sessions and API keys, new in v0.7.0.
- [Content types](/admin/content-types): make and change collections, globals and shared blocks, new in v0.6.0. [Field settings](/admin/field-settings) lists every field type's settings.

## What it doesn't do yet

Some jobs still happen elsewhere:

- **Access rules.** The builder shows a content type's rules but doesn't edit them. Write them in the schema with the API or [`tachyon schema apply`](/schema-files); see [Access rules](/access-rules).
- **Parts of a content type.** The builder doesn't edit preview addresses yet either; [what it doesn't do yet](/admin/content-types#what-it-doesnt-do-yet) has the rest.
- **Two-factor sign-in and passkeys.** Sign-in is by email and password only.
- **Email invites and password reset by email.** The server can't send email yet, so you hand a new user their [temporary password](/admin/users#add-someone) yourself ([#102](https://github.com/tachyon-cms/tachyoncms/issues/102)).
- **A trash for users.** [Deleting someone](/admin/users#delete-someone) can't be undone.
- **Versions, the trash and schedules across documents.** The admin saves versions and sets schedules, but you read history with the [versions routes](/versions) and restore from the trash with the [trash routes](/trash), apart from the `Undo` the admin offers right after a delete.
- **Live preview.** Your site's preview still works through the [preview routes](/live-preview); the admin has no preview pane.

Within what it does, there are some known gaps, each tracked in [milestone 5](https://github.com/tachyon-cms/tachyoncms/milestone/5) or its own issue:

- Publishing a post that links an unpublished draft fails until you publish the draft first ([#491](https://github.com/tachyon-cms/tachyoncms/issues/491)), and you can't make the linked document without leaving the screen ([#490](https://github.com/tachyon-cms/tachyoncms/issues/490)).
- An Editor's relationship search can offer a document that the field's filter then refuses on save ([#466](https://github.com/tachyon-cms/tachyoncms/issues/466)).
- There's no bulk edit of one field across many documents ([#489](https://github.com/tachyon-cms/tachyoncms/issues/489)), and no dark mode ([#90](https://github.com/tachyon-cms/tachyoncms/issues/90)).
- Code fields are plain text ([#492](https://github.com/tachyon-cms/tachyoncms/issues/492)), and a point field has no map ([#493](https://github.com/tachyon-cms/tachyoncms/issues/493)).
- Uploads go through the server even when a bucket could take them directly ([#494](https://github.com/tachyon-cms/tachyoncms/issues/494)).
- `useAsThumbnail` and `defaultDocumentLayout` aren't followed ([#495](https://github.com/tachyon-cms/tachyoncms/issues/495)), and the dashboard shows only its own panels ([#496](https://github.com/tachyon-cms/tachyoncms/issues/496)).
- Table cells in rich text can't be merged or split. Cutting and pasting an embed or a document link inside the editor loses it; Undo brings it back.

The [roadmap](https://tachyoncms.com/roadmap) says what's planned.

## Use it by keyboard

These work from the keyboard:

- Ctrl+S, or Cmd+S on a Mac, saves the document you're editing: a draft in a collection with drafts, the document otherwise.
- A rich text toolbar is one Tab stop; the arrow keys move along it. Each button names its shortcut, such as Ctrl+B for bold.
- Rows in an array or blocks field move with their move up and move down buttons, named for screen readers as, say, "Move Row 2 up". A screen reader then hears where the row landed.
- The focal point and each crop handle move with the arrow keys, 1% at a time, or 10% with Shift.
- A relationship field is a search box: type, then pick with the arrow keys and Enter.
