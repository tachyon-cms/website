# Admin screenshots

`capture.mjs` takes the admin screenshots the site shows (`public/media/admin/`) from a real TachyonCMS server. Every shot is the admin as it ships, in Chromium, with nothing edited afterwards. The one exception: the edit screen's footer prints the document's ID, a fresh UUID on every run, so that one line is blanked.

## Re-take them for a release

Run it once per release, against the release's own binary, so the pictures only ever show what that release ships. Taking them from `main` would show work that isn't out yet.

You need Docker running and the site's dependencies installed (`npm ci`, Node from `.nvmrc`). Then:

```sh
# The release binary, checked against its signed checksums (Apple silicon shown;
# use x86_64-apple-darwin or a Linux archive elsewhere).
V=0.6.0
gh release download "v$V" --repo tachyon-cms/tachyoncms --dir /tmp/tachyon-$V \
  -p "tachyon_${V}_aarch64-apple-darwin.tar.gz" -p checksums.txt
(cd /tmp/tachyon-$V && shasum -a 256 -c --ignore-missing checksums.txt && tar xzf tachyon_*.tar.gz)

node scripts/capture-admin/capture.mjs --bin /tmp/tachyon-$V/tachyon_${V}_aarch64-apple-darwin/tachyon
```

`--src <tachyoncms checkout>` uses that checkout's `target/debug/tachyon` instead, built after `npm --prefix admin run build`. Use it to try a change, not for the site.

It takes about a minute. It starts its own Postgres (`postgres:18`, or `CAPTURE_PG_IMAGE`) in a container on a free port, runs the server from a temp folder on another free port, and removes the container and the folder when it's done, even when a step fails. Nothing else on the machine is touched.

Then:

1. Look at every image in `public/media/admin/`. Anything a screen shows has to be in the release notes for that version.
2. `npm test` checks that `shots.json` matches the files. If a screen changed height, `src/content/features/admin.md` gives the old size, and the test names it.
3. Read the alt text and captions where the shots are used (`src/content/features/admin.md`, `src/components/home/Editors.astro`) against the new pictures, and fix any that no longer describe them.

## What it makes

A fresh install, set up through the wizard with the Blog template, then seeded through the API as a small made-up bakery: twelve posts (three with an excerpt, two drafts), three categories, five pictures and an About page. The pictures are flat scenes drawn by `pictures.mjs`, so there's no photo or third-party image in any shot. Names and emails are invented and use `example.com`.

The browser is 1280 x 800 at 2x, light theme, `en-US`, America/Denver. Times the server writes, such as a list's Updated column and the scheduled date (tomorrow at 7:00), come from the day you run it.

| Shot | Screen |
|---|---|
| `s01-setup` | Setup wizard: the first Admin's account |
| `s02-start-with` | Setup wizard: Blog, Business, Docs or nothing |
| `s03-dashboard` | Dashboard and the menu |
| `s04-list` | Posts list: status tabs, search, three picked for a bulk action |
| `s05-edit` | Edit screen with the publish box |
| `s06-schedule`, `s06-scheduled` | The schedule picker, then "Scheduled for ..." |
| `s07-someone-saved` | "Changed since you opened it" |
| `s08-library`, `s08-focal-point` | Media library grid; Edit image with the focal point |
| `s09-content-types`, `s09-builder` | Content types; the builder with the editor view |
| `s10-review` | Review changes, with counts |
| `s11-field-settings` | A field's settings |
| `s12-upload` | Upload with required alt text |
| `s13-rich-text` | Rich text with a table and an image |

Each is written as `<id>.png` at 1600 px wide (the fallback, and what the figure links to) plus `<id>-680`, `-1000` and `-1600` in AVIF and WebP, the widths the blog's infographics use. `shots.json` records each size and the version shown, and `src/components/Shot.astro` reads it.

To add a shot, add its steps to `shots.mjs`, following the selectors in the admin's own e2e tests (`admin/e2e` in tachyoncms), and call `shot('<id>')`.
