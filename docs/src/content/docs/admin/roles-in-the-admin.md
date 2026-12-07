---
title: Roles in the admin
description: What an Admin, Editor, Author and Viewer each see in the admin, how access and field rules shape the screens, and how the admin asks the server. New in v0.5.0.
---

The admin shows each person the buttons they can use, and no others. It doesn't keep its own idea of who may do what: it asks the server, so the [roles](/roles) and [access rules](/access-rules) you set over the API are exactly what the screens follow.

The admin arrives in v0.5.0. In v0.4.0, roles and rules apply to the API alone.

## Who sees what

With the built-in roles and no access rules of your own:

| | Viewer | Author | Editor | Admin |
|---|---|---|---|---|
| Sidebar and lists | Everything | Everything, but see below for drafts | Everything | Everything |
| `Add new` and `Upload` | No | Yes | Yes | Yes |
| Change a document | No | Their own | Any | Any |
| Status tabs and drafts | No | Their own drafts | All | All |
| `Publish`, `Unpublish`, scheduling | No | No | Yes | Yes |
| `Move to Trash` | No | Their own | Any | Any |
| Globals | Read | Read | Change | Change |
| Blog starter on an empty install | No | No | No | Yes |

"Their own" means documents they created, as it does [over the API](/roles#built-in-roles).

### Viewer

A Viewer reads. Lists have no `Add new`, no checkboxes and no `Trash` links. Opening a document shows its fields read-only, and where the publish box would be it says `You can view this post but not change it.` A global says `You can view Site but not change it.`

### Author

An Author writes. They create documents, change and trash their own, and in a collection with drafts their button is `Save draft`: publishing is an Editor's job. Once an Editor has published an Author's post, the Author can go on saving drafts of it, and it waits for the next publish.

In a collection with drafts, an Author's lists hold their own documents only. The admin reads those lists with drafts included, so that an Author sees their working titles, and the server answers that read with the documents whose drafts the reader may see. Other people's posts are on the site, just not in the Author's list. In a collection without drafts, the list has everyone's.

When an Author does open someone else's post, from a link say, it opens read-only, with the same `You can view this post but not change it.` They find out before they type, rather than when they save.

An Author's checkboxes are there for trashing their own posts. Tick someone else's too and the rest still go; the summary names each one it couldn't move, and why.

### Editor

An Editor does everything with content: creates, changes, publishes, unpublishes and schedules any document, changes globals, and trashes anything. What they can't do is change content types or manage users, which the admin doesn't have screens for yet anyway.

### Admin

An Admin can do all of that, and is the only built-in role offered the [Blog starter](/admin/setup-wizard#what-the-blog-starter-makes) on an empty install. Content types, users, roles and API keys are still managed through the API in v0.5.0; see [What it doesn't do yet](/admin#what-it-doesnt-do-yet).

## How the admin knows

After you sign in, the admin asks [`GET /api/access`](/access-rules#what-am-i-allowed-to-do) what you may do in each collection and global, and draws the sidebar, lists and buttons from the answer.

That answer can't always be yes or no. An Author's `update` is `"conditional"`, because it depends on whose post it is. So when you open a document, the admin also asks about that one document with [`GET /api/{collection}/{id}/access`](/access-rules#one-documents-answer), which settles every `"conditional"` to `true` or `false`. That's how an Author knows a post is someone else's the moment it opens.

The server still checks every request. If your role changes while you're working, or a rule depends on a field you've just edited, a save can still be refused, and the admin shows the server's reason.

## Custom roles and rules

The admin treats a [custom role](/roles#add-a-role) like any other: whatever `/api/access` says, the screens follow. A role with `content: read` and a rule letting it read drafts sees the status tabs and the drafts, and still gets no buttons to change them.

[Field rules](/access-rules#field-rules) apply field by field:

- A field you can't read isn't shown at all.
- A field you can read but not change is shown read-only.
- On the create screen, a field you can't set when creating is read-only too.

A relationship to `users` works differently, because only someone who [manages users](/roles#abilities) can list accounts. For everyone else it shows the linked person's name, read-only, and can't be changed. A field that fills itself with whoever saves it says `You (set on save)` on a new document.
