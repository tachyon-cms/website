---
title: Configuration
description: "Every TachyonCMS v0.7.0 setting, in tachyon.toml or as TACHYON_ environment variables, including the [jobs], [trash], [uploads], [storage] and [live_preview] sections."
---

TachyonCMS reads its settings from three places, each overriding the one before:

1. Built-in defaults.
2. `tachyon.toml` in the working directory, if it exists. Point at another file with `--config path/to/file.toml`; a file named that way has to exist, or `tachyon` stops with its path.
3. Environment variables starting with `TACHYON_`.

The only setting without a default is `database_url`.

A top-level key TachyonCMS doesn't know, such as a misspelt `publc_url`, stops `tachyon` at startup instead of being ignored. That goes for every command, since `serve`, `migrate` and `schema` read the same config:

```text
Error: unknown key `publc_url` in tachyon.toml; the top-level keys are database_url, database_pool, listen, public_url, trusted_proxies, client_ip_header, allow_id_on_create, auth, jobs, uploads, trash, storage, live_preview, limits, server
```

Environment variables aren't checked this way, so a `TACHYON_` variable that isn't a setting is left alone. v0.3.0's list leaves out `allow_id_on_create` and `live_preview`.

## A complete file

This is `tachyon.example.toml` from the repository. The `[auth]` values are the defaults; `database_url` is a sample, since it has no default, and `breach_check_url` is left out ([see below](#auth)):

```toml
# Copy to tachyon.toml. Every setting can also come from the environment:
# TACHYON_LISTEN, TACHYON_PUBLIC_URL, TACHYON_AUTH__SESSION_IDLE and so on.

database_url = "postgres://tachyon:tachyon@127.0.0.1:54329/tachyon"
listen = "127.0.0.1:3000"

# Where browsers reach the admin and API. Required when listening beyond this machine.
# public_url = "https://cms.example.com"

[auth]
session_idle = "7d"         # signed out after this long without use
session_absolute = "30d"    # and after this long whatever happens
lockout_attempts = 5        # wrong passwords within the window...
lockout_window = "15m"
lockout_duration = "15m"    # ...lock the account for this long
argon2_memory_kib = 19456   # password hashing memory (OWASP baseline)
breach_check = true         # refuse passwords known from data breaches
allowed_origins = []        # other sites allowed to send cookie-signed changes
```

## Environment variables

Each setting has a variable: `TACHYON_` plus the name in capitals. Settings under `[auth]` use a double underscore, so `breach_check` becomes `TACHYON_AUTH__BREACH_CHECK`. Lists take TOML syntax:

```sh
TACHYON_AUTH__ALLOWED_ORIGINS='["https://www.example.com"]'
```

### Secrets from files

A value you'd rather not leave in the environment can come from a file. Set the variable's name with `_FILE` on the end, and give it a path. The file's contents are the value, minus one trailing newline (`\n` or `\r\n`); any other whitespace stays. Set the plain variable or the `_FILE` one, not both: with both, the server stops and names both.

```sh
TACHYON_DATABASE_URL_FILE=/run/secrets/database_url
TACHYON_LIVE_PREVIEW__SITE_URL_FILE=/run/secrets/preview_site_url
```

A file that's missing, unreadable, empty, a folder or not UTF-8 stops startup too. The error names the path and never quotes what's in the file. `tachyon serve` reads a `_FILE` variable only when it matches a setting, so one that doesn't is ignored, like a misspelt plain variable. Storage keys take the same form: `TACHYON_STORAGE__R2__SECRET_ACCESS_KEY_FILE`, and the Azure identity variables such as `AZURE_CLIENT_ID_FILE`. So does the command-line client's `TACHYON_API_KEY`, as `TACHYON_API_KEY_FILE`. [Docker](/deploy/docker#keep-the-password-in-a-secret) has a worked example.

## Top-level settings

### `database_url`

The Postgres connection string. Required.

| | |
|---|---|
| Variable | `TACHYON_DATABASE_URL` |
| Default | none |

Without it, the server stops at startup:

```text
Error: no database address: set TACHYON_DATABASE_URL (or TACHYON_DATABASE_URL_FILE), or database_url in the config file, to a URL such as postgres://tachyon:secret@localhost:5432/tachyon
```

`tachyon serve` sets `statement_timeout` to 35 seconds on its connections, so Postgres cancels a query a little after its request has given up at 30. Schema changes, index builds and migrations lift the limit for themselves. If a connection pooler such as PgBouncer sits in front of Postgres, use session pooling: the server sets per-connection limits and holds advisory locks for index builds, and transaction pooling would hand those to someone else.

If Postgres runs on another machine, add `sslmode=verify-full` to the URL:

```toml
database_url = "postgres://tachyon:secret@db.example.com:5432/tachyon?sslmode=verify-full"
```

Without an `sslmode`, the connection uses `prefer`, which falls back to plain text when the server doesn't offer TLS. `require` encrypts but takes any certificate. Either way, anyone on the network between can read or change what's sent, and that includes password hashes and token hashes. `verify-full` checks the certificate and the host name; `verify-ca` checks the certificate only. The server trusts the public certificate authorities built into it, not the machine's own store, so a database whose certificate comes from a private CA, as many hosted ones do, needs that CA named with `sslrootcert=/path/to/ca.pem` in the URL. `PGSSLMODE` and `PGSSLROOTCERT` work too.

When `database_url` names a host across a network and asks for neither `verify-full` nor `verify-ca`, `tachyon serve` logs a warning at startup, after `listening`, and carries on:

```text
database_url reaches Postgres at db.example.com without checking its certificate, so anyone on the network between can read or change what's sent, password hashes and tokens included; add sslmode=verify-full to it
```

It stays quiet for `localhost`, loopback, private and link-local addresses, a Unix socket, and a one-word host name such as a container's `postgres`. Any name with a dot in it counts as across a network, so `db.internal` gets the warning.

### `database_pool`

New in v0.3.0. The most Postgres connections the server keeps open, from 3 to 1000. Two more, outside the pool: one listens for schema changes made by other servers, and one answers `/readyz`, which the server opens at the first readiness check and keeps. Count both when you add up what Postgres has to hold: every server's pool plus two each. v0.2.0 has no `database_pool`, and stops on it as an unknown key.

| | |
|---|---|
| Variable | `TACHYON_DATABASE_POOL` |
| Default | `10` |

A schema change that builds a unique index holds two connections while requests need a third, so fewer than 3 stops every command:

```text
Error: database_pool is 2; the server needs at least 3 connections
```

`tachyon serve` runs job workers too, new in v0.3.0 as well. There are 2 unless you set `workers` under `[jobs]` (`TACHYON_JOBS__WORKERS`), from 0 to 16; `0` runs none. v0.2.0 has no `[jobs]` section and stops on one as an unknown key, and in v0.3.0 more than 16 stops `serve` with ``Error: jobs.workers is 17; it can be at most 16``. Each worker can hold three connections, and requests need one left over, so the pool needs `3 × workers + 1`. With too few, `serve` stops before it connects and names both ways out:

```text
Error: jobs.workers is 4, but the database pool has 10 connections; each worker can hold three and requests need one, so use at most 3 or raise database_pool to 13
```

What's left after the workers and that one connection goes to [schema saves](/content-types#when-the-server-is-busy), two connections each, and always at least one save at a time.

### `listen`

The address and port to listen on.

| | |
|---|---|
| Variable | `TACHYON_LISTEN` |
| Default | `127.0.0.1:3000` (the Docker image sets `0.0.0.0:3000`) |

### `public_url`

The address people use to reach TachyonCMS, such as `https://cms.example.com`. Browser sign-ins only accept changes coming from this address (see [Sign-in](/sign-in#cookie-signed-changes-and-other-sites)), so set it to exactly what's in the browser's address bar, including behind a reverse proxy.

| | |
|---|---|
| Variable | `TACHYON_PUBLIC_URL` |
| Default | `http://localhost:` plus the `listen` port, when listening on loopback |

It's required when `listen` is anything but a loopback address. Without it the server refuses to start:

```text
Error: set public_url (such as https://cms.example.com) when listening beyond this machine
```

It must be a full `http` or `https` address:

```text
Error: public_url must be a full web address, like https://cms.example.com
```

The [admin](/admin) is at `/admin/` on this address's origin, `https://cms.example.com/admin/` for the one above, and the startup log names it while setup is needed. The admin only signs in on `https` or `localhost`, and saves only from this address or one in `allowed_origins`; [Signing in to the admin](/sign-in#signing-in-to-the-admin) shows what it says otherwise.

### `trusted_proxies`

New in v0.3.0. The reverse proxies, load balancers or CDN in front of TachyonCMS, as a list of addresses or CIDR ranges. v0.2.0 has no `trusted_proxies`, and stops on it as an unknown key.

| | |
|---|---|
| Variable | `TACHYON_TRUSTED_PROXIES` |
| Default | `[]` |

The server counts [wrong passwords](/sign-in#wrong-passwords-and-lockout) per client address, and records it on each session. With the default empty list, the client is whatever opened the connection, and every forwarding header is ignored. That's right when nothing sits in front of the server. Behind a proxy, it means every visitor arrives from the proxy's address and shares one set of limits.

List your proxies, and a connection from one of them is believed when it names the client in [`client_ip_header`](#client_ip_header). A connection from anywhere else is counted against its own address, whatever headers it sends, so nobody can pick their own address by sending a header.

An entry that isn't an address or a range stops the server:

```text
Error: trusted_proxies: `10.0.0.0/33` isn't an address or range; use one like 10.0.0.1 or 10.0.0.0/8
```

### `client_ip_header`

New in v0.3.0. The one header a trusted proxy names the client in. v0.2.0 has no `client_ip_header`, and stops on it as an unknown key.

| | |
|---|---|
| Variable | `TACHYON_CLIENT_IP_HEADER` |
| Default | `x-forwarded-for` |

It's one of `x-forwarded-for`, `forwarded`, `x-real-ip`, `cf-connecting-ip`, `true-client-ip` or `fly-client-ip`. Any other stops the server:

```text
Error: client_ip_header: `x-client-ip` isn't one the server reads; use one of x-forwarded-for, forwarded, x-real-ip, cf-connecting-ip, true-client-ip, fly-client-ip
```

The header is read only when the connection comes from a trusted proxy. `x-forwarded-for` and `forwarded` are lists that each proxy adds to, and a client can start one off with any address it likes. So the server reads the list from the right, where your nearest proxy wrote, skips each address in `trusted_proxies`, and takes the first one that isn't. The other headers hold one address. A header that's missing or doesn't parse leaves the last trusted proxy's address as the client, never an address the client chose.

With nginx on the same machine adding to `x-forwarded-for` (`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`), trust the loopback addresses:

```toml
trusted_proxies = ["127.0.0.1", "::1"]
```

Behind Cloudflare, with that same nginx passing Cloudflare's `CF-Connecting-IP` header through, read that header instead:

```toml
trusted_proxies = ["127.0.0.1", "::1"]
client_ip_header = "cf-connecting-ip"
```

Do this only when your server accepts connections from Cloudflare alone. If people can reach nginx directly, they can send their own `CF-Connecting-IP`, and nginx passes it on.

To check the setting, sign in through the proxy and [list your sessions](/reference/http-api/auth#get-apiauthsessions). The current session's `ip` should be your own address, not the proxy's.

### `allow_id_on_create`

New in v0.4.0. Whether a create may choose its document's ID, so content keeps its IDs, and every link between documents, when you [move it from one server to another](/content-files#between-servers).

| | |
|---|---|
| Variable | `TACHYON_ALLOW_ID_ON_CREATE` |
| Default | `false` |

When it's on, a `POST /api/{collection}` or `POST /api/users` that sends a UUID `id` keeps it. When it's off, a sent `id` is ignored. An ID that's taken, by a live document, one in the trash or a deleted one, is a `409`.

## `[auth]`

Durations are a whole number and a unit: `s`, `m`, `h` or `d`, such as `15m` or `7d`. A duration the server can't read stops it at startup and names the setting:

```text
Error: auth.session_idle: `soon` isn't a duration; use a number and s, m, h or d, like 15m or 7d
```

A duration can be at most `3650d`, in any unit. A longer one stops the server: ``Error: auth.session_idle: `3651d` is too long; it can be at most 3650d``.

| Setting | Default | Does |
|---|---|---|
| `session_idle` | `7d` | Ends a session after this long without use. |
| `session_absolute` | `30d` | Ends a session after this long, however much it's used. |
| `lockout_attempts` | `5` | Wrong passwords within `lockout_window` that lock an account. From one address; 10 times as many from all addresses lock it for everyone, and 20 times as many from one address on any accounts get that address a `429`. See [Wrong passwords and lockout](/sign-in#wrong-passwords-and-lockout). |
| `lockout_window` | `15m` | The window for counting wrong passwords. Keep it no longer than `lockout_duration`. If it's longer, the wrong passwords before a lock still count when the lock ends, so one more locks the account again. |
| `lockout_duration` | `15m` | How long a locked account stays locked. Also how long an address over its limit gets the `429`. |
| `argon2_memory_kib` | `19456` | Memory for each Argon2id password hash, in KiB. Time cost 2 and parallelism 1 are fixed. |
| `breach_check` | `true` | Refuse passwords known from data breaches, using the Have I Been Pwned range API. |
| `breach_check_url` | `https://api.pwnedpasswords.com` | Where the breach check sends its range queries. |
| `allowed_origins` | `[]` | Other sites, besides `public_url`, allowed to send changes signed by the session cookie. |

Turn `breach_check` off on a server with no internet access. Otherwise, if the service can't be reached within 2 seconds, the password is accepted and a warning is logged.

`allowed_origins` is for a front end on another origin that signs people in with the session cookie, such as `https://www.example.com` talking to `https://cms.example.com`. Front ends that send bearer tokens or API keys don't need it.

Working on the admin itself? `npm --prefix admin run dev` serves it with live reload at `http://localhost:5173/admin/` and passes `/api` through to the server on port 3000. Saves from there come from Vite's origin, so allow it on your development server:

```toml
[auth]
allowed_origins = ["http://localhost:5173"]
```

`tachyon serve` also stops at startup, naming the setting, on three mistakes that would otherwise only show up later:

- An `allowed_origins` entry that isn't an origin. Each one is an `http` or `https` address with a host and, if needed, a port, and nothing else: no user or password, path, query or fragment. `www.example.com` and `https://www.example.com/admin` are refused, `https://www.example.com` is fine. One that isn't an origin could never match a browser's `Origin` header. Wildcards aren't supported, so a `*` in an origin, as in `https://*.example.com`, is refused too: list each origin.
- `lockout_attempts` below 1, which would lock an account on its first wrong password.
- `session_absolute` shorter than `session_idle`, which would make the idle limit meaningless.

```text
Error: auth.allowed_origins: `www.example.com` isn't an origin; use a scheme and host, like https://www.example.com
```

## `[jobs]`

New in v0.3.0. Workers inside `tachyon serve` run [scheduled publishing](/scheduling), [large schema changes](/content-types#large-changes-run-as-a-job) and [image sizes](/uploads#sizes). v0.2.0 has no `[jobs]` section, and stops on one as an unknown key.

| Setting | Default | Does |
|---|---|---|
| `workers` | `2` | How many workers this server runs. `0` runs none, leaving jobs to other servers on the same database. |
| `keep_finished_days` | `30` | How long jobs that finished or were canceled stay listed, from 1 to 3650 days. |
| `keep_failed_days` | `90` | How long failed jobs stay listed, from 1 to 3650 days. |

```toml
[jobs]
workers = 3
keep_finished_days = 14
keep_failed_days = 180
```

The variable is `TACHYON_JOBS__WORKERS`. The count can be at most 16, but the pool decides the real limit: each worker can hold three connections, so 3 is the most the default pool of 10 starts. [`database_pool`](#database_pool) has the arithmetic and the error a count that doesn't fit gets.

Failed jobs get the longer default so a failure is still there when you get round to it. The variables are `TACHYON_JOBS__KEEP_FINISHED_DAYS` and `TACHYON_JOBS__KEEP_FAILED_DAYS`. A value outside 1 to 3650 stops `tachyon serve` with ``Error: jobs.keep_failed_days is 0; it has to be between 1 and 3650 days``. The workers clear old jobs away as they go, so a server running with `workers = 0` leaves them be. A failed file cleanup that still has files to remove is kept however old it is.

An unknown key under `[jobs]`, such as `wokers`, stops every command, as one under `[auth]` does.

## `[trash]`

The [trash](/trash) keeps a deleted document until someone deletes it for good. Set a limit and the server does it for you.

| Setting | Default | Does |
|---|---|---|
| `empty_after_days` | `0` | Delete a document for good once it has been in the trash this many days. `0` never does. At most 36500. |

```toml
[trash]
empty_after_days = 30
```

The variable is `TACHYON_TRASH__EMPTY_AFTER_DAYS`. Nothing is deleted at startup, but the next hourly sweep after you turn this on deletes everything already past the limit, however long it has been there. If the trash holds documents from last year and you set 30, they all go within the hour, and there's no undo. A number above 36500 stops `tachyon serve` with ``Error: trash.empty_after_days is 36501; it can be at most 36500 days``. [The trash](/trash#empty-it-automatically) explains what the sweep keeps.

An unknown key under `[trash]` stops every command, as one under `[auth]` does.

## `[server]`

How the server stops. It has one setting.

| Setting | Default | Does |
|---|---|---|
| `shutdown_delay` | `"0s"` | How long a stopping server keeps serving after `/readyz` turns `503`. A number and `s`, `m`, `h` or `d`, up to `5m`. |

```toml
[server]
shutdown_delay = "10s"
```

The variable is `TACHYON_SERVER__SHUTDOWN_DELAY`, with the double underscore. The bare `TACHYON_SERVER` is the command-line client's server address and has nothing to do with this.

On `SIGTERM` or Ctrl+C the server turns [`/readyz`](/reference/http-api#health-probes) to `503` with `draining`, waits this long while it keeps answering requests, then shuts down gracefully, finishing the requests in flight. A second signal during the wait ends it at once. With the default, `0s`, it starts shutting down straight away.

Behind a load balancer, set 5 to 10 seconds: enough for its health checks to see the `503` and stop sending traffic. Keep it below your orchestrator's termination grace period, such as Kubernetes's `terminationGracePeriodSeconds`, or the orchestrator kills the server before the delay is over. A value that isn't a duration, or is longer than `5m`, stops startup with an error that names `server.shutdown_delay`.

An unknown key under `[server]` stops every command, as under `[auth]` does.

## `[limits]`

How fast one client address may write or guess before the server says wait, and how many requests the server works on at once. All four are on by default. The two rates count per client address, so one noisy visitor doesn't slow anyone else. The two caps count every request the process is handling, whoever sent it. A fifth setting, `send_timeout`, cuts off a client that stops reading; see [Slow clients and connections](#slow-clients-and-connections).

| Setting | Default | Counts |
|---|---|---|
| `anonymous_writes` | `"20/min"` | Writes (`POST`, `PUT`, `PATCH`, `DELETE` under `/api/`) from someone who isn't signed in, such as a public form. Sign-in, sign-out and first-time setup are never counted here. |
| `credential_failures` | `"30/min"` | Requests that present a credential the server can't match: a wrong bearer token, API key, preview token, share link or session token, a malformed `Authorization` header, a first-time setup with a missing or wrong setup token, and a setup attempt after setup is done. |
| `max_in_flight` | `512` | Requests this server process works on at once, from anyone. |
| `anonymous_in_flight` | `384` | Of those, the most that may come from callers who aren't signed in. At most `max_in_flight`. |

A rate is `N/min` or `N/hour`, with `N` a whole number of at least 1, or `"off"` for no limit. Anything else stops the server at startup, naming the setting:

```text
Error: limits.anonymous_writes: `20 per minute` isn't a rate; use N/min or N/hour with N at least 1, or off
```

```toml
[limits]
anonymous_writes = "60/min"
credential_failures = "30/min"
```

The variables are `TACHYON_LIMITS__ANONYMOUS_WRITES`, `TACHYON_LIMITS__CREDENTIAL_FAILURES`, `TACHYON_LIMITS__MAX_IN_FLIGHT` and `TACHYON_LIMITS__ANONYMOUS_IN_FLIGHT`, with the double underscore. `send_timeout` is `TACHYON_LIMITS__SEND_TIMEOUT`. Counts are shared by every server on the same database, so two servers behind a balancer hold one limit between them, not two. An unknown key under `[limits]` stops every command, as under `[auth]` does.

### Requests in flight

A flood of slow requests, or a crowd of anonymous ones, can tie up every worker and every database connection until the people signed in can't get an answer. The two caps stop that. Past a cap, a request is refused straight away with `503`, never queued; see [Errors](/reference/errors#too-many-requests-at-once).

- `max_in_flight` counts every request this process is handling. `anonymous_in_flight` counts the ones from callers who aren't signed in, and sits inside the first. With the defaults, 128 slots are always left for signed-in callers.
- `0` turns a cap off. `anonymous_in_flight` larger than `max_in_flight` stops the server at startup, unless `max_in_flight` is `0`:

```text
Error: limits.anonymous_in_flight is 600; it must be at most max_in_flight (512), or 0 for off
```

- The caps are per process, not shared through the database like the rates. Two servers behind a balancer hold 512 each.
- `/healthz` and `/readyz` ignore both caps, so a probe still gets its answer from a full server.
- A request keeps its slot until the last byte of its response has gone out, or the client has gone. A slow download holds its slot the whole time it takes, so a few hundred readers on slow connections can fill a cap with nothing else going on. A request that times out, panics or hangs up gives its slot back.
- A client the rate limit has already refused hears its `429` and its real `Retry-After`, not a busy `503`.

Both defaults are provisional. We haven't measured them under sustained load yet, and they may change. If you see `503 The server is busy.` in normal traffic, raise them, and check [the pool](#sizing-the-caps-and-the-pool) first.

#### Sizing the caps and the pool

A request in flight isn't a database connection. The pool holds [`database_pool`](#database_pool) connections (10 by default) and a request that needs the database waits for one, so with the default caps far more requests can be in flight than there are connections. A request waiting for a connection still holds its slot, and one that waits long enough runs into the 30-second request limit.

So the caps and the pool belong together. A bigger `max_in_flight` with the same pool only lengthens the queue. If requests are slow because they wait for the database, raise `database_pool` (and Postgres's `max_connections` with it), not the caps. If the server is refusing requests while the database sits idle, look for slow downloads holding slots: there, raising the caps is the fix.

### Slow clients and connections

A client that opens a download and then stops reading would hold one of those request slots for good. `send_timeout` prevents that. Once the server has an answer to send, a client that takes none of it for this long is cut off, and its slot comes back.

```toml
[limits]
send_timeout = "60s"
```

- The default is `"60s"`. It takes a number and `s`, `m` or `h`, from `5s` to `1h`. Anything outside that stops the server at startup, like this:

```text
Error: limits.send_timeout is 4s; it must be between 5s and 1h
```
- It counts a stall, not the total time. A download that keeps moving at any normal speed is never cut off, however long it takes.
- A cut-off client also can't hold up a graceful shutdown.
- A client that takes just one segment inside every `send_timeout` can still keep its slot. `anonymous_in_flight` bounds how many of those there can be.

Two timers aren't settings. A connection gets 30 seconds to send each request's headers, and one that sits idle between requests for 30 seconds is closed.

The server speaks HTTP/1.1 only. It doesn't accept h2c, which is HTTP/2 without TLS, because a stalled reader can't be told apart there. A browser never spoke h2c to it, and proxies talk HTTP/1.1 to an upstream by default. If you set a proxy's upstream to `h2c://`, change it to `http://`.

### Who counts as the same client

The server counts per client address, chosen as [`trusted_proxies`](#trusted_proxies) and [`client_ip_header`](#client_ip_header) describe. An IPv4 address counts alone. An IPv6 address counts with the rest of its /64, because whoever holds one address in a /64 usually holds all of it. Callers who are signed in are never counted by address.

Behind a proxy you haven't listed, every visitor arrives from the proxy's address and shares one limit. When the server sees a refused request from an unlisted peer that sent the `client_ip_header`, it logs this, at most once an hour for each address:

```text
a proxy is forwarding client addresses but isn't in trusted_proxies, so every visitor may share one limit
```

If you see it, list the proxy in `trusted_proxies`.

### When a limit is hit

A refused request gets `429` with `code` `rate_limited` and a `Retry-After` in seconds; see [Errors](/reference/errors#rate-limits). What happens when the server can't reach its counts depends on the rule:

- `anonymous_writes` lets the request through and logs `couldn't reach the rate counts`, at most once a minute. A database outage doesn't also lock visitors out of a form.
- `credential_failures` answers `503` with `Retry-After: 1`. The request had a bad credential anyway, so refusing it costs nothing.

### What isn't limited

The rates never limit reads, and never limit a valid credential of any kind, or anyone signed in. A stale session cookie, which isn't a guess. Limits can't tell one visitor from many behind a shared address, so a school or office network shares one count: raise the limit if that's you. The caps on requests in flight are different: reads and signed-in callers count towards `max_in_flight`.

## `[uploads]`

New in v0.3.0. Limits for [file uploads](/uploads). v0.2.0 stops on an `[uploads]` section as an unknown key.

| Setting | Default | Does |
|---|---|---|
| `max_file_size` | `"25MB"` | The largest file, for collections that set no `filesizeLimit`. `MB` is 1,000,000 bytes, `MiB` 1,048,576. |
| `max_pixels` | `50000000` | The most pixels an image may decode to, all its frames counted. |
| `temp_dir` | `"/var/tmp/tachyon"` | Where uploads wait while they're checked, and size jobs work. Must be the server's own, and writable by nobody else. |
| `timeout` | `"10m"` | How long an upload request may take. Under an hour. |
| `decodes` | `2` | Images decoding at once, each holding up to `max_pixels` in memory. 1 to 64. |
| `job_decodes` | `1` | Of those, the most that size jobs take. Below `decodes`, or 1 when `decodes` is 1. |

```toml
[uploads]
max_file_size = "25MB"
max_pixels = 50_000_000
temp_dir = "/var/tmp/tachyon"
timeout = "10m"
```

The variables are `TACHYON_UPLOADS__MAX_FILE_SIZE`, `TACHYON_UPLOADS__MAX_PIXELS`, `TACHYON_UPLOADS__TEMP_DIR` and `TACHYON_UPLOADS__TIMEOUT`, `TACHYON_UPLOADS__DECODES` and `TACHYON_UPLOADS__JOB_DECODES`. v0.3.0 stops on `decodes` and `job_decodes` as unknown keys. [Storage](/storage#uploads) explains each one and the errors that stop the server.

## `[storage]`

New in v0.3.0. Each `[storage.<name>]` is a place files go: a local folder, or a bucket on S3, Cloudflare R2, MinIO, Azure or Google Cloud Storage. A collection picks one with `upload.storage`; `default` is a local `./uploads` unless you set it.

```toml
[storage.r2]
adapter = "s3"
bucket = "tachyon-media"
endpoint = "https://<account>.r2.cloudflarestorage.com"
public_url = "https://media.tachyoncms.com"
client_uploads = true
signed_downloads = false
```

The settings are `adapter`, `root`, `bucket`, `container`, `account`, `prefix`, `endpoint`, `region`, `public_url`, `client_uploads`, `signed_downloads` and `sign_with_identity`. Each takes a variable named after the storage, such as `TACHYON_STORAGE__R2__BUCKET`. Keys and tokens are never settings: they come only from variables like `TACHYON_STORAGE__R2__ACCESS_KEY_ID` and `TACHYON_STORAGE__R2__SECRET_ACCESS_KEY`, and one written in the file stops the server. [Storage](/storage) covers every setting and adapter.

## `[live_preview]`

New in v0.4.0. Where [live preview](/live-preview) opens your site, and the preview settings every listed collection and global starts from. v0.3.0 stops on the section as an unknown key.

```toml
[live_preview]
site_url = "https://www.example.com"
url = "/blog/{slug}"
collections = ["posts"]
```

`site_url` is your site: each preview template is a path added after it, and its origin is the only one the live preview routes answer CORS for. Without it, the preview routes and share link mints answer `409`. `url` and `breakpoints` are the defaults for what `collections` and `globals` list, and a schema's own `livePreview` wins key by key. [The config reference](/reference/config#live_preview) has every key, its variable and its limits.

## Logs

TachyonCMS writes JSON logs to stderr, one event per line. Set the level with `RUST_LOG`, which defaults to `info`:

```sh
RUST_LOG=warn tachyon serve
```

Every request's ID is in its log lines and in the `x-request-id` response header, and error responses carry it as `requestId`. A request that sends its own `x-request-id` (letters, digits, `-` and `_`, up to 128 characters) keeps it, so you can follow one request from a proxy through to the database.

## Command-line options

`--config` is the only option `tachyon` takes besides `--help` and `--version`:

```text
TachyonCMS server

Usage: tachyon [OPTIONS] <COMMAND>

Commands:
  serve    Run pending migrations, then serve the API
  migrate  Run pending migrations and exit
  schema   Keep collection schemas in a JSON file: export, compare, apply
  help     Print this message or the help of the given subcommand(s)

Options:
      --config <CONFIG>  Config file. Without it, tachyon.toml is read if it exists. Every setting can also come from a TACHYON_* environment variable
  -h, --help             Print help
  -V, --version          Print version
```
