---
title: CLI
description: "Commands and flags for tachyon, the TachyonCMS command-line tool: serve the API, run migrations, keep schemas in a JSON file, and push or pull content as files."
# Linked as Overview in the sidebar; this keeps it out of the generated Commands list.
sidebar:
  hidden: true
---

TachyonCMS ships as one binary, `tachyon`. It serves the API, runs migrations, checks a running server's health, moves collection schemas in and out of JSON files, and recovers accounts from the host.

## Commands

| Command | What it does |
| --- | --- |
| [`tachyon serve`](/cli/tachyon-serve) | Runs pending migrations, then serves the API. The Docker image runs this by default. |
| [`tachyon migrate`](/cli/tachyon-migrate) | Runs pending migrations and exits. |
| [`tachyon health`](/cli/tachyon-health) | Asks a running server if it's ready, or alive with `--live`. The Docker image runs it as its health check. |
| [`tachyon setup-token`](/cli/tachyon-setup-token) | Prints a new link to the admin's setup, with a fresh one-time token in it. Refuses once setup has run. |
| [`tachyon schema export`](/cli/tachyon-schema-export) | Writes every collection's schema as JSON. |
| [`tachyon schema diff`](/cli/tachyon-schema-diff) | Shows what applying a schema file would change, without changing anything. |
| [`tachyon schema apply`](/cli/tachyon-schema-apply) | Applies a schema file. Changes that delete or retype data need `--yes`. |
| [`tachyon content push`](/cli/tachyon-content-push) | Puts a folder of Markdown and JSON on a server, images included, and publishes it with `--publish`. |
| [`tachyon content pull`](/cli/tachyon-content-pull) | Writes a server's content out as the files push reads. |
| [`tachyon users list`](/cli/tachyon-users-list) | Lists every account, with its role and whether it's locked out. |
| [`tachyon users set-password`](/cli/tachyon-users-set-password) | Sets an account's password from the host, ends its sessions, revokes its API keys and clears its lockout. |
| [`tachyon users make-admin`](/cli/tachyon-users-make-admin) | Makes an account an Admin, for when nobody can sign in as one. |

[Schema files](/schema-files) walks through `export`, `diff` and `apply` with examples.

## Global options

`--config <CONFIG>` names the config file, `tachyon.toml` by default. It's for `serve`, `migrate`, `health`, `schema`, `users` and `setup-token`, before or after the subcommand. Every setting can also come from a `TACHYON_*` environment variable; the [configuration reference](/reference/config) lists them. [`tachyon content`](/content-files) talks to a running server, ignores `tachyon.toml`, and stops with `--config is for the server's own commands`.

`tachyon --version` prints the version, and `--help` on any command prints the text shown on its page.

## About these pages

Each command page holds the exact `--help` output of the release binary these docs cover. CI regenerates them from that binary and fails if they differ. The [`tachyon`](/cli/tachyon) page has the top-level help.
