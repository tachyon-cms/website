---
title: Upgrading between versions
description: How a TachyonCMS upgrade works, and what each release from v0.1.0 to v0.8.0 asks of you before and after you move to it.
---

An upgrade is a new binary or image on the same database. The server migrates the database when it starts, so most upgrades are a restart. What makes one more than that is in the entries below: a setting to add, a table that takes a while to rewrite, an answer your code may read differently. Read every entry between the version you run and the one you're moving to.

TachyonCMS is pre-alpha, so a release can change what an answer looks like. Each entry says what changed and what, if anything, you need to do. The full release notes, linked from each one, have the rest.

## How an upgrade works

1. **Read the entries** from the version after yours up to the one you're moving to. You can skip releases: going from v0.3.0 to v0.6.0 runs every migration in between, in order. Their entries all apply.
2. **Back up** the database and the uploads together, as in [Backup and restore](/backup-and-restore). A migration can't be undone, so the backup is the only way back.
3. **Replace the binary, or change the image tag.** [Deploy as a binary](/deploy/binary#upgrade) and [Deploy with Docker](/deploy/docker#run-other-commands) show how.
4. **Start it.** Pending migrations run while the server is [already listening](#while-it-migrates). To run them on their own first, in a maintenance window say, use [`tachyon migrate`](/cli/tachyon-migrate). The `tachyon schema` commands run them too, since they connect to the database; `tachyon content` talks to a server and doesn't.

Every server on the same database has to move together. Once one has migrated the database, an older version won't start on it any more:

```text
Error: migration 20261207000000 was previously applied but is missing in the resolved migrations
```

An older server that was already running keeps going until it restarts, so upgrade the rest straight away. Add a new setting only after every server runs the release that knows it: an older one stops on a key it doesn't know. That goes for `TACHYON_` variables too, whenever the setting sits in a section: v0.5.0 stops on `TACHYON_JOBS__SCHEMA_INLINE_ROWS` just as it does on `schema_inline_rows` under `[jobs]`.

Behind a load balancer, an upgrade needn't drop a request. Migrations are online, expand then contract, so a server still on the old version keeps working against a database the new one has migrated until it restarts. From v0.8.0 on, its `/readyz` stays green and it stays in rotation while the new servers start; v0.7.0 and older have no `/readyz`, so see the [v0.8.0 entry](#finish-rolling-out-before-anyone-edits). A new server isn't ready until its own migrations have run, so the balancer never sends it traffic early. Roll them one at a time and the pool stays served throughout. With a single server there's still a gap while it stops, migrates and starts, so pick a quiet moment, and set [`shutdown_delay`](/configuration#server) so the stopping server leaves rotation before it stops answering. See [Health probes](/reference/http-api#health-probes).

To go back a version, restore the backup you took before the upgrade, onto the old version. [The version has to match](/backup-and-restore#the-version-has-to-match) explains why.

## While it migrates

A migration can take minutes: a table rewrite on a big database is the usual cause. The server doesn't make you wait in silence, or wonder whether it's alive. `tachyon serve` checks its settings, opens its port and logs `listening`. Only then does it run the migrations and build the app.

Until that's done:

- `/healthz` answers `200`.
- `/readyz` answers `503` with `"starting": "starting"` in `checks`.
- Every other path answers `503` with the detail `The server is starting up.` and `Retry-After: 5`. [The error reference](/reference/errors#while-the-server-starts) has the full answer.

The moment the app is built, requests reach it and `/readyz` turns `200`. Nothing else changes: the same migrations run, in the same order.

This is what keeps a liveness probe from killing a server mid-migration. A probe on `/healthz` gets its `200` from the first second, so the orchestrator leaves the process alone while it works. A probe on `/readyz` gets a `503` until the migrations finish, which is the answer you want from readiness: the load balancer sends no traffic to a server that can't serve it. Point liveness at `/healthz` and readiness at `/readyz`, as in [Run it on Kubernetes](/deploy/docker#run-it-on-kubernetes).

If a migration fails, the server logs the error and exits with a non-zero code, as before. If you stop the server while it migrates, with `SIGTERM` or Ctrl+C, it stops cleanly: it honors [`shutdown_delay`](/configuration#server), and a second signal skips the rest of the wait. Postgres rolls back the migration that was running, so start it again to retry.

<!-- Each release adds its entry at the top of this list, from the "Upgrading from" section of its release notes. -->

## v0.8.0

From v0.7.0. [Release notes](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.8.0).

**Migrations:** four, and none can be undone. Back up first. Each is quick on a database of any size: none rewrites a table you already have or builds an index on one.

- `20270105000000_audit_log` creates the `audit_log` table, with an index on the new, empty table, and adds a nullable `error_code` column to `jobs`. A nullable column with no default doesn't rewrite `jobs`.
- `20270106000000_rate_counts` creates `rate_counts`, an unlogged table for the [rate limits](/configuration#limits)' counts. Unlogged means a crash empties it, which costs at most a minute or two of limits, and it isn't copied to physical replicas.
- `20270107000000_svg_downloads` changes no table. If you have live files, it queues the background walk that stores files again with today's headers. See [SVGs on a bucket are stored again](#svgs-on-a-bucket-are-stored-again).
- `20270108000000_doc_locks` creates `doc_locks`, for document locks, with two unique indexes on the new, empty table.

After they've run, the first start also builds one index in the background, `jobs_failed` on `jobs`, for the failed-jobs list. The server answers while it builds.

**Settings:** nine new, all optional, all with defaults, so your `tachyon.toml` carries over as it is. Two of those defaults change what a caller can meet, though: rate limits and in-flight caps are on. Read the first two sections below if anything posts to your server without signing in, or if a script talks to it straight after a restart.

### Rate limits are on

Two limits count per client address from the first start, and every server sharing the database shares the count: 20 anonymous writes a minute and 30 failed credentials a minute. See [`[limits]`](/configuration#limits). Over a limit is `429` with `"code": "rate_limited"` and a `Retry-After`. Signed-in callers and reads are never counted, and for `credential_failures` only the request with the bad credential is refused, never good requests from the same address.

What to check:

- **A front end that posts anonymously** more than 20 times a minute from one address, such as a form on a busy page or a script that imports through a public route, now gets `429`. Raise `anonymous_writes` (`"120/min"`, say) or set it to `"off"`.
- **Behind a proxy, check `trusted_proxies`.** If the proxy isn't listed, every visitor arrives from its address and shares one limit, so a few visitors can use the allowance up for everyone. Add the proxy to [`trusted_proxies`](/configuration#trusted_proxies) and set `client_ip_header` if it names the client in a header other than `X-Forwarded-For`.
- **The warning in the log** `a proxy is forwarding client addresses but isn't in trusted_proxies, so every visitor may share one limit` means exactly that: a request was refused that came from an unlisted address with the forwarding header set. It logs at most once an hour for each address. List the proxy and it stops.
- **A bad key or token**, a malformed `Authorization` header, a missing or wrong setup token and a second setup all count against `credential_failures`. A client that retries a bad key in a tight loop gets `429`, then `503` with `Retry-After: 1` if the server can't reach the counts. Fix the credential.
- **`setup_done`**, the `409` for a second setup, now carries `"code": "setup_done"`. Two setups racing with the right token get one `201` and one `409`; the loser used to be told its token was wrong. Coded errors keep their `Retry-After` header too, which some used to drop.

### Busy and starting servers answer 503

Each server now works on at most 512 requests at once, 384 of them from callers who aren't signed in, so signed-in editors always have 128 to themselves. Past a cap the answer is `503` with `The server is busy.` and `Retry-After: 1`; requests never queue. Set either cap to `0` to turn it off. Neither number has been measured under sustained load yet, so treat them as a starting point. See [Requests in flight](/configuration#requests-in-flight).

A server also opens its port before it migrates now. Until it's ready, `/healthz` answers `200`, `/readyz` answers `503`, and everything else gets `503` with `The server is starting up.` and `Retry-After: 5`. A script that waited for the port to open and then called the API may now get that `503` first. Wait for [`tachyon health`](/cli/tachyon-health) to pass, or for `/readyz` to answer `200`, instead. See [While it migrates](#while-it-migrates).

The admin retries a `GET` once when a `503` asks it to wait five seconds or less, so editors rarely see either. Your own scripts should honor `Retry-After` on `429` and `503`.

### Point your balancer at `/readyz`

`/healthz` and `/readyz` are new, for `GET` and `HEAD`, with no token, no rate limit and no cap. `/healthz` answers `200` while the process is up; `/readyz` answers `200` only when the server can do its work. See [Health probes](/reference/http-api#health-probes).

- **Kubernetes:** point `livenessProbe` at `/healthz` and `readinessProbe` at `/readyz`, as in [Run it on Kubernetes](/deploy/docker#run-it-on-kubernetes).
- **Behind any balancer,** set [`shutdown_delay`](/configuration#server) to 5 or 10 seconds, so a stopping server turns `/readyz` to `draining` and keeps serving while the balancer moves away. The default, `"0s"`, stops as before.
- **The image checks its own health.** Its `HEALTHCHECK` runs `tachyon health --live` every 10 seconds, with a 30-second start period, so `docker ps` shows it healthy. It checks liveness on purpose: Swarm, ECS and autoheal replace an unhealthy container, and a readiness check there would kill a server in the middle of a long migration. Where readiness is its own setting, such as Compose's `depends_on` with `condition: service_healthy`, use `tachyon health` without `--live`. See [Check its health](/deploy/docker#check-its-health).
- **Count two more connections per server.** The readiness check keeps one connection to Postgres outside the pool, as the schema listener does, so each server uses its `database_pool` plus two. Add that up across your servers and keep it under `max_connections`.

### There's no going back without the backup

A v0.7.0 binary refuses to start against a database v0.8.0 has migrated, as every release before it would. During a rollout, a v0.7.0 server that restarts stays down, and v0.7.0 commands that use the database fail. `content push` and `content pull` go over HTTP, so they aren't affected. Rolling back to v0.7.0 means restoring the backup you took first.

The new [`tachyon users`](/cli/tachyon-users) command is stricter still: it runs only when the database's migrations match its own exactly, so run the same version as the server.

### SVGs on a bucket are stored again

If your storage has a `public_url`, visitors fetch files straight from the bucket, and the bucket answers with the headers a file was stored with. v0.7.0 stored a cleaned SVG to open inline, so its bucket link showed it as a page on the bucket's host. v0.8.0 stores new uploads of every type the file route sandboxes as downloads, SVG included, and a background job stores the SVGs already there again. An `<img>` ignores this, so SVGs in pages still show. See [Public buckets](/storage#public-buckets).

- **It needs a server with `workers` above 0.** Until the job reaches a file, that file's bucket link still opens inline.
- **It's cheap.** Raster images, audio, video and PDFs are never touched. Each other live file costs one ranged read of a single byte, and each SVG that needs it one download and one upload.
- **In a rolling upgrade, set `workers = 0` on the v0.7.0 servers** before the first v0.8.0 server starts. A v0.7.0 worker that picks the job up passes every SVG by, as v0.7.0 always did, and marks the job finished, and nothing queues it again.
- **A local storage's folder you serve yourself** at its `public_url`, with nginx or similar, gets its headers from that server, not from TachyonCMS. Send `Content-Disposition: attachment` for `.svg`, `.html` and `.xml` there.

### Finish rolling out before anyone edits

Servers on two versions behind one balancer disagree about more than the database. While both run:

- v0.7.0 has no `/healthz` or `/readyz`, so a balancer that checks `/readyz` marks every v0.7.0 server down. Switch the check on once every server runs v0.8.0.
- v0.7.0 has no lock routes and ignores `Tachyon-If-Not-Locked`. An editor whose requests reach a v0.7.0 server can save over someone else's lock, and the admin can't take a lock there at all.
- v0.7.0 servers count no rate limits and have no in-flight cap.
- A v0.7.0 worker that sweeps finished jobs still deletes failed ones after 30 days, where v0.8.0 keeps them for 90.

So upgrade every server, then let people back into the admin.

### New settings

All optional, all with defaults. A v0.7.0 server stops on any of them in `tachyon.toml` as an unknown key, and on their `TACHYON_` variables too, so add them only after every server runs v0.8.0.

| Setting | Default | What it does |
|---|---|---|
| [`[limits] anonymous_writes`](/configuration#limits) | `"20/min"` | Writes per address from callers who aren't signed in: `"N/min"`, `"N/hour"` or `"off"`. |
| `[limits] credential_failures` | `"30/min"` | Bad credentials per address, in the same form. |
| [`[limits] max_in_flight`](/configuration#requests-in-flight) | `512` | Requests one server works on at once; `0` for no cap. |
| `[limits] anonymous_in_flight` | `384` | Of those, the most from callers who aren't signed in; `0` for no cap, and never more than `max_in_flight`. |
| [`[limits] send_timeout`](/configuration#slow-clients-and-connections) | `"60s"` | How long a client may read nothing of an answer before it's cut off, `5s` to `1h`. |
| [`[server] shutdown_delay`](/configuration#server) | `"0s"` | How long a stopping server keeps serving with `/readyz` failing, up to `5m`. |
| [`[jobs] keep_finished_days`](/configuration#jobs) | `30` | Days a done or canceled job is kept, 1 to 3650. |
| `[jobs] keep_failed_days` | `90` | Days a failed job is kept, 1 to 3650. |
| [`[trash] empty_after_days`](/configuration#trash) | `0` | Days a trashed document waits before the hourly sweep deletes it for good, up to 36500; `0` never does. |

The bare `TACHYON_SERVER`, the address the client commands use, is still theirs and isn't read as `[server]`.

### Failed jobs are kept longer, and the Trash can empty itself

v0.7.0 deleted every finished job after 30 days, failed ones included, so a failure could be gone before anyone looked. Now done and canceled jobs go after `keep_finished_days` (30) and failed ones after `keep_failed_days` (90). Expect a few more rows in `jobs`. [Tools › Jobs](/admin/tools-jobs) lists them.

`[trash] empty_after_days` is off. If you turn it on, nothing happens at startup, but the next hourly sweep deletes for good everything already in the trash longer than the limit. See [Empty it automatically](/trash#empty-it-automatically).

### Secrets can come from files

Any `TACHYON_*` setting can now come from a file named by `TACHYON_*_FILE`, which is how Docker and Kubernetes hand secrets over: `TACHYON_DATABASE_URL_FILE=/run/secrets/database_url`. The storage credentials and the client's `TACHYON_API_KEY` take it too. Set one form, not both. A v0.7.0 server doesn't read `_FILE` variables, so switch to them after the rollout. See [Secrets from files](/configuration#secrets-from-files).

### Slow clients and HTTP/1.1

The server used to speak HTTP/2 without TLS (h2c) on its plain port as well. It speaks HTTP/1.1 only now, so a proxy with an `h2c://` upstream has to switch to `http://`. A client that reads nothing of an answer for `send_timeout` (60 seconds) is cut off; a slow download that keeps moving isn't. A request's headers must arrive within 30 seconds, and a connection idle that long between requests closes. See [Slow clients and connections](/configuration#slow-clients-and-connections).

**Live preview pages** on `@tachyoncms/live-preview` 0.2.0 wait and retry on `429` and `503` instead of passing them to `onError`, and `LivePreviewError` gains `retryAfter`. See [the package reference](/reference/packages/live-preview#errors).

### Backups and the counts table

`pg_dump` copies an unlogged table's rows by default, so a backup carries the rate limits' counts with it. They're stale within a minute or two, and harmless. Add `--no-unlogged-table-data` to leave them out. See [Back up the database](/backup-and-restore#back-up-the-database).

### A database across a network

When `database_url` points at Postgres on another machine without `sslmode=verify-full` or `verify-ca`, the server now logs a warning at startup that begins `database_url reaches Postgres at`. Nothing else changes, and it still connects. To clear it, add `sslmode=verify-full` to the URL, and `sslrootcert` if a private CA signed the database's certificate. Check that the server still starts before you roll it out: a certificate that doesn't name the host you connect to fails `verify-full`. See [`database_url`](/configuration#database_url).

### Smaller changes

- **A server with no database address** now says `no database address: set TACHYON_DATABASE_URL (or TACHYON_DATABASE_URL_FILE), or database_url in the config file, to a URL such as postgres://tachyon:secret@localhost:5432/tachyon`, where it said ``missing field `database_url` ``. An empty `database_url` gets the same message.
- **Several servers on one database:** a write that reached a server before it heard of a schema change made on another one used to get `409 This collection's fields just changed.` The server now catches up and runs it again, so it lands. Uploads, multipart bodies and user, auth and admin routes still get the `409` once and land when sent again. A collection or global made on one server is found on the others straight away, preview tokens for it included. See [With several servers](/content-types#with-several-servers).
- **`POST /api/auth/logout` with an API key** answers `403` with `Sign out from a signed-in session, not with an API key.`, where it said `401 Sign in first.` A key never had a session to end, so only the answer is new. A script that read that `401` as a bad key should stop calling logout with one.
- **`GET /api/admin/jobs/{id}`** answers any job to whoever manages users, in the [jobs list's row shape](/reference/http-api/jobs#one-job). Someone who only edits schemas still polls schema jobs in their old shape, `result` included, and gets `404` for any other job.
- **In a failed job's `error.problem`,** `hiddenErrors` is `true` when errors on fields you can't read were left out, and absent otherwise. It's never a count.
- **List and single reads carry `_scheduled`** while a publish or unpublish is pending, for callers who may read the draft. A script that hashes or compares whole answers will see it. See [Scheduling](/scheduling).
- **Document locks are opt-in for scripts.** The lock routes are new, and a write refuses with `423` and `"code": "locked"` only when it sends `Tachyon-If-Not-Locked: true`. Without the header, every status and body is as it was. Lock tokens start with `tck_`; share links keep `tcl_`. See the [documents API](/reference/http-api/documents).
- **A trash restore from a collection with drafts,** refused only because links point at documents that are gone, now carries `"code": "missing-link"`, as it always did without drafts.
- **`GET /api/admin/collections`** carries `trashEmptyAfterDays` when `[trash] empty_after_days` is above 0.
- **List cursors made by v0.5.0** still work.
- **`tachyon users`** is new: [recover a locked-out Admin](/recovery) from the host, without SQL.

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
- **List cursors** remember their sort. Sending one back with another sort, or the same one reversed, is a `400`. Cursors from v0.5.0 still work, in v0.8.0 too.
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
