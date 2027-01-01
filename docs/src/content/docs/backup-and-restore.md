---
title: Backup and restore
description: Back up a TachyonCMS server's Postgres database and uploads together, restore them onto a new server, and avoid the version mismatch that stops a restore.
---

Everything TachyonCMS knows lives in two places: one Postgres database, and the storage your uploaded files go to. Back up both, at the same moment, and you can rebuild the server anywhere. Back up only one and a restore comes back broken in a way that's easy to miss: documents whose files answer `404`, or files nothing points at.

## What to back up

| What | Holds | How |
|---|---|---|
| The Postgres database | Content and every past version, schemas, users and roles, sessions, API key hashes, schedules and jobs, folders, and each upload's details | `pg_dump` |
| Uploaded files, on local disk | The files themselves and their image sizes. In the Docker image, `/home/nonroot/uploads`; for the binary, the storage's `root`, `./uploads` unless you set it | A copy of the folder or volume |
| Uploaded files, in a bucket | The same, on S3, R2, MinIO, Azure or Google Cloud | Your provider's own tools, such as bucket versioning or replication |
| Your settings | `tachyon.toml`, and the `TACHYON_` variables, storage keys among them | However you keep the rest of your server's configuration |

With the Caddy Compose file, the `caddy` volume holds only Caddy's certificates. It isn't TachyonCMS state, and Caddy gets new certificates by itself if you leave it out.

There's nothing else. The server keeps no state of its own beyond these, and its temporary folder (`temp_dir`) only holds uploads while they're checked.

The database and the files are one backup, not two. A document points at its file by name, so a missing file only shows when someone asks for it, as a `404`. Take them together, and restore them together.

:::caution[A backup holds every session and key]
Sessions and API keys are in the database, as hashes, so a restored server accepts every session token and key that was live when you took the backup. Keep backups as safe as the database itself. After restoring a backup that might have leaked, have everyone sign in again and rotate your keys.
:::

## Back up the database

`pg_dump` makes a consistent copy while the server keeps running. With either Compose file from [Deploy with Docker](/deploy/docker), the [Run it with Postgres](/deploy/docker#run-it-with-postgres) one or the [Caddy](/deploy/docker#put-https-in-front) one, run it inside the `db` container so its version matches the server's:

```sh run
docker compose exec -T db pg_dump -U tachyon --format=custom tachyon > tachyon.dump
```

For the [binary](/deploy/binary), point it at the same database `TACHYON_DATABASE_URL` names. Its major version must be the same as the Postgres server's, or newer:

```sh
pg_dump --format=custom --file=tachyon.dump "$TACHYON_DATABASE_URL"
```

The custom format is compressed and lets `pg_restore` restore into an empty database, which is what you'll want on a new server.

From v0.8.0 the database has one unlogged table, `rate_counts`, which holds the [rate limits](/configuration#limits)' counts. `pg_dump` copies its rows by default. They're stale within a minute or two and harmless after a restore; add `--no-unlogged-table-data` to leave them out.

## Back up the uploads

On local disk, copy the uploads folder. With either Compose file, the files are in the `uploads` volume. The image has no shell, so a throwaway `busybox` container mounts the CMS's volumes and packs them up, keeping the files' owner, user 65532:

```sh
docker run --rm --volumes-from "$(docker compose ps -q cms)" -v "$PWD:/backup" \
  busybox tar czf /backup/uploads.tar.gz -C /home/nonroot uploads
```

For the binary, archive the storage's `root` the same way, with `tar` or your backup tool.

Changes made between the two copies can leave them out of step. For a pair that matches exactly, stop the CMS for the few seconds both take (`docker compose stop cms`, then `docker compose start cms`). If you can't, take the database first and the files straight after.

Files in a bucket aren't on the server, so this step doesn't touch them. Turn on versioning or replication on the bucket, so a file deleted by mistake can come back, and [Storage](/storage#bucket-rules-to-set) has the lifecycle rules to set alongside.

## Restore onto a new server

Restore into an empty database, before TachyonCMS has ever started on it. `tachyon serve`, `tachyon migrate` and the `tachyon schema` commands run the migrations the moment they connect, and once it has, the database isn't empty any more: `pg_restore` then fails on the tables that are already there.

These steps work with either Compose file from [Deploy with Docker](/deploy/docker), with `tachyon.dump` and `uploads.tar.gz` beside it. Only the last check differs.

1. Set the image to the version the backup came from, the same `ghcr.io/tachyon-cms/tachyoncms` tag the old server ran. See [The version has to match](#the-version-has-to-match).
2. Start Postgres on its own:

   ```sh
   docker compose up -d --wait db
   ```

3. Restore the database. `--single-transaction` makes it all or nothing, and `--no-owner` gives every table to the user you restore as, the one the CMS connects as:

   ```sh
   docker compose exec -T db pg_restore -U tachyon --no-owner --single-transaction \
     --dbname=tachyon < tachyon.dump
   ```

4. Make the CMS container, and with it the `uploads` volume, without starting it. Then unpack the files into the volume:

   ```sh
   docker compose create cms
   docker run --rm --volumes-from "$(docker compose ps -aq cms)" -v "$PWD:/backup" \
     busybox tar xzf /backup/uploads.tar.gz -C /home/nonroot
   ```

5. Start everything:

   ```sh
   docker compose up -d --wait
   curl localhost:3000/api/setup
   ```

   ```json
   {"needed":false,"publicUrl":"http://localhost:3000"}
   ```

   With the Caddy file, port 3000 isn't published, so check through Caddy at your HTTPS address instead, `curl https://cms.example.com/api/setup`. Its answer's `publicUrl` is that address.

`"needed": false` means the accounts came across, so there's no setup wizard: sign in with the same email and password as before. Open an uploaded file to check the files did too.

For the binary, it's the same order: create an empty database, `pg_restore` into it as the role the CMS connects as, with `--no-owner --single-transaction` as in step 3 so that role owns every table, put the uploads back in the storage's `root`, then start `tachyon serve`.

If the new server has a different address, set its `public_url` to match before anyone signs in. See the [production checklist](/deploy/production-checklist).

## The version has to match

Restore onto the version that made the backup, or a newer one. Each release's migrations change the database, and a server refuses to start on a database that has a migration it doesn't know. Start v0.5.0 on a database v0.6.0 has migrated, and it stops at once:

```text
Error: migration 20261207000000 was previously applied but is missing in the resolved migrations
```

Nothing has changed at that point; start the right version instead. A newer version than the backup's is fine: it runs the migrations it needs, as an [upgrade](/upgrading) would.

That's also why a backup is the only way back from an upgrade. `tachyon` has no command that reverses a migration, so to return to the version you ran before, restore the backup you took before upgrading, onto that version.

## A readable copy, as well

[`tachyon content pull`](/content-files#a-backup-in-json) writes every document out as Markdown or JSON, and with `--files` the uploads too. It's handy for keeping content in Git or moving it between servers, but it's not a backup: versions, schedules, the trash, sessions and keys stay on the server, and users come only when you ask, without their passwords.
