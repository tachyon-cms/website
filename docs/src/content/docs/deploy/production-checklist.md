---
title: Production checklist
description: What to settle before anyone else uses a TachyonCMS server, in one place, from HTTPS and public_url to the pool size, secrets and backups.
---

[Deploy with Docker](/deploy/docker) and [Deploy as a binary](/deploy/binary) get a server running. This page is what to check before other people use it. Each item links to the page that covers it in full.

:::caution[Pre-alpha: keep it off public networks]
v0.6.0 hasn't had an outside security review, and the next release can still change what an answer looks like. Run it on a private network, behind a VPN, or for staging. [The security model](/security-model) says what TachyonCMS protects and what's left to you.
:::

## Before it starts

- **Pin the release.** Use the `v0.6.0` image tag, or the v0.6.0 archive, not a moving tag, so a restart can't upgrade you by surprise.
- **Verify it.** Check the image's signature, or the archive against the signed checksums, as in [Verify the image](/deploy/docker#verify-the-image) or [Download and verify](/deploy/binary#download-and-verify).
- **Finish setup first.** Until the first Admin exists, only someone with the one-time setup token can become it, and the token is in the server's log. Anyone who can read your logs can use it, so create the account before you open the server to anyone else, through the [setup wizard](/admin/setup-wizard) or [with `curl`](/install#create-the-first-admin). Lost the log line? Run [`tachyon setup-token`](/cli/tachyon-setup-token) on the host.

## HTTPS and the address people use

