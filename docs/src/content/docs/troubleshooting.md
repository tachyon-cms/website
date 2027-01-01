---
title: Troubleshooting
description: "What TachyonCMS v0.7.0's common messages mean and what to change: startup refusals, sign-in, CORS, 401 and 403, 409, 413, 422, uploads and content push."
---

Find the message you got, then the fix. Each one is the text TachyonCMS v0.7.0 prints or sends back, so searching this page for a few words of your error works. Errors from the API come as `application/problem+json`, with the message in `detail` (or in `errors` for a `422`) and a `requestId` you can find in the server's logs.

## The server won't start

The server checks its settings before it listens, prints one `Error:` line, and exits with code 1. Settings are in `tachyon.toml` or `TACHYON_` environment variables; [Configuration](/configuration) has them all.

**`Error: no database address: set TACHYON_DATABASE_URL (or TACHYON_DATABASE_URL_FILE), or database_url in the config file, to a URL such as postgres://tachyon:secret@localhost:5432/tachyon`**

No database to connect to. Set `TACHYON_DATABASE_URL`, such as `postgres://tachyon:secret@db:5432/tachyon`, or `database_url` in `tachyon.toml`. A secret file named by `TACHYON_DATABASE_URL_FILE` works too; see [Secrets from files](/configuration#secrets-from-files). Before v0.8.0 the same problem said ``Error: missing field `database_url` ``.

**`Error: set public_url (such as https://cms.example.com) when listening beyond this machine`**

The server listens on `127.0.0.1:3000` unless told otherwise. The container image listens on `0.0.0.0:3000`, so it needs to know the address people will use, because browser sign-ins only accept changes coming from there. Set `TACHYON_PUBLIC_URL`: `http://localhost:3000` on your own machine, the HTTPS address in production.

**`Error: public_url must be a full web address, like https://cms.example.com`**

Include the scheme: `https://cms.example.com`, not `cms.example.com`.

**`Error: couldn't connect to Postgres at db:5432/tachyon; for local development, start it with `docker compose up -d``**

The lines under `Caused by:` say why. `failed to lookup address information` means the host name is wrong, or the two containers aren't on the same Docker network. `password authentication failed for user "tachyon"` means the password in the URL doesn't match the database's. While Postgres refuses the connection or says it's still starting, the server keeps trying for 30 seconds, then gives up with `pool timed out while waiting for an open connection`. A wrong host name or password fails at once. Under Compose, `restart: unless-stopped` (or a `depends_on` health check, as in [Get started](/get-started)) covers a database that takes longer to come up. The password is never printed.

**`Error: jobs.workers is 4, but the database pool has 10 connections; each worker can hold three and requests need one, so use at most 3 or raise database_pool to 13`**

Each job worker can hold three database connections at once, and requests need at least one. Do what the message says: lower `TACHYON_JOBS__WORKERS` or raise `TACHYON_DATABASE_POOL`.

**`Error: trusted_proxies: `proxy` isn't an address or range; use one like 10.0.0.1 or 10.0.0.0/8`**

`trusted_proxies` takes IP addresses and CIDR ranges, not host names. In an environment variable it's a list: `TACHYON_TRUSTED_PROXIES='["172.18.0.1"]'`.

**`Error: client_ip_header: `x-client-ip` isn't one the server reads; use one of x-forwarded-for, forwarded, x-real-ip, cf-connecting-ip, true-client-ip, fly-client-ip`**

Pick the header your proxy or CDN sets from that list.

**`Error: auth.allowed_origins: `https://*.example.com` uses a wildcard, which isn't supported; list each origin, like https://www.example.com`**

List every origin in full. `allowed_origins` isn't a CORS setting, by the way: see [Calling the API from a browser](#calling-the-api-from-a-browser).

**`Error: unknown key `…` in tachyon.toml; the top-level keys are database_url, database_pool, listen, public_url, trusted_proxies, client_ip_header, allow_id_on_create, auth, jobs, uploads, trash, storage, live_preview, limits, server`**

A misspelt key in the file. Environment variables aren't checked this way, so a misspelt `TACHYON_` variable is ignored without a word. If a setting seems to have no effect, check its spelling against the [config reference](/reference/config).

**`Error: storage.media.secret_access_key can't be in the config file; set TACHYON_STORAGE__MEDIA__SECRET_ACCESS_KEY in the environment instead`**

Storage credentials only come from the environment, so they can't end up in a file you commit. Move it to the variable the message names. Storage, upload and auth settings, `trusted_proxies` and `client_ip_header` among them, are checked after the database connects, so their errors appear after a successful connection.

**`Error: Address already in use (os error 98)`** (`48` on macOS)

Something else has the port. Stop it, or set `TACHYON_LISTEN` (with the binary) or publish another port (with Docker, `-p 127.0.0.1:4000:3000`). Remember to change `TACHYON_PUBLIC_URL` to match.

**`setup needed: open http://localhost:3000/admin/setup#token=… to create the first Admin`** (a `WARN` log line)

Not an error. A new install has no accounts and nothing can change until the first Admin exists. Open the link, or copy it into your browser. The part after `#token=` is a one-time setup token, and it's only in this line, once. [Install](/install#get-the-setup-token) shows how to use it.

**`setup needed: run tachyon setup-token on the host for the link`** (a `WARN` log line)

Also not an error. This server didn't make the token: it was made by another server that started with it, or by an earlier start of this one, and only a hash of it is stored. Run [`tachyon setup-token`](/cli/tachyon-setup-token) on the host and open the link it prints.

## Setting up and signing in

**`The setup token is missing or wrong. It's in the server log, or run tachyon setup-token on the host.`** (`403`, code `setup_token`)

Setup needs the token from the `setup needed` log link, and the one you sent isn't the current one. `tachyon setup-token` replaces the token every time it runs, so a link from before the last run no longer works. Run it again and use the link it prints. If it answers `setup is done already: sign in, or ask an Admin for an account`, setup has run: sign in.

**`Setup has already been done. Sign in instead.`** (`409`)

`POST /api/setup` works once. Sign in with the account it created. If you've lost that password and it's a test install, `docker compose down -v` deletes the database and starts again; on anything else, another Admin can change it, and if there isn't one, [set it from the host](/recovery).

**`a password needs at least 12 characters`** (`422`, at `password`)

The rules: 12 to 256 characters, not one character repeated, not the account's own email. Passphrases are the easy way through.

**`This password has appeared in a data breach. Choose another.`** (`422`)

TachyonCMS checks new passwords against the Have I Been Pwned range API, which only ever sees the first five characters of the password's SHA-1 hash. Pick another password. If the check can't reach the service, it logs `couldn't check the password against known breaches` and lets the password through.

**`Email or password is wrong.`** (`401`)

One of the two is wrong, or the account is locked for your network after too many wrong passwords. The message is the same on purpose, so it doesn't tell a stranger which accounts exist. With the defaults, five wrong passwords on one account from one network locks that account for that network for 15 minutes, even with the right password. Ten times as many from anywhere, 50 by default, locks the account for everyone except networks with a live session on it. Wait it out. The `[auth]` `lockout_` settings change the numbers.

**`Too many wrong passwords from your network. Try again later.`** (`429`)

One network sent 100 wrong passwords across any accounts. The `Retry-After` header says how many seconds are left. Behind a reverse proxy, every visitor looks like the proxy until you set `trusted_proxies`, so one person's typos can lock everybody out. See [Deploy with Docker](/deploy/docker#run-it-with-postgres).

**Sign-in returns 200, then the next request says `Sign in first.`**

The session cookie is `Secure` with a `__Host-` prefix, so browsers only keep it over HTTPS, `localhost` aside. Over plain `http://` on any other host, the browser drops it without a word. Serve TachyonCMS over HTTPS, or, from a script, sign in with `"bearer": true` and send the token yourself. See [Sign-in](/sign-in).

**`Signing in needs https or localhost.`** (the admin's sign-in screen or setup wizard)

The admin signs in with a `Secure` session cookie, and the browser won't keep it on plain `http` anywhere but `localhost`. Open the admin at `https://` your `public_url`, or at `http://localhost:3000` on the machine running it. If you chose `Try anyway`, the admin says `You signed in, but your browser didn't keep the sign-in cookie.` instead. See [Signing in to the admin](/sign-in#signing-in-to-the-admin).

**`The server expects to be used at https://localhost, but this page is at https://127.0.0.1.`** (the admin)

You opened the admin at an address that isn't the server's `public_url`, so every save, upload or sign-out from it would be refused as cross-site. Open the admin at the address it names, or add the one you use to `public_url` or [`[auth] allowed_origins`](/configuration#auth).

**`The admin isn't in this build.`** (`503` at `/admin/`)

The binary was built from source without building the admin first. Run `npm --prefix admin ci && npm --prefix admin run build`, then build `tachyon` again. `tachyon --version` says `admin: not built` on its second line until you do. Release binaries and the Docker image always carry it.

## 401 or 403

The rule: `401` means "who are you?", `403` means "I know who you are, and no".

| Message | Status | What to change |
|---|---|---|
| `Sign in first.` | `401` | Send credentials. Reading is open to everyone unless an access rule says otherwise, but writing never is |
| `Use Authorization: Bearer followed by an API key or a session token.` | `401` | The header is malformed, or the token doesn't start with `tcs_`, `tcy_`, `tcp_` (a preview token) or `tcl_` (a share link) |
| `This session has ended. Sign in again.` | `401` | The `tcs_` token expired, was signed out, or never existed. Sessions end after 7 days unused or 30 days in all, by default |
| `This API key isn't valid, or has expired or been revoked.` | `401` | Check `TACHYON_API_KEY`, or make a new key |
| `You don't have permission to do this.` | `403` | The role, an access rule, or the key's scopes don't allow it. A key with `posts:read` can't create a post |
| `This API key can't do that; it needs the admin scope.` | `403` | Routes about the account itself, such as `/api/auth/me` and `/api/auth/sessions`, need a key with the `admin` scope, or a signed-in session |
| `Manage API keys from a signed-in session, not with another key.` | `403` | Make keys while signed in, with a `tcs_` token |
| `This request came from another site.` | `403` | A browser with a session cookie sent a change from an origin that isn't `public_url`. Add that origin to `auth.allowed_origins` |

TachyonCMS never quietly treats a broken credential as nobody: a bad token is a `401`, even on a route anyone could read. A broken session **cookie** is the one exception, and is treated as signed out. [Roles](/roles) and [Access rules](/access-rules) explain who may do what.

## Calling the API from a browser

**`Access to fetch at 'http://localhost:3000/api/posts' from origin 'http://localhost:5173' has been blocked by CORS policy`** (in the browser console)

This is the one front-end developers hit first. TachyonCMS doesn't answer CORS on its content routes, so a page on another origin can't read `/api/posts`, and the preflight gets a `405 Method not allowed`. Only the two live-preview routes answer CORS, and only for `[live_preview] site_url`.

Three ways to get the content into a page:

- **Fetch on the server or at build time.** Server components, loaders, `getStaticProps`, an Astro page's frontmatter: none of them are subject to CORS.
- **Serve the CMS on the same origin.** A reverse proxy, or your dev server's proxy, sends `/api` to TachyonCMS, and the browser sees one site.
- **Rewrite on your host.** Netlify, Vercel and Cloudflare can forward `/api/*` to the CMS.

`auth.allowed_origins` doesn't change any of this. It lists extra origins a signed-in browser may send changes from. [Call the API from a browser](/guides/call-from-the-browser) has a config for each: Vite, Caddy and a Cloudflare Worker that we ran against v0.4.0, and the Netlify and Vercel forms their own docs give.

## Request errors

**I'm getting 429s** (`429`, `code` `rate_limited`)

One address sent more anonymous writes, or more bad credentials, than [`[limits]`](/configuration#limits) allows. `Retry-After` says how many seconds to wait. Check, in this order:

1. **Is the caller signed in?** Signed-in callers aren't counted. A script that posts without a key or session is anonymous.
2. **Is the credential right?** Every request with a bad key, token or share link counts against `credential_failures` (30 a minute). Fix the credential rather than raising the limit.
3. **Are all your visitors one address?** Behind a proxy, list it in [`trusted_proxies`](/configuration#trusted_proxies). The log says `a proxy is forwarding client addresses but isn't in trusted_proxies` when this is it. An office or school network is one address too.
4. **Is 20 a minute too low for the form?** Raise `anonymous_writes`, or set `"off"` and limit at the proxy.

A `503` with `Retry-After: 1` on a bad credential means the server couldn't reach its counts, so check the database. A `429` that says `Too many wrong passwords` is the [sign-in lockout](/sign-in#wrong-passwords-and-lockout), a different limit.

**`The server is busy.`** (`503`, `Retry-After: 1`)

This isn't a rate limit. The server is already working on as many requests as [`max_in_flight`](/configuration#requests-in-flight) allows, or as many anonymous ones as `anonymous_in_flight` allows, and it refuses the next one rather than make it wait. Retry after a second. If it keeps happening, check in this order:

1. **Is the database slow?** Requests that wait for a connection hold their slot while they wait. Look at Postgres, and at [`database_pool`](/configuration#database_pool).
2. **Are downloads slow?** A download holds its slot until the client has taken the last byte. A few hundred readers on slow connections can fill a cap with no load on the database.
3. **Is one visitor doing it?** A script or crawler that opens many requests at once fills `anonymous_in_flight` first. Signed-in callers keep the 128 slots between the two caps. Limit that client at the proxy.
4. **Is it just traffic?** Raise `max_in_flight` and `anonymous_in_flight`. The defaults haven't been measured under load.

`/healthz` and `/readyz` aren't refused, so a health check tells you nothing about this.

**`unknown query parameter `search``** (`400`)

Each route takes a fixed set of parameters, and anything else is refused, so a typo can't be silently ignored. Lists take `limit`, `page`, `after`, `count`, `depth`, `where`, `sort`, `select`, `populate`, `joins`, `format` and `draft`; a single document takes fewer. There's no full-text search in v0.4.0. `where[title][like]=word` is a case-insensitive substring match. See [Query parameters](/reference/query-parameters).

**`where[price][gt]: expected a number`**, **`where[nope][equals]: unknown field `nope``** (`400`)

Each message starts with the parameter at fault. A field the caller isn't allowed to read is reported as unknown, the same as one that doesn't exist. [Filters](/reference/filters) lists which operators each field type takes.

**`conflicting parameter `limit``** (`400`)

The same parameter was sent twice. There's no list syntax in query strings: `in` takes one comma-separated value, `where[price][in]=5,25`.

**URLs with square brackets fail in curl**

curl reads `[` and `]` as a pattern. Add `-g`: `curl -g 'localhost:3000/api/posts?where[title][equals]=Hello'`.

**404 for a document you can see in a list**

Either the ID is wrong or you're not allowed to read it. The two look the same on purpose. A malformed ID is a `404` too, not a `400`. For a draft, add `?draft=true`, signed in.

**`` `draft`: `posts` has no drafts`` (`400`)**

Only collections with [drafts](/drafts) turned on take `draft=true`.

**`Expected request with `Content-Type: application/json`` (`400`)**

Add `-H 'content-type: application/json'` to the request.

**`errors: [{"path": "colour", "message": "unknown field"}]`** (`422`)

A `422` lists every field at fault, by its path: `seo.title`, `links.0.url`. An unknown field is refused rather than dropped, so a typo in a field name doesn't lose data. Common messages: `is required`, `expected one of: article, note`, `must be at most 120 characters`, `expected a date like 2026-10-12`, `doesn't match any document in the related collection`.

**`the request body is over 10485760 bytes (10 MiB)`** (`413`)

JSON bodies are capped at 10 MiB. Upload files as multipart, not as JSON; their limit is the collection's own. See [Limits](/reference/limits).

**`the answer would be over 32 MiB with its links, joins and virtual fields filled in; ask for a lower `depth`, fewer fields with `select` or `populate`, or `joins=false``** (`400`)

Every populated link, joined document and virtual value is copied into the answer, and one answer copies in at most 32 MiB. Do what it says: `depth=0` returns links as IDs, `select` and `populate` trim each document, and `joins=false` leaves join fields out.

**`1 other document links to this one; remove that link first`** (`409`)

Deleting would leave a broken link. `GET /api/posts/{id}/references` lists what links here.

**`a change to `posts` is already queued; wait for job …`** (`409`)

A large schema change runs as a job, and one change per collection waits at a time. Poll `GET /api/admin/jobs/{id}` until its `state` is `done`, `failed` or `cancelled`, then send yours. A queued job only runs if some server has `[jobs] workers` above 0, which is the default.

**`This change removes or retypes fields, or leaves documents that won't validate. Send it again with "confirm": true to go ahead.`** (`409`)

The schema change would remove or retype data, or leave documents that won't validate. The start changes with what's at stake, such as `This change deletes 3 old versions.`, but it always ends with the same `Send it again` sentence. Read the `preview` in the answer, then send the same request again with `"confirm": true`. See [Content types](/content-types).

**`the request took too long; try again`** (`503`)

A request gets 30 seconds. Uploads get longer, `[uploads] timeout`, 10 minutes by default.

## Uploads

| Message | Status | What to change |
|---|---|---|
| `the file is over this collection's limit of 25000000 bytes` | `413` | Raise `[uploads] max_file_size` or the collection's `filesizeLimit` |
| `this file is text/plain; this collection takes image/*` | `415` | The type comes from the file's bytes, not its name. Upload the right file, or widen `mimeTypes` |
| `this image is … pixels, all its frames counted; the limit is 50000000` | `422` | Resize it first, or raise `[uploads] max_pixels` |
| `HEIC isn't supported yet` | `415` | Convert to JPEG, PNG, WebP or AVIF |
| `this URL points at a private address` | `422` | Pasting from a URL only fetches from public addresses |

[Uploads](/uploads) covers each option.

## Content push and pull

`tachyon content push` and `pull` exit with 0 when everything went, 1 when some files failed and the rest went through, and 2 when the run stopped before doing anything.

**`set --server or TACHYON_SERVER to the server's address`** (exit 2)

Set both `TACHYON_SERVER` and `TACHYON_API_KEY`. Push and pull talk HTTP to a running server, so they need no database and no `tachyon.toml`.

**`use https:// for the server; http:// is only for this machine`** (exit 2)

Plain `http://` is only allowed for `localhost` and loopback addresses, so a key never crosses a network in the clear. In CI, run the CMS as a service container and push to `http://localhost:3000`.

**`http://localhost:3000 refused the key (401); check TACHYON_API_KEY`** (exit 2)

The key is wrong, expired or revoked. Make a new one from a signed-in session.

**`posts: this key can't publish; give it posts:publish (or *:publish)`** (exit 2)

Push checks every right it needs before it writes anything, and names the scope to add.

**`✗ posts/hello.md: posts has no rich text field, so the body has nowhere to go`** (exit 1)

A Markdown file's body goes into the collection's rich text field, and this collection has none. Add one, or write the file as JSON.

**`! posts/intro: not published; the draft and your files differ on summary`** (exit 0)

Not a failure. Somebody changed that field on the server since your files last matched it, and publishing would ship their unreviewed edit. [Content as files](/content-files) explains each `!` line.

## Still stuck?

Search the [issues](https://github.com/tachyon-cms/tachyoncms/issues), or ask in [Discussions](https://github.com/tachyon-cms/tachyoncms/discussions). Include the `requestId` from the error and the matching log line, and leave tokens and keys out.
