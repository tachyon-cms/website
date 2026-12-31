// Writes one docs page per `tachyon` command, holding that command's exact --help text.
// Usage: node gen-cli.mjs <path-to-tachyon-binary> <outDir>
// Walks the "Commands:" list of every help text, so new subcommands get pages without edits here.
// Pages are named tachyon[-sub...].md; any other tachyon*.md in outDir is stale and removed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [bin, outDir] = process.argv.slice(2);
if (!bin || !outDir) {
  console.error('usage: node gen-cli.mjs <path-to-tachyon-binary> <outDir>');
  process.exit(2);
}

// A line or two above the help text, for the commands where it helps to know where to read on.
const intros = {
  tachyon:
    '`--config` is for the server\'s own commands, `serve`, `migrate`, `schema`, `users` and `setup-token`, before or after the subcommand. Every setting in the file can also come from a `TACHYON_*` environment variable: see the [configuration reference](/reference/config). `content` talks to a running server instead and ignores `tachyon.toml`.',
  'tachyon serve': 'The Docker image runs this command by default. Its settings are in [Configuration](/configuration). Started with no accounts, it logs a `setup needed` link holding a one-time setup token: see [Install](/install#get-the-setup-token).',
  'tachyon migrate': '`serve` runs the same migrations on startup, so you only need this to migrate without serving.',
  'tachyon health':
    'Asks a running server whether it is ready, or with `--live` whether it is alive. The container image runs it as its `HEALTHCHECK`: see [Deploy with Docker](/deploy/docker#check-its-health). It never connects to Postgres, and it works when the config file can\'t load.\n\nWithout `--url` it finds the server\'s address from `TACHYON_LISTEN`, then `listen` in the `--config` file (an unreadable file is an error), then `listen` in `./tachyon.toml` (errors there are ignored), then `127.0.0.1:3000`. `0.0.0.0` becomes `127.0.0.1` and `::` becomes `::1`. It sends one `GET` to `/readyz`, or `/healthz` with `--live`, and gives up after 3 seconds.\n\nOn a `200` it prints `ready` (`live` with `--live`) and exits 0. Otherwise it exits 1 and prints `not ready` with the failed checks, such as `not ready: migrations, schemas`, or the connection error. See [Health probes](/reference/http-api#health-probes) for what each check means.',
  'tachyon setup-token':
    'Replaces the setup token and prints a link to the admin\'s setup with the new token in it, such as `http://localhost:3000/admin/setup#token=…`. Use it when the `setup needed` log line has scrolled away, or on a server that didn\'t make the token: of servers that start together, only one does, and a server that restarts before setup can\'t show it again. Everything after `token=` is the token, for `POST /api/setup`.\n\nEach run retires the token before it, so only the last link works. It runs on the host, with the settings the server uses, and the link names `public_url`, or `http://localhost` and the listening port without it. Once any account exists it refuses, with `setup is done already: sign in, or ask an Admin for an account`. See [Install](/install#get-the-setup-token).',
  'tachyon schema': 'How to keep schemas in Git and move them between environments is in [Schema files](/schema-files).',
  'tachyon schema export': 'See [Schema files: Export](/schema-files#export).',
  'tachyon schema diff': 'See [Schema files: Compare with `diff`](/schema-files#compare-with-diff).',
  'tachyon schema apply': 'See [Schema files: Apply](/schema-files#apply).',
  'tachyon users':
    'Runs on the host, with the database settings the server uses, and never migrates: every applied migration, checksum included, has to match this binary, so run the same version as the server. It changes accounts the way hand-written SQL would, but checked and written to the audit log. The walk-through is [Recover a locked-out Admin](/recovery).',
  'tachyon users list': 'Prints each account\'s email, its role, and whether it is locked out, such as `locked for everyone until 2027-01-05T10:15:00Z` or `locked from 2 addresses`. `--json` prints the same as an array of `email`, `role` and `lockout`.',
  'tachyon users set-password':
    'On a terminal it asks for the password twice, without echo. Otherwise it reads one line from stdin, so a secrets manager can pipe it in. There is no `--password` flag or environment variable, on purpose. The password follows the API\'s rules, breach check included. In one transaction it sets the password, clears the account\'s lockouts, ends its sessions, revokes its API keys and preview tokens, and writes a `user.password_set` audit entry with the actor `host`. `--keep-keys` leaves the keys working, and the command says how many are live. See [Recover a locked-out Admin](/recovery#set-a-new-password).',
  'tachyon users make-admin':
    'Writes a `user.role_set` audit entry with the actor `host`. An account that is already an Admin is left alone. See [Recover a locked-out Admin](/recovery#promote-someone-instead).',
  'tachyon content':
    'Talks to a running server over HTTP with an API key, never to the database, and ignores `tachyon.toml`. How to keep content in a folder and in Git is in [Content as files](/content-files).',
  'tachyon content push': 'See [Content as files: First push](/content-files#first-push).',
  'tachyon content pull': 'See [Content as files: Pull](/content-files#pull).',
};

// Subcommand names from the "Commands:" section, minus clap's built-in `help`. A command line is
// indented exactly two spaces; wrapped description lines are indented further, so they never match.
const subcommands = (help) => {
  const section = help.split(/^Commands:\n/m)[1];
  if (!section) return [];
  return section
    .split(/\n(?!\s)/)[0]
    .split('\n')
    .map((line) => line.match(/^  (\S+)(?:\s{2,}|$)/)?.[1])
    .filter((name) => name && name !== 'help');
};

// Every --help runs before any file is touched, so a failing binary leaves the pages as they were.
const pages = [];
const walk = (path) => {
  const help = execFileSync(bin, [...path, '--help'], { encoding: 'utf8' })
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trimEnd();
  pages.push({ path, help });
  for (const sub of subcommands(help)) walk([...path, sub]);
};
walk([]);

mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(outDir)) if (/^tachyon(-.+)?\.md$/.test(file)) rmSync(join(outDir, file));

// The command's own one-line summary, then what the page holds: search results show
// this, and the summary alone ("TachyonCMS server") is too thin to choose a page by.
const describe = (command, help) =>
  `${command}: ${help.split('\n')[0].replace(/\.$/, '')}. Its usage and every option, as --help prints them.`;

pages.forEach(({ path, help }, order) => {
  const command = ['tachyon', ...path].join(' ');
  if (!intros[command]) console.warn(`gen-cli: no intro for \`${command}\`; add one to intros in gen-cli.mjs`);
  const intro = intros[command] ? `${intros[command]}\n\n` : '';
  writeFileSync(
    join(outDir, `${['tachyon', ...path].join('-')}.md`),
    `---
# Generated by docs/scripts/gen-cli.mjs from the tachyon binary. Edit the script, not this file.
title: ${JSON.stringify(command)}
description: ${JSON.stringify(describe(command, help))}
# No Edit page link: the next gen-cli run would overwrite an edit.
editUrl: false
sidebar:
  order: ${order + 1}
---

${intro}\`\`\`text
${help}
\`\`\`
`,
  );
});
