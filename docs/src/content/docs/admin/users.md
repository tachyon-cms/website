---
title: Users in the admin
description: "Add people with a temporary password, change their email, role and password, and delete accounts, from the admin's Users screen. New in v0.7.0."
---

The Users screen is where you add the people who write for your site, change what they can do, and remove them when they leave. Everything on it goes through the same [`/api/users`](/reference/http-api/users-and-roles#users) routes you could call with curl, and follows the same rules.

New in v0.7.0. Your own account isn't edited here: that's [Your account](/admin/account).

## Who sees it

`Users` is in the sidebar, above `Content types`, for anyone whose role has the [`users` ability](/roles#abilities): every Admin, and any custom role you've given it. Everyone else doesn't get the item, and opening a users address shows `You don't have permission to manage users.`, with a link to change their own account on Your account instead.

## The list

Each row shows the person's name, `Email`, `Role` and when they were last updated. Your own row says `(you)` after your name, and its `Edit` opens Your account.

- **Search** looks in names, not emails: the box says `Search users by name`.
- **Email and Role** can't be sorted or filtered yet, since the server can't sort or filter on them.
- **`Manage roles`**, beside `Add new user`, opens [Roles](/admin/roles-in-the-admin#the-roles-screen).

Some rows are locked, with no checkbox and no `Delete`:

- Your own. You can't delete yourself.
- The only Admin, while there's just one. Make someone else an Admin first.
- For a user manager who isn't an Admin, any account they can't reach: an Admin, or someone whose role can do more than theirs. Those rows offer `View` instead of `Edit`.

An account out of reach opens read-only, with `Only an Admin can change this account.` [What a user manager can't do](/roles#what-a-user-manager-cant-do) has the full rule. A case the screen can't predict, such as one an access rule decides, is refused on save with the server's reason.

## Add someone

1. Choose `Add new user`.
2. Fill in their name and any other profile fields, and their email in the `Account` box.
3. Pick a role. It starts on Viewer, the least a role can do. Roles you can't give are listed but greyed out, with `Only an Admin can give this role.`
4. Copy the temporary password, then choose `Create user`.

The `Temporary password` box comes filled in: 16 characters in groups of four, with no look-alikes such as `0` and `O`. `Make another` gives you a fresh one, or type your own. Either way it has to follow the [password rules](/sign-in#password-rules): 12 to 256 characters, not one character repeated, and not the email.

TachyonCMS can't send email yet, so you send the address and password yourself. The screen says so, and asks you to tell them to change it on Your account. The password is on screen before the account exists, so a create that fails loses nothing. Once it's created, the password is gone from the page, and a banner says `Ann Lee can sign in now with ann@example.com.`

If the email is taken, the box says `There's already an account with this email.` A deleted person's address doesn't count: [deleting](#delete-someone) frees it.

## Change their email or role

Open someone's row to get their profile on the left and the `Account` box on the right. Profile and account changes save together, with one `Save`, and nothing is written unless all of it passes.

- **A new email** signs them out everywhere when you save, and their share links stop working. They sign in with the new address next time. The box tells you this before you save.
- **A new role** applies from their next click, and share links they made stop working. Under the role, the box says what that role can do, with a link to `What each role can do`. The button names the change: `Save and change role`.
- **Taking Admin away** asks first: `Take Admin away from Ann?`, since they can no longer manage people or content types.

While there's only one Admin, their role is greyed out with `Ann is the only Admin. Make someone else an Admin first.`, and `Delete user` isn't offered. If the count was out of date, because someone changed it in another tab, the server refuses the save and the box shows why.

If someone else changed the account while you had it open, your save isn't written:

- If they changed only the profile, you get the same `Changed since you opened it` dialog as on any document.
- If they changed the email or role, there's no dialog. The box says `Someone changed this account while you had it open. Check it and save again.` Your email and role changes are dropped, so check them and make them again. A new password you'd set up is kept.

## Set a new password

`Set a new password` fills in a temporary password, as when you add someone, and warns you what saving does: they're signed out everywhere, their API keys stop working, and every preview and share link they made ends. The button becomes `Save and set password`. `Don't change it` drops the password again.

After saving, the banner says `New password set. Ann has been signed out everywhere.` Send them the new password yourself.

That's also how you sign someone out of every device, if a laptop goes missing, say. There's no separate button for it.

## Delete someone

Use `Delete` on their row, or `Delete user` at the bottom of their `Account` box. Deleting can't be undone, and the dialog spells out what happens:

- They're signed out everywhere, their API keys stop working, and every preview and share link they made ends.
- Their email and password are wiped, so the address is free again. You can invite them, or someone else, with it.
- Posts they wrote stay as they are.

There's no trash for users and no `Undo`. To delete several people, tick their rows and choose `Delete permanently` in the bar above the list. Each is deleted in turn, and the summary names anyone who couldn't be, and why.

### When content links to them

You can't delete someone while other documents link to them, such as a post whose author field points at them. The dialog says so, with the server's reason: `Ann Lee can't be deleted yet: 2 other documents link to this one; remove those links first.` Only an Admin sees how many. Anyone else is told that links exist, without a count, since they may not be able to read every document that links there.

Change those links first, then delete.

## What it doesn't do yet

- **Email invites and password reset by email.** The server can't send email yet ([#102](https://github.com/tachyon-cms/tachyoncms/issues/102)).
- **A users trash.** A deleted user can't be restored.
- **Forcing a password change at next sign-in.** Ask them to change it on Your account.
- **Seeing or ending someone else's sessions and keys** one by one. Setting a new password ends all of them.
