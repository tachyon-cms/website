---
title: Your account
description: "Change your profile and email, your password, end sessions on other devices, and make, rotate and revoke API keys, in the admin's Your account screen. New in v0.7.0."
---

Your account is where you look after your own login: your profile, your password, where you're signed in, and the API keys your scripts use. Everyone who can sign in has one, whatever their role.

New in v0.7.0. Open it from the menu with your name at the top right: `Your account` sits above `Sign out`. It has three tabs, `Profile`, `Password and sessions` and `API keys`, and each has its own address under `/admin/account/`, so you can link straight to one.

## Profile

`Profile` shows your profile fields on the left, the same ones an Admin sees on your Users screen, and an `Account` box on the right with your email and role. Change what you like and choose `Save`.

Your role is shown but can't be changed here, even by an Admin, and you can't delete your own account. The box says who can change it:

- Most people see `Only an Admin can change your role.`
- An Admin, when there are others, sees `Another Admin can change your role on the Users screen.`
- The only Admin sees `You're the only Admin. Make someone else an Admin before you can stop being one.`

That keeps the last Admin from demoting themselves by mistake.

If your role can't read the `users` content type, there's no form. You see your email and role as text, with `Your profile has fields you can't see here. Ask an Admin if something needs changing.` The other two tabs work as usual.

### Change your email

Type the new address, and a `Current password` field appears under it. Enter your password, then `Save`. The box warns you first: when you save, your other sessions end and your share links stop working. This browser stays signed in.

Asking for your password stops someone who finds your laptop open from taking the account over by moving it to their own address. A wrong password, or one tried too often, says `That password isn't right, or there have been too many tries. After too many, you're locked out for 15 minutes, or however long this server is set to.` Wrong tries count towards the same [lockout](/sign-in#wrong-passwords-and-lockout) as signing in.

If your role manages users, you're not asked for your password, since you could change any account's email anyway.

## Password and sessions

### Change your password

Enter your current password and a new one, then `Change password`. The new one follows the [password rules](/sign-in#password-rules): at least 12 characters, and not your email. Each field has a button to show what you typed.

Above the button, the screen counts what the change ends: `When you change it, your 2 other sessions end, your 3 API keys stop working, and every preview and share link you made ends.` That's the point of it: if someone has your old password, or a session or key of yours, it stops working. You stay signed in here. Make new API keys afterwards for anything that needs one.

A wrong current password gets the same message under the field as on Profile, and nothing changes.

### Where you're signed in

The table lists every session you have: this one first, then the rest by when they were last used. Each row names the device in words, such as `Safari on iPhone` or `Firefox on macOS`, with the address it signed in from when the server knows it. Hover over the name for the browser's full description. It also says when it was last active, when it signed in, and when it ends.

The session you're using is marked `This device`. `Active now` means it was used in the last couple of minutes.

- **`End session`** signs out one other device, such as a laptop you left somewhere. It asks first: `End the session on Safari on iPhone?` That browser is signed out at its next click.
- **`End all other sessions`** does that for every session but this one.
- **`Sign out`**, on your own row, signs you out here, as the menu does.

Ending sessions leaves your API keys and share links working. To end those too, change your password.

## API keys

An API key lets a script or a server, such as your site's build, use the API as you. A key never does more than you can, and usually you'll want it to do much less. [API keys](/api-keys) covers how they work over the API.

The table shows each key's name, the start of the key (`tcy_zimemut8_…`), what it can do in words (`Posts: read`), when it expires and when it was last used. An expired key says `Expired`.

### Add a key

Choose `Add key`, give it a name you'll recognise later, and pick what it can do.

The grid has a row for each collection and global you can read, plus `All content (and any added later)` at the top. Its columns are the [scopes](/api-keys#scopes):

| Column | Lets the key |
|---|---|
| Read | read published content |
| Read drafts | read published and draft content |
| Write | create, change and delete, with drafts and versions; not publish |
| Publish | publish, unpublish and schedule only. It can't read, so tick Read too if the script needs to. |
| Share links | read published and draft content, and make and end share links |

A box that's ticked and greyed out is already included by another tick: Write includes reading, for instance, and a tick on All content covers that column for every row. Content without drafts has no Read drafts, Publish or Share links. Tick at least one box.

If your role manages users, you can choose `Everything you can do, including content types and people` instead of the grid. That's the `admin` scope. Anyone holding such a key can do everything you can, so use the grid for a script.

`Expires` starts on `In 90 days`. You can pick 30 days, 1 year, a date, or `Never`. A key nobody remembers making is how leaks happen, so give it an end unless you have a reason not to.

### Copy it once

When you choose `Add key`, the key appears in a dialog titled `Copy your new key`. **This is the only time you'll see it.** Copy it into your host's secret settings, or wherever your script reads it from. The dialog won't close until you've chosen `Copy` or `I've copied it`, and if you try to leave the page with it open, the admin asks first.

Once it's closed, the key isn't kept anywhere in the admin, and the server stores only a hash of it. If you lose it, rotate the key.

### Rotate or revoke

- **`Rotate`** swaps the key for a new one with the same name, scopes and expiry, and shows the new one once, as above. The old key stops working at once, and any share links it made end, so put the new one in place straight away. An expired key has no `Rotate`; add a new one.
- **`Revoke`** ends the key. Anything using it stops working at once, and any share links it made end.

Both ask first.

## What it doesn't do yet

- **Two-factor sign-in and passkeys** aren't there yet ([#95](https://github.com/tachyon-cms/tachyoncms/issues/95), [#96](https://github.com/tachyon-cms/tachyoncms/issues/96)).
- **Resetting a forgotten password by email.** Ask an Admin to [set a new one](/admin/users#set-a-new-password).
