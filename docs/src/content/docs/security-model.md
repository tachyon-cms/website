---
title: Security model
description: What TachyonCMS v0.7.0 protects, how it does it, and what it leaves to you.
---

This page describes how v0.7.0 handles credentials, access and untrusted input, and what it leaves to the way you deploy it. To report a vulnerability, see [Reporting a security issue](/get-involved#report-a-security-issue).

:::caution[Pre-alpha]
v0.7.0 hasn't had an outside security review. Keep it off public networks for now.
:::

## Passwords

- Hashed with **Argon2id**: 19,456 KiB of memory (the OWASP baseline, [configurable](/configuration#auth)), time cost 2, parallelism 1. Only the hash is stored.
- 12 to 256 characters. The upper limit stops very long passwords being used to burn CPU.
- A password that is one character repeated, or the account's own email, is refused.
- Checked against known breaches with the Have I Been Pwned range API. Only the first five characters of the password's SHA-1 leave the server, and responses are padded, so their size says nothing either.
- Wrong passwords are counted per address, so someone who knows your email can't keep you out. Before v0.3.0, five in 15 minutes locked the account for 15 minutes, from wherever they came. Now, with the defaults:
  - Five from one address lock the account for that address only.
  - Fifty from all addresses lock it for everyone, except addresses already signed in to it.
  - A hundred from one address, on any accounts, get that address a `429` with `Retry-After`.
  - An IPv6 `/64`, or everyone behind one NAT, counts as one address. Behind a proxy, set [`trusted_proxies`](/configuration#trusted_proxies), or every visitor shares the proxy's address.
  - Wrong current passwords on a password or email change count too.
- Only as many passwords are checked at once as the server has CPU cores. A sign-in that waits more than 2 seconds for its turn gets a `429` with `Retry-After`.
- Sign-in refusals all look the same and take about the same time, whether the email doesn't exist, the password is wrong or the account is locked. That keeps the API from revealing which emails have accounts.

## The first Admin

- A fresh server makes its first Admin only for whoever has the one-time setup token. Without it, a server on a public address would belong to whoever reached `POST /api/setup` first.
- The token is 32 bytes from the operating system's random generator. Only its SHA-256 hash is stored, in a table of one row, and it's compared in constant time before the password is breach-checked or hashed, so a guess costs the server nothing.
- It's logged once, by the server that made it, in the `setup needed` link, and nowhere else. It sits in the link's `#` fragment, which a browser never sends, so a proxy's access log, a `Referer` header and the server itself never see it. The admin removes it from the address bar and keeps it in memory.
- The admin reads the token only from the fragment. A `?token=` in the address is ignored and stripped from it, since a query string reaches every proxy's log on the way.
- Servers that start together make one token between them. A successful setup deletes it in the same transaction that creates the account, and two setups racing with one token still make one Admin.
- A missing or wrong token counts toward the [`credential_failures`](/configuration#limits) limit, as a wrong key does, so one address that keeps guessing gets `429`.
- `tachyon setup-token` replaces the token and prints a new link. It runs on the host and refuses once setup has run.
- "Setup has run" means any account exists, a deleted one included. Deleting every user doesn't open setup again.

Some things it doesn't do:

- **It doesn't hide the token from whoever can read the log or run the binary.** They can get a token, and with the database's credentials they could change anything anyway. Keep the log line from people you wouldn't make an Admin.
- **It doesn't change what happens after setup.** Once an account exists, the token is gone and setup answers `409`.

## Sessions and tokens

- A session token is 32 random bytes. An API key's secret is another 32 random bytes. The database stores only their SHA-256 hashes, so a database leak doesn't hand out working credentials.
- API key secrets are compared in constant time.
- [Preview tokens](/live-preview#how-long-tokens-last) are stored and checked the same way. Each reaches one document for five or ten minutes, ends with the session that minted it, and never counts as an Admin. Anything else it asks for is a `404`.
- [Share links](/live-preview#share-links) are stored and checked the same way too. Each reads one draft for up to 7 days, only with a `Tachyon-Share: 1` header, and only while its minter may still publish the document. Share links outlive the session on purpose: signing out leaves them working, and resetting the password ends them.
- The browser cookie is `__Host-tachyon_session`, with `HttpOnly`, `Secure`, `SameSite=Strict` and `Path=/`.
- Sessions end after 7 days idle and 30 days in all, by default.
- Changing a password ends every other session. Deleting a user ends their sessions and revokes their API keys.
- A new password, set by you or by an Admin, also revokes every API key of the account, and a new email ends every other session. Ended sessions are deleted hourly.
- An answer to anyone signed in carries `Cache-Control: no-store`, unless it sets its own, as files do. When `public_url` is https, every answer carries `Strict-Transport-Security: max-age=31536000`.
- Credentials that are present but don't work are a `401`, never a quiet fall back to signed out, so a broken client finds out.

## Cross-site requests

A browser attaches cookies to requests that other sites start. So a change signed by the session cookie must carry an `Origin` that matches `public_url` or one of `allowed_origins`, or it's refused. Bearer tokens and API keys aren't sent automatically, so they don't need the check.

Sign-in itself takes JSON. A cross-site form can't send JSON, and a cross-site script can't send it without a CORS preflight, which TachyonCMS never answers. It sends no CORS headers at all.

There's one exception. The two [live preview](/live-preview#calling-from-the-browser) routes answer CORS for the origin of `[live_preview] site_url` alone, and never with `Access-Control-Allow-Credentials`, so a cookie never rides along. Every other route, sign-in included, still sends none.

## The admin's headers

New in v0.5.0. Every response under `/admin/`, and the redirects from `/` and `/admin`, carries a Content-Security-Policy with a fresh nonce, so only the admin's own scripts run:

```text
default-src 'none'; script-src 'self' 'nonce-…'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; form-action 'self'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'
```

`img-src` and `media-src` also list the origin of each [storage](/storage) you've configured, its `public_url` and the host its signed links point at, so the media library can show files kept in a bucket. A storage origin that can't go in a header stops the server at startup, so no admin page goes out without its policy.

A binary built from source without the admin is the exception: its `503` page at `/admin/` keeps a stricter policy of its own, `default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'`.

Every admin response also carries `Cross-Origin-Opener-Policy: same-origin-allow-popups`, `Cross-Origin-Resource-Policy: same-origin` and `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`. API responses don't change.

If your proxy adds a Content-Security-Policy of its own, keep it off `/admin/`. Browsers apply both, and a second policy without the nonce blocks the admin's scripts.

## API keys

- A key acts as its owner and can never do more than the owner's role and the access rules allow. Its scopes only narrow that.
- Keys are made, rotated and revoked from a signed-in session, never with another key, so a leaked key can't mint more.
- Only an Admin, or a role with the `users` ability, can make a key with the `admin` scope.
- Without an `admin` scope, a key can't see content types, roles, accounts or sessions. It sees the content types its owner can read and its scopes reach, pruned, like anyone without the `schemas` ability.

## Access rules

- Read rules become part of the SQL query for each caller, everywhere a document can appear: lists, single reads, references, joins, populated links and virtual fields. A hidden document never leaves the database.
- A document you can't read is a `404`, the same as one that doesn't exist.
- Filters can't probe what you can't see. Hidden documents never match, even through a relationship. A field or collection you can't read answers exactly as one that doesn't exist, in `where`, `sort`, `select`, `populate`, `joins` and writes.
- Updates and deletes are checked against the stored document inside the same database transaction as the write.
- Admins pass every rule, so a rule can't lock everyone out.
- A value copied out of a field is filled in per reader, from a document with the fields they can't read already removed. A slug is the one copy stored with the document, so a slug can't be made from a field with a read rule: that's refused when you save, and a schema stored before the refusal makes no slug from such a field. See [`slug`](/reference/field-types#slug).
- A write rule admits visitors only when it names `{"signedIn": false}`, so `true` alone no longer opens writes to everyone. See [Let visitors write](/access-rules#let-visitors-write).
- A custom role with the `users` ability can't climb past itself. Before v0.3.0, it could make itself, or anyone, an Admin and mint `admin`-scoped keys. Now only an Admin gives out the `admin` role or abilities the giver lacks, changes the caller's own role, or changes or deletes an account out of the caller's reach. See [What a user manager can't do](/roles#what-a-user-manager-cant-do).
- A profile field that a rule reads as `$user` can be set only by an Admin, or by others to their own value or nothing, so nobody hands themselves a team. A field with only a read rule can't be written by those it hides from. See [Compare with the caller](/access-rules#compare-with-the-caller) and [A read rule guards writes too](/access-rules#a-read-rule-guards-writes-too).

The one known leak is [unique fields](/access-rules#known-limits): a duplicate value is refused even when the document holding it is hidden.

## Queries and input

- Every database query is either checked against the schema at compile time or built from a validated filter tree. Request values are always bound parameters; index statements are built only from validated field names and server-generated IDs.
- The Rust code forbids `unsafe` throughout the workspace.
- Request bodies are limited to 10 MB, and requests to 30 seconds. Postgres also cancels a request's query after 35 seconds, so a request that timed out doesn't leave it running.
- Queries are limited too: 100 query parameters, 50 filter conditions, nesting 5 deep, paths through 3 relationships, 100 documents per page and a population depth of 5.
- Schemas reject unknown options, and query strings reject unknown parameters, rather than ignoring them.
- When something fails inside the server, the response is a `500` with a request ID. The cause goes to the log, not to the caller.

## Rich text

- A link in rich text can only start with `http://`, `https://`, `mailto:`, `tel:`, `/` or `#`, in any case. One holding whitespace, a control character or a backslash is refused, so `javascript:` in any disguise never gets stored. Every link is checked again when HTML or Markdown is written, in case it was stored before a rule changed.
- HTML output is built by TachyonCMS from the stored tree, never passed through. Text and attribute values are escaped, and a link opening in a new tab gets `rel="noopener noreferrer"`. Raw `target`, `rel` and `class` attributes are refused when you save.
- Markdown input takes no raw HTML beyond `<u>` and `<br>`. One value can be 1 MiB, 32 levels deep and 50,000 nodes at most, and one write can name 1,000 documents by slug.
- Saving a link, or a slug, that names a document you can't read gets the same `422` as one that doesn't exist. On read, a link to a document you can't read stays a bare ID in JSON and is its text alone in HTML, Markdown and text.

## Uploads

New in v0.3.0. What [uploads](/uploads) guarantee, and where they stop:

- A file's type is read from its bytes, never from its name or the client's `Content-Type`. Executables and scripts are refused by type and by extension unless a collection allows them.
- Files are stored under keys the server makes, `{collection}/{id}/{filename}`, with the name cleaned first. Nothing a request sends reaches a filesystem path, a bucket key, a shell or SQL text unchecked.
- Uploads stream to a private directory, under a size cap. The server won't start if another user can write to it. Images decode on their own threads, under a pixel cap that counts every frame, and AVIF files are refused past [structure caps](/uploads#formats) that keep reading them cheap.
- EXIF and other metadata, GPS positions included, are stripped unless a collection keeps them.
- SVG is cleaned of scripts, event handlers, `foreignObject` and outside references, and every file that isn't a raster image, audio, video or PDF is served with `content-security-policy: sandbox` and `x-content-type-options: nosniff`. A file that would open as a page, meaning HTML, XML and any `+xml` type such as SVG, is also served as an attachment, so visiting its URL downloads it. An `<img>` still shows an SVG.
- The file route answers to the document's read rule and field rules: a file you can't read is a `404`, the same as one that isn't there. A file only a draft holds is never public, and one only an old version holds is never served.
- Every response carries `x-frame-options: DENY` except a served file, so a PDF or an image can be embedded on your own site. What a file could run is already sandboxed, and a collection's `modifyResponseHeaders` can put the header back.
- Pasting from a URL refuses private, loopback, link-local and metadata addresses, Azure's WireServer included, checking every address a name resolves to at every redirect. A collection's `skipSafeFetch` turns that off, on every hop, and is for development only. It works only if the host sets `[uploads] allow_skip_safe_fetch`, which is off by default and which no API request can change, so a stolen Schemas password can't open the server to its own network. A schema that sets it without that is refused.

Some things it doesn't do:

- **Stripping isn't scrubbing.** A file that isn't re-encoded keeps any bytes hidden inside its format's own data: padding and metadata units in an AVIF's AV1 stream, data after a PNG's compressed stream ends, GIF sub-blocks past the end code, and the tail a BMP's declared size or a TIFF's strip and tile byte counts cover. Color profiles stay too, since dropping one changes the colors. A profile that isn't shaped like one goes, but a real one can carry private tags, so it's a channel stripping keeps. Only re-encoding removes all of these, and even then the profile is carried over. Set `formatOptions` on a collection to re-encode every image it takes.
- **A taken filename shows.** Someone who may upload can tell that a name they guess is already taken, because their file gets `-1` added. They learn nothing about the file that has it. Timing tells a little more, and to anyone: a name that only a hidden file has takes one more database lookup to refuse than a name nothing has, so with enough requests someone could tell that such a name is in use. The `404` itself is the same.
- **Hiding `filename` isn't enough to hide a file.** A field rule on `filename` hides the original and empties `url`, but each entry in `sizes` still names its own file and serves it, and `thumbnailURL` points at the `adminThumbnail` size when the collection has one. To hide a file from someone, hide `sizes` too, which empties `thumbnailURL` as well, or keep them from reading the document.
- **Client uploads on Azure aren't size-bound until they're claimed.** A SAS URL can't carry a size limit, so an oversize blob sits in staging until the create deletes it and answers `413`. S3's signed URL carries the exact size and Google Cloud Storage's a ceiling, so the bucket refuses more. See [Client uploads](/storage#client-uploads).

## Jobs

- A failed job's error is a code and, for `invalid` and `refused`, a problem. The problem leaves out errors on fields you can't read, and `hiddenErrors: true` says some were, without a count. The server's log of the run, where the cause of a `500` goes, never appears.
- Retrying a failed job and canceling a queued one are limited to whoever can manage users, and a key needs the `admin` scope. Both write an audit entry, `job.retried` or `job.cancelled`, with who did it.
- A retried job still runs as the person who queued it, so a retry never gives it more rights than that person has now. See [Jobs](/reference/http-api/jobs).

## Recovering from the host

[`tachyon users`](/recovery) sets a password or makes an Admin from the host, for when nobody can sign in as one. It adds no power. Anyone who can run the binary with the database's credentials can already change anything in the database, passwords and roles included. What the command does is replace hand-written SQL with a checked path:

- It connects with the server's own settings, and refuses unless the database's migrations match the binary, checksums included. It never runs them.
- A new password goes through the same rules as the API, the breach check included. The password comes from a terminal prompt or stdin, never a flag or environment variable, so it stays out of shell history and process lists.
- In one transaction, `set-password` sets the password, clears the account's lockouts, ends all its sessions and revokes its API keys and preview tokens, so a key made by whoever had the account doesn't outlive the reset. `--keep-keys` leaves the keys working, and the command says how many are live.
- Each change writes an audit entry with the actor `host`, the OS user and the machine's name. The password isn't in it.

It opens no network route and adds nothing to the server's API. The only way to use it is to already be on the host.

## Rate limits

Before limits, one script could post a public form as fast as the server answered, or try API keys and tokens without pause. Two rules, counted per client address, now slow that down: [`anonymous_writes`](/configuration#limits) (20 a minute) and [`credential_failures`](/configuration#limits) (30 a minute). Guessing a key at 30 tries a minute isn't a plan anyone keeps.

What they don't do matters as much:

- **They count addresses, not people.** A botnet with a thousand addresses gets a thousand allowances. These limits stop one script, not a distributed attack, and they sit alongside your proxy's limits, not in place of them.
- **Reads aren't rate-limited.** Anyone may read what your access rules let them read, as fast as the server answers. Only the caps on requests in flight, `max_in_flight` and `anonymous_in_flight`, bound how many at once, and they keep signed-in editors a way in when anonymous traffic floods the server.
- **A shared address shares a count.** Everyone behind one office or school network is one client, and behind a proxy you haven't listed in [`trusted_proxies`](/configuration#trusted_proxies), everyone is. IPv6 counts per /64, so one customer's whole block is one client.
- **Signed-in callers aren't counted.** An account that's been stolen isn't slowed by these.

When the server can't reach the counts, each rule picks a side. Anonymous writes fail open: a database hiccup shouldn't lock visitors out of a contact form, so the write goes through and the server logs a warning, at most once a minute. Credential checks fail closed: a request with a bad credential gets `503` with `Retry-After: 1`, because letting guesses through unchecked is the one thing the rule exists to stop. A request that had to wait behind a slow check for its own address is refused, never let through, so a burst can't use a slow database to get past the limit.

Each server remembers refusals for a while, so an address that's over its limit is answered without a database query. A flood of refused requests doesn't become a flood on Postgres.

## What we've checked ourselves

Nobody outside the project has reviewed TachyonCMS yet. Before anyone does, we wrote down what we know, and all of it is in the repository:

- **[The threat model](https://github.com/tachyon-cms/tachyoncms/blob/main/security/threat-model.md)** lists every trust boundary and every threat we know of, with the file that guards it and the test that proves it, or why there isn't one yet. A test fails when a test it names is renamed or deleted.
- **[The route list](https://github.com/tachyon-cms/tachyoncms/blob/main/security/routes.md)** gives every route, who may call it and which limit applies. A test fails when it drifts from the router.
- **[The authentication and access audit](https://github.com/tachyon-cms/tachyoncms/blob/main/security/audit/2027-auth-and-access.md)** sets out nine checks we ran on who can sign in, what each caller can reach and what a refusal gives away, and what each one found.
- **[The review scope](https://github.com/tachyon-cms/tachyoncms/blob/main/security/review-scope.md)** is what an outside reviewer would get on day one: what to attack, what to leave alone and the rules. No reviewer is chosen yet. [A test instance](https://github.com/tachyon-cms/tachyoncms/blob/main/security/test-instance/README.md) starts behind local TLS with one account per role.

None of that replaces an outside review, which is why the advice at the top of this page stands.

## What you're responsible for

- **HTTPS.** TachyonCMS serves plain HTTP. Put a reverse proxy that terminates TLS in front of it, and set `public_url` to the HTTPS address.
- **Where it listens.** It listens on `127.0.0.1` by default, and won't listen anywhere else until `public_url` is set.
- **Rate limiting.** TachyonCMS limits [anonymous writes and bad credentials](#rate-limits) per address, on top of the password lockout. It doesn't limit reads or stop a distributed attack. Do that at the proxy.
- **Your proxy's address.** The lockout counts per client address. Behind a proxy, list it in [`trusted_proxies`](/configuration#trusted_proxies), and list nothing else: a connection from a listed address can name any client it likes.
- **The database.** Postgres holds everything. Protect its credentials, network access and [backups](/backup-and-restore). Whoever has the credentials can also [reset any password from the host](#recovering-from-the-host).
- **Uploaded files.** Files live in the storage you configure. Back up a local `root` with the database, keep buckets private unless their collection is meant to be public, and give them the [lifecycle rules](/storage#bucket-rules-to-set) they need.
- **Upgrades.** Security fixes ship in the next 0.x release, and older 0.x releases don't get backports. Run the latest, and see [Upgrading between versions](/upgrading).

The [production checklist](/deploy/production-checklist) puts all of these in one list.

## Supply chain

- Release archives carry build provenance and an SPDX SBOM, and every binary records its dependency tree.
- `checksums.txt` is signed with cosign, and so is the container image. [Deploy as a binary](/deploy/binary#download-and-verify) and [Deploy with Docker](/deploy/docker#verify-the-image) show how to check them.
- OpenSSF Scorecard runs on the repository every week, and every commit is signed off under the Developer Certificate of Origin.
