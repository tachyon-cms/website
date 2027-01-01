---
title: Configuration keys
description: Every TachyonCMS v0.7.0 setting and environment variable, with its type and default, including the [jobs], [trash], [uploads], [storage] and [live_preview] sections.
---

Every setting, in one table per section. For how settings are loaded and what each one is for, see [Configuration](/configuration).

## Where settings come from

Each source overrides the one before:

1. Built-in defaults.
2. The config file: the one named by `--config`, which has to exist, or else `tachyon.toml` in the working directory, if it exists.
3. Environment variables: `TACHYON_` plus the key in capitals. A key under `[auth]` takes a double underscore: `TACHYON_AUTH__SESSION_IDLE`.

Lists in environment variables use TOML syntax: `TACHYON_AUTH__ALLOWED_ORIGINS='["https://www.example.com"]'`.

Any variable can instead be `TACHYON_` plus the key and `_FILE`, naming a file that holds the value: `TACHYON_DATABASE_URL_FILE=/run/secrets/database_url`. Nested keys work the same way (`TACHYON_LIVE_PREVIEW__SITE_URL_FILE`), and so do the storage credentials and the client's `TACHYON_API_KEY_FILE`. One trailing newline is removed. Set the plain variable or the `_FILE` one, not both; both set, or a file that's missing, unreadable or empty, stops startup. See [Secrets from files](/configuration#secrets-from-files).

## Top-level keys

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `database_url` | `TACHYON_DATABASE_URL` | string | none (required) | Postgres connection string. |
| `listen` | `TACHYON_LISTEN` | `address:port` | `127.0.0.1:3000` | Address and port to serve on. The Docker image sets `0.0.0.0:3000`. |
| `public_url` | `TACHYON_PUBLIC_URL` | `http` or `https` URL | `http://localhost:` plus the `listen` port | The address browsers use. Cookie-signed changes are accepted only from this origin and `allowed_origins`. Required when `listen` isn't a loopback address. |
| `allow_id_on_create` | `TACHYON_ALLOW_ID_ON_CREATE` | boolean | `false` | New in v0.4.0. When on, a create (`POST /api/{collection}` or `POST /api/users`) that sends a UUID `id` keeps it; when off, a sent `id` is ignored. An id that's taken, by a document, one in the trash or a deleted one, is a `409`. See [Content as files](/content-files#between-servers). |

There's also `database_pool` (`TACHYON_DATABASE_POOL`), the most connections in the server's pool: an integer from 3 to 1000, `10` by default. `tachyon serve` needs at least `3 × workers + 1`, `workers` being its job workers. Two more connections sit outside the pool, one for schema changes and one for `/readyz`. See [`database_pool`](/configuration#database_pool).

Two keys say where a client's address comes from, for the [per-address lockout](/sign-in#wrong-passwords-and-lockout) and the address each session records:

- `trusted_proxies` (`TACHYON_TRUSTED_PROXIES`): a list of addresses or CIDR ranges, `[]` by default. Only a connection from one of these has its client read from a header. With none, the connecting address is the client. See [`trusted_proxies`](/configuration#trusted_proxies).
- `client_ip_header` (`TACHYON_CLIENT_IP_HEADER`): the header read, one of `x-forwarded-for` (the default), `forwarded`, `x-real-ip`, `cf-connecting-ip`, `true-client-ip` or `fly-client-ip`. See [`client_ip_header`](/configuration#client_ip_header).

An unknown top-level key in the file stops every command, `serve`, `migrate` and `schema` alike, and lists the keys that exist. `TACHYON_` variables that aren't settings are ignored.

## `[auth]`

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `session_idle` | `TACHYON_AUTH__SESSION_IDLE` | duration | `7d` | A session ends after this long unused. |
| `session_absolute` | `TACHYON_AUTH__SESSION_ABSOLUTE` | duration | `30d` | A session ends this long after sign-in, however much it's used. Also the cookie's `Max-Age`. |
| `lockout_attempts` | `TACHYON_AUTH__LOCKOUT_ATTEMPTS` | integer | `5` | Wrong passwords within `lockout_window` that lock an account, from one address; 10 times as many from all addresses lock it for everyone, and 20 times as many from one address on any accounts get that address a `429`. |
| `lockout_window` | `TACHYON_AUTH__LOCKOUT_WINDOW` | duration | `15m` | The window for counting wrong passwords. Keep it no longer than `lockout_duration`. If it's longer, the wrong passwords before a lock still count when the lock ends, so one more locks the account again. |
| `lockout_duration` | `TACHYON_AUTH__LOCKOUT_DURATION` | duration | `15m` | How long a locked account stays locked, and how long an address over its limit gets the `429`. |
| `argon2_memory_kib` | `TACHYON_AUTH__ARGON2_MEMORY_KIB` | integer, KiB | `19456` | Memory for each Argon2id hash. Time cost 2 and parallelism 1 are fixed. Below 8 the server won't start. |
| `breach_check` | `TACHYON_AUTH__BREACH_CHECK` | boolean | `true` | Refuse new passwords found in data breaches, using the Have I Been Pwned range API. If the service doesn't answer within 2 seconds, the password is accepted and a warning is logged. |
| `breach_check_url` | `TACHYON_AUTH__BREACH_CHECK_URL` | URL | `https://api.pwnedpasswords.com` | Where the breach check sends its range queries. |
| `allowed_origins` | `TACHYON_AUTH__ALLOWED_ORIGINS` | list of origins | `[]` | Other sites allowed to send cookie-signed changes, such as a front end on `https://www.example.com`. |

A duration is a whole number above zero followed by `s`, `m`, `h` or `d`: `90s`, `15m`, `12h`, `7d`. It can be at most `3650d`, or the same span in another unit.

An unknown key under `[auth]`, in the file or the environment, stops every command and lists the keys that exist.

## `[jobs]`

New in v0.3.0.

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `workers` | `TACHYON_JOBS__WORKERS` | integer, 0 to 16 | `2` | Workers in `tachyon serve` that run [scheduled publishing](/scheduling), [large schema changes](/content-types#large-changes-run-as-a-job) and [image sizes](/uploads#sizes). `0` runs none, leaving jobs to other servers on the same database. Needs `3 × workers + 1` of the database pool's connections, so at most 3 with the default `database_pool` of 10. |
| `schema_inline_rows` | `TACHYON_JOBS__SCHEMA_INLINE_ROWS` | integer, at least 1 | `2000` | New in v0.6.0. The most rows (documents, trashed ones and versions) a schema change, preview or delete goes through inside its request. A bigger one [runs as a job](/content-types#large-changes-run-as-a-job), so it needs a worker somewhere. There's no upper limit, but a very large value keeps every change inside its request, holding it open for as long as the change takes. v0.5.0 and earlier stop on it as an unknown key. |
| `keep_finished_days` | `TACHYON_JOBS__KEEP_FINISHED_DAYS` | integer, 1 to 3650 | `30` | Days a job that finished or was canceled stays listed. Workers clear older ones, so a server with `workers = 0` leaves them be. |
| `keep_failed_days` | `TACHYON_JOBS__KEEP_FAILED_DAYS` | integer, 1 to 3650 | `90` | Days a failed job stays listed. A failed file cleanup with files still to remove is kept regardless. |

An unknown key under `[jobs]` stops every command, as under `[auth]`.

## `[trash]`

See [The trash](/trash#empty-it-automatically).

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `empty_after_days` | `TACHYON_TRASH__EMPTY_AFTER_DAYS` | integer, 0 to 36500 | `0` | Days a document stays in the trash before the hourly sweep deletes it for good. `0` never does. Turning it on deletes everything already past the limit at the next sweep. |

An unknown key under `[trash]` stops every command, as under `[auth]`.

## `[server]`

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `shutdown_delay` | `TACHYON_SERVER__SHUTDOWN_DELAY` | duration, `0s` to `5m` | `"0s"` | How long a stopping server keeps serving after `/readyz` turns `503`. 5 to 10 seconds behind a load balancer. See [`[server]`](/configuration#server). |

An unknown key under `[server]` stops every command, as under `[auth]`.

## `[limits]`

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `anonymous_writes` | `TACHYON_LIMITS__ANONYMOUS_WRITES` | `N/min`, `N/hour` or `"off"` | `"20/min"` | Writes under `/api/` per client address from callers who aren't signed in. Sign-in, sign-out and setup are exempt. Over it is `429`; with the counts out of reach the write goes through. |
| `credential_failures` | `TACHYON_LIMITS__CREDENTIAL_FAILURES` | `N/min`, `N/hour` or `"off"` | `"30/min"` | Requests per client address that present a credential that doesn't match, a missing or wrong setup token, or a second setup. Over it is `429`; with the counts out of reach it's `503` with `Retry-After: 1`. |
| `max_in_flight` | `TACHYON_LIMITS__MAX_IN_FLIGHT` | integer, `0` for off | `512` | Requests one server process works on at once. Past it is `503` with `Retry-After: 1`. `/healthz` and `/readyz` are exempt. Provisional: not yet measured under load, and may change. |
| `anonymous_in_flight` | `TACHYON_LIMITS__ANONYMOUS_IN_FLIGHT` | integer, `0` for off | `384` | Of those, the most from callers who aren't signed in. At most `max_in_flight` unless that is `0`, or startup stops. Provisional like `max_in_flight`. |
| `send_timeout` | `TACHYON_LIMITS__SEND_TIMEOUT` | duration, `5s` to `1h` | `"60s"` | How long a client may take none of an answer before the server cuts it off. It counts a stall, not the total time, so a download that keeps moving is never cut off at any normal speed. Outside the range stops startup. |

For the rates, `N` is a whole number from 1 to 2,147,483,647. The client address comes from [`trusted_proxies`](#top-level-keys) and `client_ip_header`, and an IPv6 address counts per /64. The two caps are per process, not shared through the database. See [`[limits]`](/configuration#limits) and [Requests in flight](/configuration#requests-in-flight).

Two timers aren't settings. A connection gets 30 seconds to send each request's headers, and closes after 30 seconds idle between requests. The server speaks HTTP/1.1 only. See [Slow clients and connections](/configuration#slow-clients-and-connections).

An unknown key under `[limits]` stops every command, as under `[auth]`.

## `[uploads]`

New in v0.3.0. See [Storage](/storage#uploads). `decodes` and `job_decodes` are new in v0.4.0; v0.3.0 stops on either as an unknown key, and decodes two images at once, one of them at most for size jobs.

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `max_file_size` | `TACHYON_UPLOADS__MAX_FILE_SIZE` | size | `25MB` | The largest file, for collections that set no `filesizeLimit`. |
| `max_pixels` | `TACHYON_UPLOADS__MAX_PIXELS` | integer, at least 1 | `50000000` | The most pixels an image may decode to, all its frames counted. |
| `temp_dir` | `TACHYON_UPLOADS__TEMP_DIR` | path | `/var/tmp/tachyon` | Where uploads wait while they're checked, and size jobs work. Created if missing, with mode `0700`; must be writable, the server's own, writable by no one else and not a symbolic link. |
| `timeout` | `TACHYON_UPLOADS__TIMEOUT` | duration, under 1 h | `10m` | How long a request carrying a file may take. |
| `decodes` | `TACHYON_UPLOADS__DECODES` | integer, 1 to 64 | `2` | New in v0.4.0. Images decoding at once, each holding up to `max_pixels` in memory. The rest wait their turn. |
| `job_decodes` | `TACHYON_UPLOADS__JOB_DECODES` | integer, 1 to `decodes` minus 1 (1 when `decodes` is 1) | `1` | New in v0.4.0. Of those, the most that [size jobs](/uploads#sizes) take, so uploads keep a decode of their own. With `decodes = 1`, the two take turns. |
| `allow_skip_safe_fetch` | `TACHYON_UPLOADS__ALLOW_SKIP_SAFE_FETCH` | boolean | `false` | Whether a collection's [`skipSafeFetch`](/uploads#paste-from-a-url) may turn off the private-address check on URL pastes. Off, `skipSafeFetch` is ignored and a schema that sets it is refused. Only the host can turn it on: no API request can. For development. |

A size is a whole number followed by `B`, `KB`, `MB`, `GB`, `KiB`, `MiB` or `GiB`, or no unit for bytes. `MB` is 1,000,000 bytes and `MiB` 1,048,576.

## `[storage.<name>]`

New in v0.3.0. Each section is one storage, which collections pick with `upload.storage`. A name is lowercase letters and digits, with single `_` between them. `default` is `adapter = "local"`, `root = "./uploads"` unless set. See [Storage](/storage).

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `adapter` | `TACHYON_STORAGE__<NAME>__ADAPTER` | `local`, `s3`, `azure` or `gcs` | none (required) | The kind of storage. `s3` covers R2, MinIO and other S3-compatible stores. |
| `root` | `TACHYON_STORAGE__<NAME>__ROOT` | path | none | `local`: the folder. Required. |
| `bucket` | `TACHYON_STORAGE__<NAME>__BUCKET` | string | none | `s3`, `gcs`: the bucket. Required. |
| `container` | `TACHYON_STORAGE__<NAME>__CONTAINER` | string | none | `azure`: the blob container. Required. |
| `account` | `TACHYON_STORAGE__<NAME>__ACCOUNT` | string | none | `azure`: the storage account, 3 to 24 lowercase letters and digits. Required. |
| `prefix` | `TACHYON_STORAGE__<NAME>__PREFIX` | string | none | Buckets: put before every key. |
| `endpoint` | `TACHYON_STORAGE__<NAME>__ENDPOINT` | URL | the service's own | Buckets: another address, for R2, MinIO or an emulator. An `s3` bucket with one needs both keys. |
| `region` | `TACHYON_STORAGE__<NAME>__REGION` | string | none | `s3`: the bucket's region. |
| `public_url` | `TACHYON_STORAGE__<NAME>__PUBLIC_URL` | `http` or `https` URL | none | Buckets: where browsers reach it, for [direct URLs](/storage#public-buckets). |
| `client_uploads` | `TACHYON_STORAGE__<NAME>__CLIENT_UPLOADS` | boolean | `false` | Buckets: allow [client uploads](/storage#client-uploads). |
| `sign_with_identity` | `TACHYON_STORAGE__<NAME>__SIGN_WITH_IDENTITY` | boolean | `false` | `azure`, `gcs`: sign links with the machine's identity instead of a key. |
| `signed_downloads` | `TACHYON_STORAGE__<NAME>__SIGNED_DOWNLOADS` | boolean, or `{mime_types, expires_in}` | `false` | Buckets: serve files through [signed links](/storage#signed-downloads). `true` signs every file for `2h`; a link lasts 7 days at most. |

Credentials are only ever environment variables, never keys in the file:

| Variable | For |
|---|---|
| `TACHYON_STORAGE__<NAME>__ACCESS_KEY_ID`, `TACHYON_STORAGE__<NAME>__SECRET_ACCESS_KEY` | `s3` keys |
| `TACHYON_STORAGE__<NAME>__SESSION_TOKEN` | `s3` temporary keys |
| `TACHYON_STORAGE__<NAME>__ACCESS_KEY` | `azure` account key |
| `TACHYON_STORAGE__<NAME>__SAS_TOKEN` | `azure` SAS token |
| `TACHYON_STORAGE__<NAME>__SERVICE_ACCOUNT_PATH` | `gcs` service account key file |

Setting any of them in the file stops the server, naming the variable to use. An unknown key under `[uploads]` or a storage stops every command, as under `[auth]`.

## `[live_preview]`

New in v0.4.0; v0.3.0 stops on the section as an unknown key. Where previews open, and live preview defaults. See [Live preview](/live-preview).

| Key | Variable | Type | Default | Description |
|---|---|---|---|---|
| `site_url` | `TACHYON_LIVE_PREVIEW__SITE_URL` | `http` or `https` URL, no query or fragment | none | Your site. Every preview template is a path added after it, and its origin is the only one the live preview routes answer CORS for. Without it, the preview routes and share link mints are a `409`. |
| `url` | `TACHYON_LIVE_PREVIEW__URL` | path template | none | The default `admin.livePreview.url` for what `collections` and `globals` list. |
| `breakpoints` | `TACHYON_LIVE_PREVIEW__BREAKPOINTS` | list of `{name, label, width, height}` | none | The default `admin.livePreview.breakpoints`: 1 to 20, sizes 1 to 10000. |
| `collections` | `TACHYON_LIVE_PREVIEW__COLLECTIONS` | list of slugs | `[]` | Collections the defaults apply to. A schema's own `livePreview` wins key by key. |
| `globals` | `TACHYON_LIVE_PREVIEW__GLOBALS` | list of slugs | `[]` | Globals the defaults apply to. |

A slug in `collections` or `globals` that doesn't exist logs a warning and doesn't stop the server. An unknown key under `[live_preview]` stops every command, as under `[auth]`.

## Other environment variables

| Variable | Default | Description |
|---|---|---|
| `RUST_LOG` | `info` | Log level or filter, such as `warn` or `tachyon=debug`. Logs are JSON lines on stderr. |

## Command-line option

| Option | Default | Description |
|---|---|---|
| `--config <path>` | none | The config file to read, which has to exist. Without it, `tachyon.toml` is read if it exists. Works before or after the subcommand. |

The subcommands are listed in the [CLI reference](/cli).

## Startup errors

The first seven rows stop every command before it touches the database. The rest stop `tachyon serve`: the job retention and trash checks, the `public_url` checks and the two for job workers before it listens or connects, the others once it has connected and run migrations, by which time it's listening and answering `503` to everything but the probes:

| Cause | Message |
|---|---|
| A `--config` file that doesn't exist | `Error: the config file prod.toml doesn't exist` |
| An unknown top-level key in the file | ``Error: unknown key `publc_url` in tachyon.toml; the top-level keys are database_url, database_pool, listen, public_url, trusted_proxies, client_ip_header, allow_id_on_create, auth, jobs, uploads, trash, storage, live_preview, limits, server`` |
| No `database_url`, or an empty one | `Error: no database address: set TACHYON_DATABASE_URL (or TACHYON_DATABASE_URL_FILE), or database_url in the config file, to a URL such as postgres://tachyon:secret@localhost:5432/tachyon` |
| An unknown `[auth]` key | `` Error: unknown field: found `nope`, expected `one of …` `` |
| `database_pool` below 3 | `Error: database_pool is 2; the server needs at least 3 connections` |
| `database_pool` above 1000 | `Error: database_pool is 1001; it can be at most 1000` |
| An unknown `[jobs]` key | ```Error: unknown field: found `wokers`, expected ``workers`` for key "default.jobs.wokers" in tachyon.toml TOML file``` |
| `keep_finished_days` or `keep_failed_days` outside 1 to 3650 | `Error: jobs.keep_failed_days is 0; it has to be between 1 and 3650 days` |
| `empty_after_days` above 36500 | `Error: trash.empty_after_days is 36501; it can be at most 36500 days` |
| No `public_url` while listening beyond loopback | `Error: set public_url (such as https://cms.example.com) when listening beyond this machine` |
| A `public_url` that isn't a full `http` or `https` address | `Error: public_url must be a full web address, like https://cms.example.com` |
| A bad duration | ``Error: auth.session_idle: `soon` isn't a duration; use a number and s, m, h or d, like 15m or 7d`` |
| A duration over `3650d` | ``Error: auth.session_idle: `3651d` is too long; it can be at most 3650d`` |
| `argon2_memory_kib` below 8 | `Error: memory cost is too small` |
| An `allowed_origins` entry that isn't an origin: no scheme, not `http` or `https`, or with a user, password, path, query or fragment | ``Error: auth.allowed_origins: `https://www.example.com/admin` isn't an origin; use a scheme and host, like https://www.example.com`` |
| An `allowed_origins` entry with a wildcard | ``Error: auth.allowed_origins: `https://*.example.com` uses a wildcard, which isn't supported; list each origin, like https://www.example.com`` |
| `lockout_attempts` below 1 | `Error: auth.lockout_attempts is 0; it has to be at least 1` |
| `session_absolute` shorter than `session_idle` | `Error: auth.session_absolute (1d) is shorter than auth.session_idle (7d), so the idle limit would never apply` |
| A `trusted_proxies` entry that isn't an address or range | ``Error: trusted_proxies: `10.0.0.0/33` isn't an address or range; use one like 10.0.0.1 or 10.0.0.0/8`` |
| A `client_ip_header` the server doesn't read | ``Error: client_ip_header: `x-client-ip` isn't one the server reads; use one of x-forwarded-for, forwarded, x-real-ip, cf-connecting-ip, true-client-ip, fly-client-ip`` |
| A `[limits]` rate that isn't `N/min`, `N/hour` or `off` | ``Error: limits.anonymous_writes: `20 per minute` isn't a rate; use N/min or N/hour with N at least 1, or off`` |
| `workers` under `[jobs]` above 16 | `Error: jobs.workers is 17; it can be at most 16` |
| A pool too small for the job workers | `Error: jobs.workers is 4, but the database pool has 10 connections; each worker can hold three and requests need one, so use at most 3 or raise database_pool to 13` |
| A `site_url` that isn't an `http` or `https` address, or has a query, fragment or user | ``Error: live_preview.site_url: `www.example.com` must be a web address with no query, like https://www.example.com`` |
| A default `url` or `breakpoints` a schema would refuse | `Error: live_preview.url: must be a path starting with /, such as /blog/{slug}`, and the other messages in [When a template is refused](/live-preview#when-a-template-is-refused) |

v0.3.0's unknown top-level key message leaves out `allow_id_on_create` and `live_preview`.

The `[uploads]` and `[storage]` settings stop `tachyon serve` too, and `tachyon schema diff` and `apply`; [Storage](/storage#when-the-server-wont-start) lists those messages.

## Example file

`tachyon.example.toml` from the repository, with every `[auth]` default:

```toml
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

The file's two opening comment lines are left out.