- **Put a TLS-terminating proxy in front.** TachyonCMS serves plain HTTP, and browsers only send the session cookie over HTTPS, `localhost` aside. Caddy, nginx or a load balancer all work. [Put HTTPS in front](/deploy/docker#put-https-in-front) has a Compose file with Caddy.
- **Set `public_url` to the HTTPS address,** exactly as it appears in the browser, such as `https://cms.example.com`. Browser sign-ins only accept changes from it, and the admin signs in only there. It's required as soon as the server listens beyond loopback. See [`public_url`](/configuration#public_url).
- **List other sites that send changes** with a session cookie, such as a preview front end on another origin, in [`allowed_origins`](/configuration#auth). Leave it empty if there are none.
- **Name the proxy in `trusted_proxies`.** The password lockout and the [rate limits](/configuration#limits) count per client address. Without this, every visitor arrives from the proxy, one person's wrong passwords lock everyone out, and everyone shares one anonymous-write allowance. List the proxy and nothing else, and set [`client_ip_header`](/configuration#client_ip_header) if it names the client in a header other than `X-Forwarded-For`. See [`trusted_proxies`](/configuration#trusted_proxies) for how to check it works.
- **Let the proxy carry uploads.** Raise its request body limit to at least the largest file you accept, 25 MB by default ([`max_file_size`](/configuration#uploads)), since nginx stops at 1 MB unless told otherwise. An upload may take up to 10 minutes (`timeout` under `[uploads]`), so give upload requests a read timeout that long.
- **Leave `/admin/` alone.** Every path under it serves the admin with its own Content-Security-Policy, one per response with a fresh nonce. Don't route `/admin` elsewhere, and don't add a second policy there: one without the nonce blocks the admin's scripts. See [The admin's headers](/security-model#the-admins-headers).
- **Check the rate limits fit.** TachyonCMS allows 20 anonymous writes and 30 bad credentials a minute per client address. With `trusted_proxies` set as above, each visitor has their own count. Without it, they all share one. If a public form or a busy front end posts more than 20 times a minute from one address, raise [`anonymous_writes`](/configuration#limits). Look for `a proxy is forwarding client addresses but isn't in trusted_proxies` in the log after the first day.
- **Check the caps on requests in flight fit your pool.** Each server process works on 512 requests at once, 384 of them from anonymous callers, and refuses the rest with `503 The server is busy.`. A request that needs the database waits for one of [`database_pool`](/configuration#database_pool)'s 10 connections while it holds its slot, so a busy site wants a bigger pool before it wants bigger caps. A slow download holds its slot until it finishes. The defaults are provisional. See [Requests in flight](/configuration#requests-in-flight).
- **Point the proxy at `http://`, not `h2c://`.** The server speaks HTTP/1.1 only and doesn't accept h2c. Proxies use HTTP/1.1 to an upstream by default, so this only matters if you set `h2c://` yourself. See [Slow clients and connections](/configuration#slow-clients-and-connections).
- **Know what cuts off a slow client.** A client that takes none of an answer for `send_timeout`, 60 seconds by default, is closed, and so is one that takes longer than 30 seconds to send its headers or sits idle that long between requests. A buffering proxy still helps with slow readers, since it takes the answer off the server fast.
- **Still rate-limit at the proxy.** The limits are per address and cover writes and bad credentials only. Reads aren't limited, and many addresses together aren't stopped. See [Rate limits](/security-model#rate-limits).

## Where it listens

- **Publish only the proxy.** The binary listens on `127.0.0.1:3000` unless you set [`listen`](/configuration#listen). The Docker image listens on `0.0.0.0:3000` inside its container, so publish only the proxy's ports, as the Caddy Compose file does, or bind the CMS port to `127.0.0.1`.
- **Keep Postgres private.** Only the CMS needs to reach it.
- **Check Postgres's certificate.** If the database is on another machine, add `sslmode=verify-full` to `database_url`. Without it the server logs a warning at startup. See [`database_url`](/configuration#database_url).

## The database

- **Size the pool.** The server keeps up to [`database_pool`](/configuration#database_pool) connections, 10 by default, plus one that listens for schema changes and one that answers the readiness check, both outside the pool. Its job workers, 2 by default, need `3 × workers + 1` of them, and the server won't start with fewer. Add up every server's pool plus two each, and keep the total under Postgres's `max_connections`, with room for your own tools.
- **Use session pooling** if a pooler such as PgBouncer sits in front of Postgres. The server holds per-connection settings and advisory locks that transaction pooling would hand to someone else.
- **Run workers somewhere.** Scheduled publishing, image sizes and large schema changes run on the job workers. With several servers, you can set `workers = 0` on some, but at least one needs workers above 0. See [`[jobs]`](/configuration#jobs).

## Keep it running

- **Pick how long jobs stay listed.** Finished and cancelled jobs go after 30 days, failed ones after 90. If nobody looks at failures that often, raise `keep_failed_days`, up to 3650; if the `jobs` table is growing faster than you like, lower `keep_finished_days`. See [`[jobs]`](/configuration#jobs).
- **Decide whether the trash empties itself.** It doesn't unless you set `empty_after_days`, so deleted documents pile up for as long as nobody deletes them for good. Set a limit that gives editors time to change their minds, such as 30 days. The first sweep after you turn it on deletes everything already past the limit, so look in the trash before you restart. See [`[trash]`](/configuration#trash).

## Health checks

- **Point the balancer's health check at `/readyz`.** It answers 200 when the server can do its work and 503 when it can't, so a server that has lost its database, or is stopping, drops out of rotation. `/healthz` only says the process is up, which suits a restart check and nothing else. See [Health probes](/reference/http-api#health-probes).
- **Set `shutdown_delay` to 5 to 10 seconds** behind a load balancer, so a stopping server keeps serving while the balancer notices `/readyz` has failed. Keep it below your orchestrator's termination grace period. See [`[server]`](/configuration#server).

## Secrets

- **Keep the database password out of Git.** It's in `TACHYON_DATABASE_URL`. Put it in the environment, or in a `.env` file you don't commit, as the Caddy Compose file does with a generated password.
- **Keep secrets in files, not plain environment variables.** `docker inspect` and a process listing show the environment; a file mounted with Docker or Kubernetes secrets doesn't. Point `TACHYON_DATABASE_URL_FILE` at it, and do the same for storage keys and `TACHYON_API_KEY`. See [Secrets from files](/configuration#secrets-from-files).
- **Storage keys come only from the environment,** such as `TACHYON_STORAGE__R2__SECRET_ACCESS_KEY`. One written in `tachyon.toml` stops the server. See [Storage](/storage).
- **Keep `temp_dir` private to the server.** Uploads wait there while they're checked, so it must be writable by the server's user alone. See [`[uploads]`](/configuration#uploads).
- **Give scripts API keys, not passwords,** each scoped to what it needs. See [API keys](/api-keys).
- **Leave `allow_id_on_create` off** unless you're moving content between servers. When it's on, anyone who may create, visitors included wherever a create rule is public, can pick a document's ID. See [`allow_id_on_create`](/configuration#allow_id_on_create).

## Outbound

- **The breach check calls out.** New passwords are checked against the Have I Been Pwned range API at `https://api.pwnedpasswords.com`, which sees only the first five characters of the password's SHA-1 hash. Allow outbound HTTPS to it. On a server with no internet access, set `breach_check = false`, or point `breach_check_url` at a mirror. See [`[auth]`](/configuration#auth).

## Uploads

- **Keep uploads off the container's own disk.** In Docker, mount a volume on `/home/nonroot/uploads`, or send files to a bucket. See [Run it with Postgres](/deploy/docker#run-it-with-postgres) and [Storage](/storage).
- **Set bucket rules.** Keep buckets private unless their collection is public, and set a size limit for client uploads on S3 and Azure. See [Bucket rules to set](/storage#bucket-rules-to-set).

## Keep it running

- **Back up the database and the uploads together,** and try a restore before you need one. See [Backup and restore](/backup-and-restore).
- **Collect the logs.** The server writes JSON to stderr, one event per line, and every error carries a `requestId` that matches a log line. See [Logs](/configuration#logs).
- **Plan upgrades.** Security fixes land in the next 0.x release, with no backports, so run the latest. Read the entry for each release in [Upgrading between versions](/upgrading) before you move.
