import { expect, test } from '@playwright/test';

// The admin screenshots and the click-to-load videos.

test('/product/admin shows five admin screenshots, sized, described and lazy', async ({ page }) => {
  await page.goto('/product/admin');
  const shots = page.locator('main figure.shot img');
  await expect(shots).toHaveCount(5);
  for (const img of await shots.all()) {
    expect((await img.getAttribute('alt'))?.length).toBeGreaterThan(40);
    await expect(img).toHaveAttribute('width', '1600');
    await expect(img).toHaveAttribute('height', /^\d+$/);
    await expect(img).toHaveAttribute('loading', 'lazy');
  }
  // Each one loads when it's scrolled to.
  const first = shots.first();
  await first.scrollIntoViewIfNeeded();
  await expect.poll(() => first.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('the home page shows the edit screen', async ({ page }) => {
  await page.goto('/');
  const img = page.locator('#editors figure.shot img');
  await expect(img).toHaveAttribute('src', '/media/admin/s05-edit.png');
  await expect(img).toHaveAttribute('loading', 'lazy');
});

for (const [path, id] of [
  ['/product/admin', 'CTrZJ0NiUQ4'],
  ['/why', '456ED-JQUus'],
  ['/product/content-types-builder', 'E45Y1dKqLbU'],
  ['/product/content-as-files', 'sGIyjDEV-n4'],
]) {
  test(`${path}: the video asks YouTube for nothing until it's played, then plays from youtube-nocookie`, async ({ page }) => {
    const outside: string[] = [];
    page.on('request', (r) => {
      if (/youtube|ytimg|googlevideo/.test(new URL(r.url()).hostname)) outside.push(r.url());
    });
    await page.goto(path);
    const play = page.locator(`a[data-youtube="${id}"]`);
    await play.scrollIntoViewIfNeeded();
    await expect(play).toHaveAttribute('href', `https://www.youtube.com/watch?v=${id}`);
    await page.waitForLoadState('networkidle');
    expect(outside).toEqual([]);

    // By keyboard: the poster is a link, so Enter plays it.
    await play.focus();
    await page.keyboard.press('Enter');
    const frame = page.locator('figure.video iframe');
    await expect(frame).toHaveAttribute('src', new RegExp(`^https://www\\.youtube-nocookie\\.com/embed/${id}\\?`));
    await expect(frame).toBeFocused();
  });
}

test('the CSP lets the YouTube player in, and nothing else from YouTube', async ({ request }) => {
  const csp = (await request.get('/product/admin')).headers()['content-security-policy'] ?? '';
  expect(csp).toMatch(/frame-src [^;]*https:\/\/www\.youtube-nocookie\.com/);
  expect(csp).not.toMatch(/(script|img|connect)-src [^;]*youtube/);
});
