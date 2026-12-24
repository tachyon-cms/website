---
title: Roles in the admin
description: What an Admin, Editor, Author and Viewer each see in the admin, the Roles screen for adding and changing roles, and how access rules shape the screens. New in v0.5.0; the Roles screen is new in v0.7.0.
---

The admin shows each person the buttons they can use, and no others. It doesn't keep its own idea of who may do what: it asks the server, so the [roles](/roles) and [access rules](/access-rules) you set over the API are exactly what the screens follow.

New in v0.5.0, with the [admin](/admin). Before v0.5.0, roles and rules applied to the API alone.

## Who sees what

With the built-in roles and no access rules of your own:

| | Viewer | Author | Editor | Admin |
|---|---|---|---|---|
| Sidebar and lists | Everything | Everything; where there are drafts, their own drafts and others' published copies | Everything | Everything |
| `Add new` and `Upload` | No | Yes | Yes | Yes |
| Change a document | No | Their own | Any | Any |
| Status tabs and drafts | No | Their own drafts | All | All |
| `Publish`, `Unpublish`, scheduling | No | No | Yes | Yes |
| `Move to Trash` | No | Their own | Any | Any |
| Globals | Read | Read | Change | Change |
| Blog starter on an empty install | No | No | No | Yes |
| [Users](/admin/users) and [Roles](#the-roles-screen) | No | No | No | Yes |
| [Your account](/admin/account) | Yes | Yes | Yes | Yes |

"Their own" means documents they created, as it does [over the API](/roles#built-in-roles).

### Viewer

Reading is all a Viewer does. Lists have no `Add new`, no checkboxes and no `Trash` links, and each row offers `View` rather than `Edit`. Opening a document shows its fields read-only, and where the publish box would be it says `You can view this post but not change it.` A global says `You can view Site but not change it.`

### Author

An Author writes. They create documents, change and trash their own, and in a collection with drafts their button is `Save draft`: publishing is an Editor's job. Once an Editor has published an Author's post, the Author can go on saving drafts of it, and it waits for the next publish.

An Author's lists have everyone's documents they can read. In a collection with drafts, that's their own drafts and other people's published copies; before v0.6.0 the list left out other people's published posts.

In their lists, a row an Author can't change offers `View` rather than `Edit`, with no `Trash` where they can't trash it. Opening it shows the post read-only, with the same `You can view this post but not change it.`, and the trail above the title reads `View` rather than `Edit`. They find out before they type, rather than when they save.

In a collection with drafts, someone else's draft is hidden from an Author, so what opens is the published copy, as it stands on the site. A line above the fields says so: `You're reading the published copy, as it stands on the site. The draft behind it is hidden from you.` Before v0.6.0, that post opened on `Not found`. Someone else's draft that was never published still does, since there's nothing the Author may read. A global with drafts opens on its published copy for an Author too, read-only with `You can view Site but not change it.`, but without that line: an Author may read no global's drafts, so the admin never asks for one.

On the dashboard's `Recently edited`, and on a file in the [media library](/admin/media-library) grid, a document the Author can't change says `View only`. A file tile like that also has no checkbox, and no `Trash` where they can't delete it.

An Author's checkboxes are there for trashing their own posts, so a row gets one only where some bulk action on offer could touch it. `Select all on this page` picks just those, and `Select all 42 items` isn't offered, since later pages could hold other people's posts. If a bulk action still meets a document it can't move, the summary names each one, and why.

### Editor

Everything to do with content is an Editor's: creates, changes, publishes, unpublishes and schedules any document, changes globals, and trashes anything. They can't change content types or manage users.

### Admin

An Admin can do all of that, and is the only built-in role offered the [starters](/admin/setup-wizard#choose-what-to-start-with) on an empty install. From v0.6.0 an Admin also gets [Content types](/admin/content-types), where they make and change collections, globals and shared blocks. From v0.7.0 they get [Users](/admin/users), to add, change and delete accounts, and [Roles](#the-roles-screen) under Settings. A custom role with the `users` ability gets those two screens as well, within [its limits](/roles#what-a-user-manager-cant-do).

Everyone, whatever their role, has [Your account](/admin/account) for their own profile, password, sessions and API keys.

## How the admin knows

After you sign in, the admin asks [`GET /api/access`](/access-rules#what-am-i-allowed-to-do) what you may do in each collection and global, and draws the sidebar, lists and buttons from the answer.

That answer can't always be yes or no. An Author's `update` is `"conditional"`, because it depends on whose post it is. So when you open a document, the admin also asks about that one document with [`GET /api/{collection}/{id}/access`](/access-rules#one-documents-answer), which settles every `"conditional"` to `true` or `false`. That's how an Author knows a post is someone else's the moment it opens.

Lists do the same for a page of rows. Where `update`, `delete` or `publish` is `"conditional"`, the list asks about every row on the page in one request, [`GET /api/{collection}/access?ids=`](/reference/http-api/documents#get-apicollectionaccess), new in v0.6.0. The rows show straight away, read-only, and pick up their links, `Trash` and checkboxes when the answers arrive. If that request fails, the list says so and the rows stay read-only. `Recently edited` and the media grid ask the same way, once per collection. A plain yes or no needs no extra request, so an Editor's or a Viewer's list sends none.

The server still checks every request. If your role changes while you're working, or a rule depends on a field you've just edited, a save can still be refused, and the admin shows the server's reason.

## The Roles screen

New in v0.7.0. `Settings › Roles` lists every role, with what it can do in words and how many people hold it. The count links to the Users list. Anyone who can manage users sees it, from the sidebar or from `Manage roles` on the Users list.

Roles come in two tables:

- **Built in.** Admin, Editor, Author and Viewer. They can't be changed or deleted.
- **Custom.** The ones you add, each with `Edit` and, when nothing uses it, `Delete`.

### Add or edit a role

`Add role` opens a dialog. Give the role a name, and the slug follows it: lowercase letters, digits and underscores, starting with a letter. `Change` lets you type your own slug until you save. After that it's fixed, since there's no renaming a role.

Then pick what it can do, the role's three [abilities](/roles#abilities) in words:

- **Content**, one of three:
  - `Read only`: reads published content; can't write, publish or see drafts.
  - `Write their own`: creates content and changes or deletes only what they created; can't publish.
  - `Write and publish anything`: creates, changes, deletes and publishes any content, and changes settings pages.
- **`Change content types`**: adds and changes collections, settings pages and their fields.
- **`Manage people and roles`**: adds, changes and deletes users and roles, and makes admin API keys.

Access rules on a content type can still give a role more or less there; the dialog says so, and a custom role is mostly useful once a rule names it. When a role already has holders, the dialog warns you before you save an edit: `Changes what 3 people can do, from their next click.`

### What a user manager can give

An Admin can make any role. Someone else with `Manage people and roles` can't give more than their own role can do:

- Choices beyond their own role are greyed out, with `You can't give more than your own role can do.`
- A custom role that does more than theirs opens read-only, with `Only an Admin can change this role.` Its row has `View` rather than `Edit` and no `Delete`.
- On the [Users](/admin/users) screen, the Admin role and roles beyond theirs are greyed out in the role list, with `Only an Admin can give this role.`

The server checks the same rules, and refuses with its reason anything the screen didn't catch, such as a role an access rule lets further than theirs.

Editing the custom role you hold yourself needs care. Untick `Manage people and roles` there and the dialog warns you: `This is your own role. Without this, you lose this screen, and only someone who manages people can give it back.` Save anyway, and the admin reloads what you can do straight away.

### Delete a role

Only a custom role nobody holds can be deleted. While people hold it, its row says `3 people have this role. Give them another role first.` in place of `Delete`. People who were deleted don't count.

A role an access rule names can't be deleted either. If your role can change content types, the row says so, `Access rules in Posts name this role. Change them first.`, with a link to that content type. Otherwise you find out when you try, from the server's reason.

`Delete` asks first: `Delete the Reviewer role? Nobody has it, and it can't be undone.`

### When your own role changes

If someone changes your role, or what your role can do, while you're signed in, the admin notices the next time you come back to the tab or a request is refused. It reloads what you can do and says so: `Your role is now Editor. The admin shows what you can do now.`, or, when only what your role can do changed, `What your role can do has changed. The admin shows what you can do now.` The banner names your role as the Roles screen does, and stays until you press `Dismiss`. A screen you can no longer use shows the permission message in place of its old contents.

## Custom roles and rules

The admin treats a [custom role](/roles#add-a-role) like any other: whatever `/api/access` says, the screens follow. A role with `content: read` and a rule letting it read drafts sees the status tabs and the drafts, and still gets no buttons to change them.

[Field rules](/access-rules#field-rules) apply field by field:

- A field you can't read isn't shown at all.
- A field you can read but not change is shown read-only.
- On the create screen, a field you can't set when creating is read-only too.
- A blocks or rich text field stays editable when only some of its block types or upload collections hold a field you can't change, as long as the document holds none of them. Those types are left out of `Add block` and the rich text `Insert` menu, and dropped from anything you paste. Before v0.7.0, one such type made the whole field read-only.

A relationship to `users` works differently, because only someone who [manages users](/roles#abilities) can list accounts. For everyone else it shows the linked person's name, read-only, and can't be changed. A field that fills itself with whoever saves it says `You (set on save)` on a new document.
