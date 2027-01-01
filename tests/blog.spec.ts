import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { overflowing } from './fit';

// Each post with the moment it goes out, newest first, read from the posts themselves. One
// dated later is left out of the build until then, as isPublished leaves it, so it's checked
// only once it's out: a hand-kept list broke the build on every scheduled post's day.
const dir = fileURLToPath(new URL('../src/content/blog/', import.meta.url));
const dated: [string, string][] = readdirSync(dir)
  .filter((f) => f.endsWith('.md'))
  .map((f): [string, string] => {
    const day = /^date:\s*(\S+)\s*$/m.exec(readFileSync(join(dir, f), 'utf8'))?.[1];
    if (!day) throw new Error(`${f} has no date`);
    return [`/blog/${f.slice(0, -3)}`, new Date(day).toISOString()];
  })
  .filter(([, day]) => new Date(day) <= new Date())
  .sort(([, a], [, b]) => b.localeCompare(a));
const posts = dated.map(([path]) => path);

test('/blog lists every post and marks Blog in the nav', async ({ page }) => {
  await page.goto('/blog');
  await expect(page.locator('h1')).toHaveCount(1);
  for (const path of posts) await expect(page.locator(`main a[href="${path}"]`)).toBeVisible();
  await expect(page.locator('header nav a[href="/blog"]:visible')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('main a[href="/rss.xml"]')).toBeVisible();
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'website');
  await expect(page.locator('meta[property="article:published_time"]')).toHaveCount(0);
});

test('the home page shows the latest posts', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#latest a[href^="/blog/"]')).toHaveCount(3);
  for (const path of posts.slice(0, 3)) await expect(page.locator(`#latest a[href="${path}"]`)).toBeVisible();
});

for (const [path, day] of dated) {
  test(`${path} has its card for social previews, an infographic and share links`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    const slug = path.split('/').pop();
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `https://tachyoncms.com/media/blog/${slug}/card.png`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
    await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute('content', day);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
    const card = await page.request.get(`/media/blog/${slug}/card.png`);
    expect(card.ok()).toBe(true);
    const infographic = page.locator(`main img[src="/media/blog/${slug}/infographic.png"]`);
    await expect(infographic).toHaveAttribute('alt', /.{40,}/);
    // Served as AVIF or WebP at the width the screen needs; the PNG stays the download.
    for (const type of ['avif', 'webp']) {
      const srcset = await page.locator(`main picture source[type="image/${type}"]`).getAttribute('srcset');
      for (const [url] of (srcset ?? '').split(', ').map((s) => s.split(' '))) expect((await page.request.get(url)).ok(), url).toBe(true);
    }
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', `https://tachyoncms.com/media/blog/${slug}/card.png`);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('a[href^="https://x.com/intent/post?url=https%3A%2F%2Ftachyoncms.com%2Fblog%2F"]')).toBeVisible();
    await expect(page.locator('a[href^="https://www.linkedin.com/sharing/share-offsite/"]')).toBeVisible();
  });
}

test('copy link puts the post URL on the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(posts[0]);
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status')).toHaveText('Link copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`https://tachyoncms.com${posts[0]}`);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a post hides the copy button it could not run', async ({ page }) => {
    await page.goto(posts[0]);
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeHidden();
    await expect(page.locator('a[href^="https://x.com/intent/post"]')).toBeVisible();
  });
});

for (const width of [320, 390]) {
  test(`the blog fits a ${width} px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ['/blog', ...posts]) {
      await page.goto(path);
      expect(await overflowing(page), path).toEqual([]);
    }
  });
}

test('the feed carries each post in full, and says what it is', async ({ request }) => {
  const res = await request.get('/rss.xml');
  expect(res.headers()['content-type']).toBe('application/rss+xml; charset=utf-8');
  const xml = await res.text();
  expect(xml).toContain('<atom:link href="https://tachyoncms.com/rss.xml" rel="self" type="application/rss+xml"/>');
  expect(xml).toContain('<language>en-gb</language>');
  expect(xml).toMatch(/<lastBuildDate>[^<]+<\/lastBuildDate>/);
  expect(xml.match(/<content:encoded>/g)).toHaveLength(posts.length);
  // Two posts went out on 28 October; they still have an order.
  expect(new Set(xml.match(/<pubDate>[^<]+<\/pubDate>/g)).size).toBe(posts.length);
});

test('every link, image and srcset candidate in the feed names the site', async ({ request }) => {
  const xml = await (await request.get('/rss.xml')).text();
  const html = xml.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const urls = [...html.matchAll(/\b(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  const sets = [...html.matchAll(/\bsrcset="([^"]*)"/g)].flatMap((m) => m[1].split(',').map((c) => c.trim().split(/\s+/)[0]));
  expect(sets.length).toBeGreaterThan(0);
  for (const url of [...urls, ...sets]) expect(url, url).toMatch(/^(https?:|mailto:|#)/);
});
