---
title: Upgrading between versions
description: How a TachyonCMS upgrade works, and what each release from v0.1.0 to v0.7.0 asks of you before and after you move to it.
---

An upgrade is a new binary or image on the same database. The server migrates the database when it starts, so most upgrades are a restart. What makes one more than that is in the entries below: a setting to add, a table that takes a while to rewrite, an answer your code may read differently. Read every entry between the version you run and the one you're moving to.

TachyonCMS is pre-alpha, so a release can change what an answer looks like. Each entry says what changed and what, if anything, you need to do. The full release notes, linked from each one, have the rest.

## How an upgrade works

1. **Read the entries** from the version after yours up to the one you're moving to. You can skip releases: going from v0.3.0 to v0.6.0 runs every migration in between, in order. Their entries all apply.
2. **Back up** the database and the uploads together, as in [Backup and restore](/backup-and-restore). A migration can't be undone, so the backup is the only way back.
3. **Replace the binary, or change the image tag.** [Deploy as a binary](/deploy/binary#upgrade) and [Deploy with Docker](/deploy/docker#run-other-commands) show how.
4. **Start it.** Pending migrations run before the server listens. To run them on their own first, in a maintenance window say, use [`tachyon migrate`](/cli/tachyon-migrate). The `tachyon schema` commands run them too, since they connect to the database; `tachyon content` talks to a server and doesn't.

Every server on the same database has to move together. Once one has migrated the database, an older version won't start on it any more:

```text
Error: migration 20261207000000 was previously applied but is missing in the resolved migrations
```

An older server that was already running keeps going until it restarts, so upgrade the rest straight away. Add a new setting only after every server runs the release that knows it: an older one stops on a key it doesn't know. That goes for `TACHYON_` variables too, whenever the setting sits in a section: v0.5.0 stops on `TACHYON_JOBS__SCHEMA_INLINE_ROWS` just as it does on `schema_inline_rows` under `[jobs]`.

To go back a version, restore the backup you took before the upgrade, onto the old version. [The version has to match](/backup-and-restore#the-version-has-to-match) explains why.

<!-- Each release adds its entry at the top of this list, from the "Upgrading from" section of its release notes. -->

## v0.7.0

From v0.6.0. Released 29 December 2026. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.7.0).

**Migrations:** one, and it can't be undone. `20261223000000_deleted_logins` wipes the email and password hash of every user deleted before the upgrade, so their addresses are free again. It's a single `UPDATE` on those users' account rows. Back up first if you might need those addresses or hashes. Once it has run, v0.6.0 won't start on the database, and v0.6.0 commands that use it fail. `content push` and `content pull` go over HTTP, so they still work.

The first start also builds new list indexes in the background: three on `documents`, plus two for each indexed field in every collection with drafts. The server answers while they build, and lists stay right, just slower until they're done. The database takes more disk afterwards, so plan for that on a big install.

**Settings:** one new, optional. `[uploads] allow_skip_safe_fetch` is off, and v0.6.0 stops on it as an unknown key, so add it after every server runs v0.7.0.

Six security fixes come with this release. None stops an existing install from starting, but the first five change something you may rely on:

### The setup token

A fresh install now needs a one-time setup token to create its first Admin. An install that already has accounts is unaffected: it never makes a token and never asks for one. The server's migration adds a one-row table, and on that install it stays empty.

- **A new install, or a test database you reset,** logs `setup needed: open http://localhost:3000/admin/setup#token=… to create the first Admin`. Open that link, or copy it. The token is the part after `token=`.
- **A script that posts to `POST /api/setup`** now has to send `token` in the body. Without it, or with a wrong one, the answer is `403` with `"code": "setup_token"` and the detail `The setup token is missing or wrong. It's in the server log, or run tachyon setup-token on the host.` A script has no log to read, so have it run `tachyon setup-token` on the host and take what follows `token=`. [Install](/install#get-the-setup-token) shows it. Once an account exists, setup still answers `409`.
- **`GET /api/setup`** gains `"tokenRequired": true`.
- **The log line is gone, or the server didn't make the token?** Run [`tachyon setup-token`](/cli/tachyon-setup-token) on the host. It prints a new link and retires the old one, and refuses once setup has run.
- **Rolling upgrade of an install that was never set up?** Replicas older than the token still accept setup without one until they're replaced.

### `skipSafeFetch` needs the host's consent

If a collection sets [`skipSafeFetch`](/uploads#paste-from-a-url), it stops working until you set `allow_skip_safe_fetch = true` under [`[uploads]`](/reference/config#uploads) (or `TACHYON_UPLOADS__ALLOW_SKIP_SAFE_FETCH=true`). The stored schema still loads, and every URL paste goes through the private-address check, with a warning in the log for each collection, once. Saving a schema that sets or changes the option is a `422` until the setting is on. A value you leave unchanged still saves, and clearing it always does. If nothing of yours uses `skipSafeFetch`, there's nothing to do. An older version stops on the new key as unknown, so add the setting only after every server runs this release.

### Slugs and hidden fields

A slug made `from` a field with a read rule used to copy that field's text into a slug everyone could read. Saving that is now a `422`. A schema stored before this still loads, but makes no slug from the ruled field, so a create gets no slug unless it sends one. The log names each affected slug field at startup and on every schema reload. Documents that already hold a copied slug keep it, and so do their old versions and trashed copies. Edit or clear those slugs, or point the slug's `from` at a field everyone can read. See [`slug`](/reference/field-types#slug).

### Upload sizes and files that open as pages

- **An S3 client upload must send exactly the `filesize` it asked for.** The URL is now signed with that length. Any other size is a `403` from the bucket, where it used to be accepted and refused with a `413` when the document was created. Azure's URLs still can't carry a size, so there the create checks it and deletes an oversize blob. This was tested against a local S3-compatible store and a reference signer, not against AWS S3 or R2 themselves, so try one client upload after you deploy. See [Client uploads](/storage#client-uploads).
- **An SVG, HTML or XML file now downloads when someone visits its URL.** It was only sandboxed before. An `<img>` still shows an SVG. If a page of yours links straight to such a file expecting it to open, it won't. See [Read a file](/uploads#read-a-file).

### A refused partial publish says less

When a publish with `onlyFields` is refused, `hidden` in the `outside` refusal is now `true` or `false`, never a count, and the message changed to match. If a script of yours reads it as a number, update the script. Upgrade the CLI with the server: a v0.6.0 CLI talking to v0.7.0 prints "(0)" where the count used to be, when only fields it can't read hold a publish back. It still doesn't publish.

### Finish rolling out before you manage people

Servers on two versions behind one balancer disagree about users and roles. A v0.6.0 server recreates a role that was deleted meanwhile when it gets a `PUT` for it, and its answers lack the codes and `abilities` the v0.7.0 admin reads. So upgrade every server first, then add, edit or delete users and roles.

`tachyon serve` repeats the login wipe each time it starts, for anyone an older server deleted the old way. If someone deleted a user while the rollout ran, restart one server when it's done. It logs how many logins it wiped. Until then, that user's email stays taken.

### Smaller changes

- **Every request writes one log line** at `info`, with its method, path, status, time and `requestId`. `RUST_LOG=info,tachyon_api::request_id=warn` turns them off.
- **Each download carries `THIRD-PARTY-NOTICES`**, and the image has it at `/usr/share/doc/tachyon/`. Carry it along if you repackage TachyonCMS.
- **Deleting a user wipes their login.** The email is free straight away. Their documents stay.
- **`PUT /api/admin/roles/{slug}`** on a role that doesn't exist is a `404`; create with `POST`. `POST` never changes a role that exists, and a role `PUT` or `DELETE` can answer `409` with `code: "stale"`: read the role again and retry.
- **`exists`** reads `[]` in a list field as not set, and so does a stored `null` in a list, rich text or point field.
- **Every schema answer carries `labels`**, made from the slug where none are stored. Sending a schema back as you read it is still no change.
- **`GET /api/access`** answers `"update": "conditional"` for a blocks or rich text field with a locked block type or upload node, naming them in `lockedBlocks` and `lockedUploads`.

## v0.6.0

From v0.5.0. Released 22 December 2026. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.6.0).

**Migrations:** two. `schema_version_seq` adds a sequence and two triggers on `collections`, briefly blocking writes to it, and changes no rows. `document_status` adds a small index on `jobs` and turns any row stored as `scheduled` back into `draft` or `published`; TachyonCMS never wrote `scheduled`, so only rows set by hand change.

**Settings:** one new, optional. `[jobs] schema_inline_rows` stops v0.5.0 as an unknown key, so add it after every server runs v0.6.0.

What to check:

- **Schema files exported before v0.6.0** lost an upload field's `"displayPreview": false`. Put it back before you apply one of those files, or the preview comes back on.
- **A new collection's `schemaVersion`** no longer always starts at 1. It starts above the highest version any deleted collection reached. Read it from the answer.
- **Required fields:** one hidden by its `admin.condition` isn't required any more. A group left out of a create, or sent as `null`, is now checked as an empty group, so its required fields are enforced.
- **`DELETE /api/admin/collections/{slug}`** deletes the collection or global, with everything in it, once confirmed. It used to be a `409`, so a script that used that refusal as a guard has to stop.
- **Schema `422` paths** name the place in what you sent, such as `fields.3.fields.1.maxLength`, where some said `path: ""`, and link-target refusals moved from `fields.<name>.…` to `fields.<index>.…`. Update anything that matches on the old paths.
- **List cursors** remember their sort. Sending one back with another sort, or the same one reversed, is a `400`. Cursors from v0.5.0 keep working until v0.8.0.
- **Smaller changes:** a `draft=true` list marks a row it could only give you as the published copy with `"_draftHidden": true`; `PATCH` and `DELETE` on the `access` routes answer `405`, not `404`; `tachyon content pull` skips documents whose draft your key can't read and says how many.

## v0.5.0

From v0.4.0. Released 8 December 2026. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.5.0).

**Migrations:** none. **Settings:** none new.

What to check:

- **`/` and `/admin` belong to the [admin](/admin).** `GET /` and `GET /admin` redirect to `/admin/`, and everything under `/admin/` serves it. If your proxy sends `/admin` elsewhere, or adds a Content-Security-Policy of its own, keep it off `/admin/`: a second policy without the admin's nonce blocks its scripts.
- **A storage origin that can't go in a header,** its `public_url` or the host its signed links point at, now stops the server at startup, since the admin's policy names each one. Check yours before you restart.
- **Set `public_url` to the address you'll type.** The admin signs in with a cookie, which only works on that address and on `https` or `localhost`. See [`public_url`](/configuration#public_url).
- **Docker volumes.** The image now ships `/home/nonroot/uploads` owned by its user. If you mount a volume on all of `/home/nonroot`, keep doing so: your files are in it. [The note on the Docker page](/deploy/docker#run-it-with-postgres) has the details.
- **Building from source** needs the admin built first, with Node. Without it `/admin/` is a `503` and `tachyon --version` says `admin: not built`.
- **Rich text saved from the admin** can change its stored JSON, not what a reader sees, on its first edit there. Expect one change per document if you compare stored rich text byte for byte.
- **Email addresses** with two dots in a row, a dot at either end of either part, or a local part over 64 bytes are refused. A document holding one fails its next save until the address is fixed. Sign-in isn't affected.
- **Publishing or unpublishing by hand cancels the schedule.** A manual publish cancels a pending scheduled publish; a manual unpublish cancels both sides. A schedule whose unpublish comes at or before its publish is a `422`.
- **Access rules can't name `_status`.** One that does is refused when you save the schema, and one already stored now denies, with a warning in the log. Turning drafts off on a collection is refused while another collection's join `where` or `filterOptions` filters it by `_status`.
- **Smaller changes:** the stale-save `409` reads "This document changed since you read it." (match on `code: "stale"`); the cross-site `403` carries `code: "origin"`; `tachyon --version` prints a second line, `admin: built`, so read only the first.

## v0.4.0

From v0.3.0. Released 4 December 2026. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.4.0).

**Migrations:** five. Don't upgrade while a schema change is running. `file_hashes` and `retired_ids` each need a brief lock and give up after 30 seconds rather than queue requests; run the upgrade again if one does. `retire_known_ids` reads several tables once, so a big database takes longer to start. On first start, each upload collection also gets two to four indexes, built without blocking writes. Each build reads every document in the database once, however small the collection, so a big install is slow to start.

**Settings:** none required. The new ones, such as [`allow_id_on_create`](/configuration#allow_id_on_create) and [`[live_preview]`](/configuration#live_preview), are optional.

What to check:

- **Every stored file is read once.** A background job, `hash_files`, hashes the files stored before v0.4.0. On a bucket, that's one full download of your media library, billed by your provider. It needs at least one server with `workers` above 0. Until it finishes, `tachyon content push` won't upload new files into that collection. [Files stored before the upgrade](/uploads#files-stored-before-the-upgrade) shows how to follow it.
- **Finish the rollout before editing media.** An older server refuses an update to a hashed upload with `422` "`sha256`: unknown field" until it's upgraded too.
- **`sha256`, `storedSha256` and `hashSkipped` are reserved** on upload collections. A field of yours with one of those names becomes read-only, or, if its type differs, fails the next schema save until you rename it.
- **One answer copies in 32 MiB at most,** links, joins and virtual fields counted. Past that a read is a `400`. Try your biggest, most linked documents and lower `depth` if one is refused.
- **`GET /api/users/{id}` populates** to depth 1, like every other read. Add `?depth=0` if your code expects IDs.
- **`"default": "$user.id"`** is allowed only on a top-level, single relationship to `users`. A stored schema with it anywhere else keeps it until its next save, which is then refused.
- **A collection `url` with `.` or `..` segments** is refused on its next save or `tachyon schema apply`.
- **Tightening `filterOptions`** over links that no longer fit now asks for `"confirm": true`.
- **Smaller changes:** a create that sends `id` has it ignored, where it was a `422`; a change to a collection's `url` alone shows as `urlChanged` in the schema-change preview; `POST /api/users` checks a new profile's links, so a link to a missing document, or one a filter refuses, is a `422`; and once the database holds more than 100,000 documents, creating an upload collection answers `202` and runs as a job.

## v0.3.0

From v0.2.0. Released 1 December 2026. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.3.0).

This is the long one: it brought drafts, versions, scheduling, the trash and uploads, and tightened what a caller can do or see.

**Migrations:** several rewrite tables you already have content in: every document gets a new column, `documents` a new unique constraint, `relations` a rebuilt primary key, and `sessions.ip` a new type. Writes to each table wait while it runs. On a big install, plan a short maintenance window and run `tachyon migrate` in it.

**Settings:** new and optional, but if TachyonCMS sits behind a proxy, set [`trusted_proxies`](/configuration#trusted_proxies) now. The lockout counts per address from this release, and without it every visitor shares the proxy's. [`database_pool`](/configuration#database_pool) must be at least 3, and the pool must hold `3 × workers + 1` connections for the job workers.

What to check:

- **Lockouts in force are cleared** by the upgrade. See [wrong passwords and lockout](/sign-in#wrong-passwords-and-lockout) for how they count from now on.
- **Visitors can't write unless a rule names them.** A create, update, delete or publish rule of `true`, or a filter, now means anyone signed in. To keep a public form open, add `{"signedIn": false}` to the rule. See [Access rules](/access-rules).
- **A field with only a `read` rule** can't be written by the people it hides from. Give a write-only field its own `create` or `update` rule.
- **Managing users can't climb past your own role.** Only an Admin can grant `admin`, reset an Admin's password, or make a role with abilities they don't hold themselves. You can't change your own role.
- **Hidden looks like missing.** Filtering, sorting, selecting or populating a field you can't read is a `400` "unknown field"; writing one is the `422` an unknown key gets.
- **Heading anchors** in rendered HTML start with `h-`, as in `<h2 id="h-config">`. Update links, CSS or scripts that target heading ids.
- **References come in pages:** `GET /api/{collection}/{id}/references` takes `limit` and `page`.
- **Writes refuse query parameters they don't know** with a `400`.
- **Passwords and email addresses are checked harder.** A stored email with control or invisible characters fails its document's next save until it's fixed.
- **Conflicting writes answer `409`,** which is safe to retry, where they were a `500`.
- **Database limits:** statements stop after 35 seconds and idle transactions after 10 minutes. A connection pooler in front of Postgres must use session pooling.
- **A collection called `folders`** stays yours, and built-in folders stay off on that install.
- **Smaller changes:** `?format=markdown` output backslash-escapes text in a block directive's attributes, so expect the escapes if you parse it; a `422` lists at most 1,000 errors, then one "and more errors, not listed" entry, and errors on fields you can't see collapse into one; `GET /api/admin/collections` with a key that lacks the Schemas ability answers a pruned view, where it was a `403`.

## v0.2.0

From v0.1.0. Released 5 November 2026. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.2.0).

**Migrations:** one, which runs by itself. Replace the binary or the image and start it.

What to check:

- **Config mistakes stop the server at startup.** A misspelt key in `tachyon.toml`, a `--config` file that doesn't exist, an `allowed_origins` entry that could never match, `lockout_attempts = 0`, and a session that ends before its idle limit are errors that name the setting. If v0.1.0 started with one of these, v0.2.0 won't until you fix it. [Troubleshooting](/troubleshooting#the-server-wont-start) has the messages.

## v0.1.0

The first release, released 28 October 2026. There's nothing to upgrade from. [Install](/install) starts from here.
