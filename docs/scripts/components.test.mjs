// Guards for what pages put in front of readers beyond text: asides, images and videos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const docs = fileURLToPath(new URL("../", import.meta.url));
const files = (dir, re) =>
  existsSync(join(docs, dir))
    ? readdirSync(join(docs, dir), { recursive: true })
        .filter((f) => re.test(f))
        .map((f) => join(docs, dir, f))
    : [];

// Starlight's four: caution for cost, data loss and security; the style guide says when.
test("every aside is note, tip, caution or danger", () => {
  const bad = [];
  for (const file of files("src/content/docs", /\.mdx?$/)) {
    let fence = null;
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        const f = line.match(/^(`{3,}|~{3,})/);
        if (f && (!fence || line.trim() === fence)) fence = fence ? null : f[1];
        else if (!fence && /^:::\s*[a-z]/i.test(line) && !/^:::(note|tip|caution|danger)(\[[^\]]*\])?\s*$/.test(line)) {
          bad.push(`${file.slice(docs.length)}:${i + 1}: ${line}`);
        }
      });
  }
  assert.deepEqual(bad, []);
});

// Screenshots and posters go through astro:assets, which makes AVIF and WebP from
// them; the source still has to be small enough to keep in git.
test("every image source is under 120 KB", () => {
  const big = files("src/assets", /\.(png|jpe?g|webp|avif|gif)$/i)
    .map((f) => [f.slice(docs.length), statSync(f).size])
    .filter(([, size]) => size > 120 * 1024)
    .map(([f, size]) => `${f}: ${Math.round(size / 1024)} KB`);
  assert.deepEqual(big, []);
});

const videos = files("public/media/video", /\.mp4$/);

test("there is at least one video, so the checks below check something", () => {
  assert.ok(videos.length > 0);
});

for (const mp4 of videos) {
  const slug = basename(mp4, ".mp4");
  test(`${slug} has captions, a poster and fits a Workers static asset`, () => {
    const vtt = join(docs, "public/media/video", `${slug}.vtt`);
    assert.ok(existsSync(vtt), "no .vtt captions");
    assert.match(readFileSync(vtt, "utf8"), /^WEBVTT\n\n\d{2}:\d{2}:\d{2}\.\d{3} --> /);
    assert.ok(existsSync(join(docs, "src/assets/video", `${slug}.webp`)), "no src/assets/video poster");
    // Workers static assets take files up to 25 MiB.
    assert.ok(statSync(mp4).size < 25 * 1024 * 1024, "over 25 MiB");
  });

  test(`${slug} can start playing before it has all downloaded`, () => {
    // faststart: the index (moov) comes before the media (mdat).
    const head = readFileSync(mp4).subarray(0, 1024 * 1024).toString("latin1");
    const moov = head.indexOf("moov");
    const mdat = head.indexOf("mdat");
    assert.ok(moov > 0 && (mdat < 0 || moov < mdat), "moov after mdat: re-encode with -movflags +faststart");
  });
}
