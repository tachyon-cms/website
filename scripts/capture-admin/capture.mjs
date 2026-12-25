// Captures the admin screenshots the site shows, from a real TachyonCMS server.
//
//   node scripts/capture-admin/capture.mjs --bin <path to tachyon>
//   node scripts/capture-admin/capture.mjs --src <tachyoncms checkout>   (its target/debug/tachyon)
//
// Starts Postgres in a Docker container of its own on a free port, runs the binary against
// it from a temp folder, sets the install up through the wizard, seeds a small bakery's blog
// (shots.mjs), and drives Chromium through each screen. The container, database and temp
// folder are gone afterwards, whatever happens. See README.md beside this file.
//
// Writes public/media/admin/<id>.png (1600 wide, the fallback and the full-size link),
// <id>-<width>.avif and .webp at the blog's widths, and shots.json with each shot's size
// and the version it shows.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, request } from '@playwright/test';
import sharp from 'sharp';
import { WIDTHS } from '../post-graphics/variants.mjs';
import { drawPictures } from './pictures.mjs';
import flow from './shots.mjs';

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);
const bin = arg('--bin') ?? (arg('--src') && join(resolve(arg('--src')), 'target/debug/tachyon'));
if (!bin) throw new Error('usage: node scripts/capture-admin/capture.mjs --bin <tachyon> | --src <tachyoncms checkout>');

const about = execFileSync(bin, ['--version'], { encoding: 'utf8' }).trim();
if (!/admin: built/.test(about)) throw new Error(`${bin} has no admin built in:\n${about}`);
const version = `v${about.match(/^tachyon (\S+)/)[1]}`;

const OUT = fileURLToPath(new URL('../../public/media/admin/', import.meta.url));
// The admin at a laptop's size, at 2x: wide enough for the builder's editor view
// (it moves to a tab under 1100 px), and sharp at the site's widest figure.
const VIEW = { width: 1280, height: 800 };
const PG_IMAGE = process.env.CAPTURE_PG_IMAGE ?? 'postgres:18';

const freePort = () =>
  new Promise((done, fail) => {
    const s = createServer().on('error', fail);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => done(port));
    });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const dir = mkdtempSync(join(tmpdir(), 'tachyon-shots-'));
const container = `tachyon-site-shots-${process.pid}`;
let server, browser;
const sizes = {};

try {
  const pgPort = await freePort();
  docker('run', '-d', '--rm', '--name', container, '-e', 'POSTGRES_USER=tachyon', '-e', 'POSTGRES_PASSWORD=tachyon',
    '-e', 'POSTGRES_DB=tachyon', '-p', `127.0.0.1:${pgPort}:5432`, PG_IMAGE);
  // pg_isready answers during the image's init restart too, so wait for a real query.
  for (let i = 0; ; i++) {
    try {
      docker('exec', container, 'psql', '-U', 'tachyon', '-h', '127.0.0.1', '-c', 'select 1');
      break;
    } catch {
      if (i > 120) throw new Error('Postgres did not start');
      await sleep(500);
    }
  }

  const port = await freePort();
  const base = `http://localhost:${port}`;
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TACHYON_DATABASE_URL: `postgres://tachyon:tachyon@127.0.0.1:${pgPort}/tachyon`,
    TACHYON_LISTEN: `127.0.0.1:${port}`,
    TACHYON_PUBLIC_URL: base,
    // No calls to the breach-check service from a capture run.
    TACHYON_AUTH__BREACH_CHECK: 'false',
    TACHYON_STORAGE__DEFAULT__ADAPTER: 'local',
    TACHYON_STORAGE__DEFAULT__ROOT: join(dir, 'uploads'),
    TACHYON_UPLOADS__TEMP_DIR: join(dir, 'tmp'),
  };
  // In the temp folder, so no tachyon.toml nearby is read.
  execFileSync(bin, ['migrate'], { cwd: dir, env, stdio: 'pipe' });
  server = spawn(bin, ['serve'], { cwd: dir, env, stdio: 'ignore' });
  for (let i = 0; ; i++) {
    if (server.exitCode !== null) throw new Error(`tachyon serve exited with ${server.exitCode}`);
    try {
      if ((await fetch(`${base}/api/setup`, { signal: AbortSignal.timeout(1000) })).ok) break;
    } catch {
      // not listening yet
    }
    if (i > 300) throw new Error(`tachyon serve didn't answer on ${base}`);
    await sleep(100);
  }

  mkdirSync(join(dir, 'pictures'));
  const pictures = await drawPictures(join(dir, 'pictures'));
  mkdirSync(OUT, { recursive: true });

  browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: VIEW, deviceScaleFactor: 2, timezoneId: 'America/Denver', locale: 'en-US', baseURL: base,
    colorScheme: 'light', reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const api = await request.newContext({ baseURL: base, extraHTTPHeaders: { origin: base } });

  /** Saves the viewport as shot `id`, in every size the site serves. */
  const shot = async (id, p = page) => {
    await p.evaluate(() => document.fonts.ready);
    // A blinking caret or a hover would make two runs differ.
    await p.mouse.move(0, 0);
    await p.waitForTimeout(400);
    // The edit screen's footer prints the document's ID, a fresh UUID every run: blanked,
    // so two runs match and no meaningless ID ends up on the site.
    await p.evaluate(() => {
      for (const el of document.querySelectorAll('p')) if (/^ID [0-9a-f-]{36}$/.test(el.textContent.trim())) el.style.visibility = 'hidden';
    });
    const png = await p.screenshot({ caret: 'hide', animations: 'disabled' });
    const full = sharp(png).resize({ width: 1600 });
    const { width, height } = await full.clone().png({ compressionLevel: 9 }).toFile(join(OUT, `${id}.png`));
    for (const w of WIDTHS) {
      await sharp(png).resize({ width: w }).avif({ quality: 60, effort: 9 }).toFile(join(OUT, `${id}-${w}.avif`));
      await sharp(png).resize({ width: w }).webp({ quality: 82, effort: 6 }).toFile(join(OUT, `${id}-${w}.webp`));
    }
    sizes[id] = { width, height };
    console.log(`${id.padEnd(20)} ${p.url().replace(base, '')}`);
  };

  await flow({ page, context, api, shot, pictures });

  writeFileSync(join(OUT, 'shots.json'), JSON.stringify({ version, widths: WIDTHS, shots: sizes }, null, 2) + '\n');
  console.log(`${Object.keys(sizes).length} shots of ${version} in ${OUT}`);
} finally {
  await browser?.close();
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise((r) => server.once('exit', r));
  }
  try {
    docker('rm', '-f', container);
  } catch {
    // never started
  }
  rmSync(dir, { recursive: true, force: true });
}
