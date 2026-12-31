---
title: Deploy as a binary
description: Download a TachyonCMS v0.7.0 release archive, verify it, and run it against your own Postgres.
---

Each release attaches a `tachyon` binary for four platforms. It's a single file with no runtime dependencies beyond a Postgres database to talk to.

| Archive | For |
|---|---|
| `tachyon_0.7.0_x86_64-unknown-linux-musl.tar.gz` | Linux on x86_64, statically linked |
| `tachyon_0.7.0_aarch64-unknown-linux-musl.tar.gz` | Linux on arm64, statically linked |
| `tachyon_0.7.0_x86_64-apple-darwin.tar.gz` | macOS on Intel |
| `tachyon_0.7.0_aarch64-apple-darwin.tar.gz` | macOS on Apple silicon |

Each archive has an SPDX SBOM next to it (`.sbom.json`), and `checksums.txt` lists the SHA-256 of every file.

## Download and verify

Download your archive with `checksums.txt` and its signature bundle from the [v0.7.0 release](https://github.com/tachyon-cms/tachyoncms/releases/tag/v0.7.0). With the GitHub CLI:

```sh
gh release download v0.7.0 -R tachyon-cms/tachyoncms \
  -p 'tachyon_0.7.0_aarch64-apple-darwin.tar.gz' \
  -p 'checksums.txt' -p 'checksums.txt.sigstore.json'
```

Check that the release workflow signed the checksums, using [cosign](https://docs.sigstore.dev/cosign/):

```sh
cosign verify-blob \
  --certificate-identity 'https://github.com/tachyon-cms/tachyoncms/.github/workflows/release.yml@refs/heads/main' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  --bundle checksums.txt.sigstore.json checksums.txt
```

```text
Verified OK
```

Then check the archive against them. On Linux use `sha256sum`; on macOS, `shasum -a 256`:

```sh
shasum -a 256 --check --ignore-missing checksums.txt
```

```text
tachyon_0.7.0_aarch64-apple-darwin.tar.gz: OK
```

## Unpack and run

The archive holds a folder with `tachyon`, `README.md`, `LICENSE` and `THIRD-PARTY-NOTICES`, the licenses of everything built into the binary:

```sh
tar xzf tachyon_0.7.0_aarch64-apple-darwin.tar.gz
./tachyon_0.7.0_aarch64-apple-darwin/tachyon --version
```

```text
tachyon 0.7.0
admin: built
```

The second line says the [admin](/admin) is built into this binary, as it is in every release. A script that reads the version should read the first line only.

Point it at a Postgres database and start it:

```sh
TACHYON_DATABASE_URL=postgres://tachyon:tachyon@127.0.0.1:5432/tachyon \
  ./tachyon_0.7.0_aarch64-apple-darwin/tachyon serve
```

```json
{"timestamp":"2026-11-05T10:04:13.407916Z","level":"INFO","fields":{"message":"relation \"_sqlx_migrations\" already exists, skipping"},"target":"sqlx::postgres::notice"}
{"timestamp":"2026-11-05T10:04:13.440006Z","level":"INFO","fields":{"message":"listening","addr":"127.0.0.1:3000"},"target":"tachyon"}
```

This database already had an Admin. On first start against an empty one it also logs `setup needed`, with a link that holds a one-time setup token. Open it and the [setup wizard](/admin/setup-wizard) creates the first Admin, or do it with `curl` as in [Install](/install#create-the-first-admin). If the line has gone, run `tachyon setup-token` on the host for a new link. Without other settings it listens on `127.0.0.1:3000`. To listen beyond this machine, set `public_url` too. See [Configuration](/configuration).

## Run it as a service

For a long-running server, put the settings in a `tachyon.toml` (or the environment) and run `tachyon serve` under your service manager, such as a systemd unit. The server stops cleanly on `SIGTERM` or Ctrl+C, finishing the requests in flight.

### Health checks and a clean stop

Two paths tell a load balancer or service manager how the server is doing. Neither needs a session.

```sh
curl -i http://127.0.0.1:3000/readyz
```

```text
HTTP/1.1 200 OK
content-type: application/json

{"status":"ready"}
```

`/healthz` answers 200 as long as the process is up. `/readyz` answers 200 only when the database answers, its migrations have run, and the server has finished starting and isn't stopping. Otherwise it's a `503` that says which check failed. [Health probes](/reference/http-api#health-probes) has every answer.

Behind a load balancer, give it time to notice. On `SIGTERM` or Ctrl+C the server turns `/readyz` to `503` first, and `shutdown_delay` is how long it keeps serving before it stops taking requests. The default is `0s`, which stops at once. Set 5 to 10 seconds:

```toml
[server]
shutdown_delay = "10s"
```

A second signal during the wait ends it, and the server shuts down at once. If a service manager kills the process after a timeout, as systemd does after `TimeoutStopSec`, keep that timeout longer than the delay plus the time your slowest requests need. See [`[server]`](/configuration#server).

Put a reverse proxy that terminates HTTPS in front of it, and set `public_url` to the HTTPS address. Browsers only send the session cookie over HTTPS, `localhost` aside. Also list the proxy's address in [`trusted_proxies`](/configuration#trusted_proxies), such as `["127.0.0.1", "::1"]` for a proxy on the same machine. Otherwise every visitor counts as the proxy's address for the [wrong-password limits](/sign-in#wrong-passwords-and-lockout). The [production checklist](/deploy/production-checklist) has the rest.

## Upgrade

[Back up](/backup-and-restore) first, then stop the server, replace the binary, and start it again. Pending database migrations run on start. To run them on their own first, use `tachyon migrate`. Read the entry for each release you're moving past in [Upgrading between versions](/upgrading).
