---
title: Recover a locked-out Admin
description: Get back into a TachyonCMS server when the only Admin can't sign in, by setting a password from the host with tachyon users, no SQL needed.
---

The only Admin forgot their password, or tripped the lockout, or the one person who knew it left. Nobody can sign in, so nobody can reset it, and the [setup wizard](/admin/setup-wizard) won't run twice. You can get in from the host, though. `tachyon users` runs next to the database, where the credentials already are, and it does what you'd otherwise do by hand in `psql`, with the checks and an audit entry.

## Before you start

You need to be able to run `tachyon` on the host or in the container, with the same database settings as the server. In practice that means the same `TACHYON_DATABASE_URL`, or the same `tachyon.toml`. And it has to be the same version as the server. The command checks every applied migration, checksum included, against its own, and if one differs it stops with `the database's migrations don't match this binary; run the same version as the server` rather than guess. It never runs migrations itself.

## Set a new password

Start with who's there. `list` shows every account, its role, and whether it's locked. `--role admin` narrows it to Admins, and a role that doesn't exist is an error that names the ones that do, instead of an empty list:

```sh
docker exec cms tachyon users list
```

```text
ana@example.com  admin       locked for everyone until 2027-01-05T10:15:00Z; locked from 2 addresses
ben@example.com  editor
```

Then set the password. In Docker, with a container called `cms`, `-it` gives you a terminal to type into:

```sh
docker exec -it cms tachyon users set-password ana@example.com
```

With the binary:

```sh
tachyon users set-password ana@example.com
```

It asks twice, without echoing what you type. If the two don't match it asks again. The password has to pass the same rules as anywhere else: 12 to 256 characters, not one character repeated, not the account's email, and not in a known breach while [`breach_check`](/configuration#auth) is on.

Then it does five things in one transaction, so you get all of them or none:

- sets the password,
- clears every lockout on the account, from one address or from everywhere,
- ends every session the account has, so anyone still signed in with the old password is out,
- revokes the account's API keys and its preview tokens, as changing a password in the admin does, so a key made by whoever had the account stops working too,
- writes an [audit entry](#what-it-records).

It prints what it did:

```text
Password set for ana@example.com. Ended 2 sessions. Cleared the lockout.
Revoked 3 API keys.
```

`Cleared the lockout.` only appears when the account was locked at that moment, and `Revoked` only when it had live keys. Old failed attempts that no longer lock anything are cleared too, but not mentioned.

Ana can sign in now, with the new password.

:::caution[Keys that run your own scripts]
If a deploy script or a site build uses one of Ana's keys, the reset stops it too. Make Ana a new key once she's back in, as in [API keys](/api-keys). When the password was only forgotten, not stolen, `--keep-keys` leaves them working, and the command says `This account has 3 live API keys; they still work.` instead.
:::

## Pipe the password in

Without a terminal, `set-password` reads one line from stdin. That's how you hand it a password from a secrets manager, so it never touches your shell history or a file:

```sh
vault kv get -field=password secret/tachyon/ana \
  | docker exec -i cms tachyon users set-password ana@example.com
```

Use `-i`, not `-it`, so Docker passes stdin through. It takes the first line and drops the line ending, so spaces at either end of the password count.

There's no `--password` flag and no environment variable for it, and that's on purpose. Both would put the password where the next person on the host could read it: in `ps`, in `docker inspect`, in `~/.zsh_history`.

## Promote someone instead

If the Admin is gone for good, make another account the Admin:

```sh
docker exec cms tachyon users make-admin ben@example.com
```

```text
ben@example.com is now an Admin (was editor).
```

Ben signs in with his own password and, as an Admin, can [manage everyone else](/roles). An account that's already an Admin just says so.

## If the email is wrong

```text
no account has the email ana@exmaple.com
```

The command exits with 1 and changes nothing. Run `tachyon users list` and copy the address from there.

## What it records

Every change lands in the audit log as the host, never as a signed-in user. `set-password` writes `user.password_set`, with `keys_revoked`, the number of keys it revoked (0 with `--keep-keys`), and `make-admin` writes `user.role_set` with the role it was and the role it became. Each entry carries the OS user who ran the command and the machine's name. The password isn't in it, and neither is a hash.

## Related

- [`tachyon users`](/cli/tachyon-users), with every option as `--help` prints it.
- [Sign-in problems](/troubleshooting#setting-up-and-signing-in) for locked accounts that aren't the last Admin.
- [The security model](/security-model#recovering-from-the-host) on why this path adds no power.
