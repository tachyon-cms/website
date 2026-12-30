import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { overflowing } from '../../tests/fit';

// The brand tokens as the browser reports them, rgb(r, g, b).
const token = (name: string) => {
  const css = readFileSync(new URL('../../src/brand/tokens.css', import.meta.url), 'utf8');
  const hex = css.match(new RegExp(`${name}:\\s*#([0-9a-f]{6})`, 'i'))![1];
  return `rgb(${[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
};

const topics = [
  { label: 'Docs', link: '/' },
  { label: 'Tutorials', link: '/tutorials' },
  { label: 'Reference', link: '/reference' },
  { label: 'CLI', link: '/cli' },
];

const tabs = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Topics' });

test('each topic tab links to its topic root', async ({ page }) => {
  await page.goto('/');
  for (const { label, link } of topics) {
    await expect(tabs(page).getByRole('link', { name: label, exact: true })).toHaveAttribute('href', link);
  }
});

test('the header links back to the website and to GitHub', async ({ page }) => {
  await page.goto('/reference');
  await expect(page.locator('header').getByRole('link', { name: 'tachyoncms.com', exact: true })).toHaveAttribute(
    'href',
    'https://tachyoncms.com',
  );
  await expect(page.locator('header').getByRole('link', { name: 'TachyonCMS on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/tachyon-cms',
  );
});

for (const { label, link } of topics) {
  test(`the ${label} tab is the current one on ${link}`, async ({ page }) => {
    await page.goto(link);
    await expect(tabs(page).locator('[aria-current]')).toHaveCount(1);
    await expect(tabs(page).getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
  });
}

test('a page under /reference shows only the Reference sidebar', async ({ page }) => {
  await page.goto('/reference');
  const hrefs = await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) expect(href).toMatch(/^\/reference(\/|$)/);
});

test('a nested Docs page marks the Docs tab current with aria-current="true"', async ({ page }) => {
  await page.goto('/deploy/docker');
  await expect(tabs(page).locator('[aria-current]')).toHaveCount(1);
  await expect(tabs(page).getByRole('link', { name: 'Docs', exact: true })).toHaveAttribute('aria-current', 'true');
});

test('a nested Docs page shows only the Docs sidebar', async ({ page }) => {
  await page.goto('/deploy/docker');
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  const hrefs = await sidebar.getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs).toContain('/deploy/docker');
  expect(hrefs).toContain('/access-rules');
  for (const href of hrefs) expect(href).not.toMatch(/^\/(tutorials|reference|cli)(\/|$)/);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute('href', '/deploy/docker');
});

test('a tutorial marks the Tutorials tab current and shows only the Tutorials sidebar', async ({ page }) => {
  await page.goto('/tutorials/build-a-blog');
  await expect(tabs(page).locator('[aria-current]')).toHaveCount(1);
  await expect(tabs(page).getByRole('link', { name: 'Tutorials', exact: true })).toHaveAttribute('aria-current', 'true');
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  const hrefs = await sidebar.getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual(['/tutorials', '/tutorials/info-website', '/tutorials/info-website-with-blog', '/tutorials/build-a-blog']);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute('href', '/tutorials/build-a-blog');
});

test('a reference page marks the Reference tab current and shows only the Reference sidebar', async ({ page }) => {
  await page.goto('/reference/http-api');
  await expect(tabs(page).locator('[aria-current]')).toHaveCount(1);
  await expect(tabs(page).getByRole('link', { name: 'Reference', exact: true })).toHaveAttribute('aria-current', 'true');
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  const hrefs = await sidebar.getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual([
    '/reference',
    '/reference/http-api',
    '/reference/http-api/auth',
    '/reference/http-api/users-and-roles',
    '/reference/http-api/collections',
    '/reference/http-api/documents',
    '/reference/http-api/drafts-and-history',
    '/reference/http-api/uploads',
    '/reference/field-types',
    '/reference/query-parameters',
    '/reference/filters',
    '/reference/config',
    '/reference/errors',
    '/reference/limits',
    '/reference/glossary',
    '/reference/packages/live-preview',
    '/reference/packages/live-preview-react',
    '/reference/packages/live-preview-vue',
  ]);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute('href', '/reference/http-api');
});

test('a generated CLI page marks the CLI tab current and lists every command in the CLI sidebar', async ({ page }) => {
  await page.goto('/cli/tachyon-schema-diff');
  await expect(tabs(page).locator('[aria-current]')).toHaveCount(1);
  await expect(tabs(page).getByRole('link', { name: 'CLI', exact: true })).toHaveAttribute('aria-current', 'true');
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  const hrefs = await sidebar.getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href')));
  expect(hrefs).toEqual([
    '/cli',
    '/cli/tachyon',
    '/cli/tachyon-serve',
    '/cli/tachyon-migrate',
    '/cli/tachyon-schema',
    '/cli/tachyon-schema-export',
    '/cli/tachyon-schema-diff',
    '/cli/tachyon-schema-apply',
    '/cli/tachyon-setup-token',
    '/cli/tachyon-content',
    '/cli/tachyon-content-push',
    '/cli/tachyon-content-pull',
  ]);
  await expect(sidebar.locator('a[aria-current="page"]')).toHaveAttribute('href', '/cli/tachyon-schema-diff');
  await expect(page.locator('pre').first()).toContainText('Usage: tachyon schema diff [OPTIONS] <FILE>');
});

test('search opens with Cmd/Ctrl+K', async ({ page }) => {
  await page.goto('/');
  // The shortcut is wired up by a module script; wait for it before pressing.
  await page.waitForLoadState('load');
  await page.keyboard.press('ControlOrMeta+k');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('search loads its UI only when asked, then finds pages', async ({ page }) => {
  const ui: string[] = [];
  page.on('request', (r) => r.url().includes('/ui-core.') && ui.push(r.url()));
  await page.goto('/');
  await page.waitForLoadState('load');
  await page.waitForTimeout(500);
  expect(ui).toEqual([]);
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('textbox', { name: 'Search' })).toBeFocused();
  await dialog.getByRole('textbox', { name: 'Search' }).fill('access rules');
  await expect(dialog.getByRole('link', { name: /access rules/i }).first()).toBeVisible();
  expect(ui).toHaveLength(1);
});

test('"Edit page" points at the website repo', async ({ page }) => {
  await page.goto('/reference');
  await expect(page.getByRole('link', { name: /edit page/i })).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/tachyon-cms\/website\/edit\/main\/docs\//,
  );
});

test('the docs are dark only, even with the OS and a stored choice set to light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => localStorage.setItem('starlight-theme', 'light'));
  for (const link of ['/', '/cli', '/access-rules']) {
    await page.goto(link);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('starlight-theme-select, [data-theme-toggle]')).toHaveCount(0);
    const bg = await page.evaluate(() =>
      [document.documentElement, document.body].map((el) => getComputedStyle(el).backgroundColor),
    );
    expect(bg, link).toEqual(['rgb(12, 13, 13)', 'rgb(12, 13, 13)']);
  }
  // Code blocks sit on the panel colour in the one dark theme, whatever the OS asks for.
  await expect(page.locator('.expressive-code pre').first()).toHaveCSS('background-color', 'rgb(17, 19, 21)');
});

test('code blocks ship one dark theme, with nothing to switch to', async ({ page }) => {
  await page.goto('/access-rules');
  const themed = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((s) => [...s.cssRules].map((r) => r.cssText))
      .filter((t) => t.includes('.expressive-code') && /prefers-color-scheme|data-theme="light"/.test(t)),
  );
  expect(themed).toEqual([]);
});

// The site's code samples colour JSON keys --c-blue-soft and strings --c-code-string;
// the docs add --c-blue for literals such as true, so a boolean never reads as an error.
test('code blocks colour keys, strings and booleans with the brand code tokens', async ({ page }) => {
  await page.goto('/reference/http-api/documents');
  const colours = await page
    .locator('.expressive-code pre')
    .filter({ hasText: '"conditional"' })
    .first()
    .evaluate((pre) => {
      const of = (text: string) => {
        const span = [...pre.querySelectorAll('span')].find((s) => s.children.length === 0 && s.textContent!.replace(/"/g, '') === text);
        return span ? getComputedStyle(span).color : `no span "${text}"`;
      };
      return { key: of('create'), string: of('conditional'), boolean: of('true'), plain: getComputedStyle(pre).color };
    });
  expect(colours).toEqual({
    key: token('--c-blue-soft'),
    string: token('--c-code-string'),
    boolean: token('--c-blue'),
    plain: token('--c-code'),
  });
});

test('the header carries the mark and the wordmark, like the site header', async ({ page }) => {
  await page.goto('/reference');
  const brand = page.locator('header a.brand');
  await expect(brand).toHaveAttribute('href', '/');
  await expect(brand).toHaveText('TachyonCMS');
  await expect(brand.locator('svg.mark .stroke')).toHaveCount(3);
  // The old <img> logo is gone: the mark is inline so it can draw itself in.
  await expect(page.locator('header img')).toHaveCount(0);
  await expect(page.locator('header').getByRole('button', { name: /search/i })).toBeVisible();
});

test('the header mark draws itself in on load, and pointing at it replays the draw', async ({ page }) => {
  await page.goto('/');
  const mark = page.locator('header .brand .mark');
  await expect(mark).toHaveClass(/\bdraw\b/);
  await expect(page.locator('html')).not.toHaveClass(/\bmark-pending\b/);
  const stroke = mark.locator('.stroke').first();
  await expect.poll(() => stroke.evaluate((p) => getComputedStyle(p).strokeDashoffset)).toBe('0px');
  await page.evaluate(() => {
    (window as any).draws = 0;
    addEventListener('animationstart', (e) => e.animationName.endsWith('mark-draw') && (window as any).draws++);
  });
  await page.locator('header .brand').hover();
  await expect.poll(() => page.evaluate(() => (window as any).draws)).toBe(3);
});

test('with reduced motion the header mark is drawn from the start', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const running = await page.evaluate(
    () => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest('.mark')).length,
  );
  expect(running).toBe(0);
  const offsets = await page
    .locator('header .brand .mark .stroke')
    .evaluateAll((paths) => paths.map((p) => getComputedStyle(p).strokeDashoffset));
  expect(offsets).toEqual(['0px', '0px', '0px']);
});

test('the docs preload Inter 400 and 600 and Geist Mono 400, and nothing else', async ({ page }) => {
  await page.goto('/access-rules');
  const preloads = await page
    .locator('link[rel="preload"][as="font"]')
    .evaluateAll((ls) => ls.map((l) => new URL((l as HTMLLinkElement).href).pathname));
  const faces = await page.evaluate(() =>
    [...document.styleSheets]
      .flatMap((s) => [...s.cssRules])
      .filter((r) => r instanceof CSSFontFaceRule)
      .map((r) => ({
        family: r.style.getPropertyValue('font-family').replace(/"/g, ''),
        weight: r.style.getPropertyValue('font-weight'),
        src: r.style.getPropertyValue('src'),
      })),
  );
  const preloaded = (family: string) =>
    faces
      .filter((f) => f.family.startsWith(family) && !f.family.includes('fallback') && preloads.some((p) => f.src.includes(p)))
      .map((f) => f.weight)
      .sort();
  expect(preloaded('Inter')).toEqual(['400', '600']);
  expect(preloaded('Geist Mono')).toEqual(['400']);
  expect(preloads).toHaveLength(3);
});

// Only the preloaded faces: Inter 400 or 600 (headings, bold and table headers at 600)
// and Geist Mono 400. A 700 bold would fetch an unpreloaded face or be synthesised.
test('docs pages set type in the preloaded weights', async ({ page }) => {
  const found: string[] = [];
  for (const link of ['/', '/access-rules', '/reference/http-api', '/reference/field-types', '/cli/tachyon-schema-apply']) {
    await page.goto(link);
    const off = await page.locator('body').evaluate((body) =>
      [...body.querySelectorAll('*')]
        .filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
        .map((el) => ({ el, css: getComputedStyle(el) }))
        .filter(({ css }) => {
          const family = css.fontFamily.split(',')[0];
          if (family.includes('Geist Mono')) return css.fontWeight !== '400';
          if (family.includes('Inter')) return !['400', '600'].includes(css.fontWeight);
          return true;
        })
        .map(({ el, css }) => `${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} ${css.fontFamily.split(',')[0]} ${css.fontWeight}`),
    );
    found.push(...[...new Set(off)].map((o) => `${link}: ${o}`));
  }
  expect(found).toEqual([]);
});

// On a phone the header has no room for GitHub or the site link, so both live in the
// menu, below the sidebar.
test('on a phone, the menu reaches GitHub and tachyoncms.com', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/access-rules');
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.locator('#starlight__sidebar');
  for (const [name, href] of [
    ['TachyonCMS on GitHub', 'https://github.com/tachyon-cms'],
    ['tachyoncms.com', 'https://tachyoncms.com'],
  ]) {
    const link = menu.getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeInViewport();
  }
  // Tab reaches the site link too, not only the pointer.
  await menu.getByRole('link', { name: 'TachyonCMS blog feed', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(menu.getByRole('link', { name: 'tachyoncms.com', exact: true })).toBeFocused();
});

// 320 px is the WCAG reflow width; 390 is a common phone.
for (const width of [320, 390]) {
  test(`nothing runs off the side of a ${width} px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const link of [...topics.map((t) => t.link), '/access-rules', '/deploy/docker', '/drafts', '/sign-in', '/project/write-docs', '/tutorials/build-a-blog', '/reference/http-api', '/reference/http-api/documents', '/reference/field-types', '/reference/errors', '/cli/tachyon-schema-apply']) {
      await page.goto(link);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), link).toBeLessThanOrEqual(0);
      expect(await overflowing(page), link).toEqual([]);
    }
  });
}

test.describe('without JS', () => {
  test.use({ javaScriptEnabled: false });

  test('the page renders dark, with no theme picker', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('starlight-theme-select, [data-theme-toggle]')).toHaveCount(0);
  });

  test('the header mark is drawn', async ({ page }) => {
    await page.goto('/');
    const offsets = await page
      .locator('header .brand .mark .stroke')
      .evaluateAll((paths) => paths.map((p) => getComputedStyle(p).strokeDashoffset));
    expect(offsets).toEqual(['0px', '0px', '0px']);
  });
});

// The site's still page header, slimmer: grid, glow and frozen streaks behind the
// title of each topic root, and nowhere else.
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    for (const { link } of topics) {
      test(`${link} opens on a still streak band, clear of the title`, async ({ page }) => {
        await page.goto(link);
        const band = page.locator('main .topic-band');
        await expect(band).toBeVisible();
        const streaks = band.locator('.streaks g:visible');
        expect(await streaks.count()).toBeGreaterThan(0);
        // Every visible streak sits above the title, so none runs through its words.
        const top = await page.locator('main h1').evaluate((h) => h.getBoundingClientRect().top);
        for (const box of await streaks.evaluateAll((gs) => gs.map((g) => g.getBoundingClientRect().bottom))) {
          expect(box).toBeLessThan(top);
        }
        // Still, and slimmer than the site's page header.
        const moving = await page.evaluate(
          () => document.getAnimations().filter((a) => (a.effect as KeyframeEffect | null)?.target?.closest?.('.topic-band')).length,
        );
        expect(moving).toBe(0);
        expect(await band.locator('[style]').count()).toBe(0);
        const height = await band.evaluate((b) => b.getBoundingClientRect().height);
        expect(height).toBeLessThan(viewport.width > 800 ? 260 : 240);
      });
    }
  });
}

test('pages below a topic root have no streak band', async ({ page }) => {
  for (const link of ['/access-rules', '/reference/http-api', '/tutorials/build-a-blog']) {
    await page.goto(link);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('.topic-band')).toHaveCount(0);
  }
});

test('docs pages unfurl with the brand social card', async ({ page }) => {
  for (const link of ['/', '/access-rules', '/reference/http-api']) {
    await page.goto(link);
    const meta = (key: string) => page.locator(`meta[property="${key}"]`);
    await expect(meta('og:image')).toHaveAttribute('content', 'https://tachyoncms.com/brand/social-preview.png');
    await expect(meta('og:image:width')).toHaveAttribute('content', '1200');
    await expect(meta('og:image:height')).toHaveAttribute('content', '630');
    await expect(meta('og:image:alt')).toHaveAttribute('content', /^TachyonCMS: .{40,}/);
    await expect(meta('og:image')).toHaveCount(1);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
  }
});

test('the docs CSP allows nothing inline but what this build hashed', async ({ request }) => {
  const res = await request.get('/install');
  const csp = res.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).not.toContain('unsafe-inline');
  expect(csp).not.toContain('style-src-attr');
  expect(res.headers()['content-type']).toBe('text/html; charset=utf-8');
  expect(res.headers()['x-frame-options']).toBe('DENY');
  expect(res.headers()['cross-origin-embedder-policy']).toBe('require-corp');
});

test('pages render with no CSP violations, search included', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (m) => /Content Security Policy|Refused to/i.test(m.text()) && violations.push(m.text()));
  await page.goto('/uploads');
  // Code tokens keep their colours without style attributes.
  const token = page.locator('.expressive-code .ec-line span[class^="sa"]').first();
  await expect(token).not.toHaveCSS('color', await page.locator('.expressive-code pre').first().evaluate((e) => getComputedStyle(e).color));
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Search' }).fill('upload');
  await expect(page.getByRole('dialog').getByRole('link').first()).toBeVisible();
  expect(violations).toEqual([]);
});

test('a trailing slash moves permanently to the page', async ({ request }) => {
  const res = await request.get('/install/', { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers().location).toBe('/install');
});

test('a request for Markdown gets the page as Markdown, and the HTML says where it is', async ({ request }) => {
  const md = await request.get('/install', { headers: { Accept: 'text/markdown' } });
  expect(md.headers()['content-type']).toBe('text/markdown; charset=utf-8');
  expect(await md.text()).toMatch(/^# Install\n/);
  const html = await request.get('/install');
  expect(html.headers().link).toContain('</install.md>; rel="alternate"; type="text/markdown"');
  expect(html.headers().vary).toContain('Accept');
  expect((await request.get('/install.md')).headers().link).toMatch(/<[^>]*\/install>; rel="canonical"/);
  expect(await (await request.get('/', { headers: { Accept: 'text/markdown' } })).text()).toMatch(/^# TachyonCMS docs\n/);
});

test('the files for crawlers, agents and security reports are there', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://docs.tachyoncms.com/sitemap-index.xml');
  expect(robots).toContain('Content-Signal: search=yes, ai-input=yes, ai-train=yes');
  const sitemap = await request.get('/sitemap.xml', { maxRedirects: 0 });
  expect(sitemap.status()).toBe(301);
  expect(sitemap.headers().location).toBe('/sitemap-index.xml');
  expect(await (await request.get('/.well-known/security.txt')).text()).toContain('Contact: mailto:security@tachyoncms.com');
  expect(await (await request.get('/llms-full.txt')).text()).toContain('# Content as files');
  for (const icon of ['/favicon.ico', '/apple-touch-icon.png', '/site.webmanifest']) expect((await request.get(icon)).ok(), icon).toBe(true);
});

test('the 404 page says what happened and stays out of search', async ({ page }) => {
  await page.goto('/404');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{50,}/);
});

test('a miss is a 404 that nothing caches, even under the year-long /_astro/ rule', async ({ request }) => {
  for (const path of ['/_astro/nope.js', '/pagefind/fragment/nope', '/no-such-page']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    expect(res.headers()['cache-control'], path).toBe('no-store');
    expect(await res.text(), path).toContain('Page not found');
  }
});

test('Link headers name the right things on each kind of response', async ({ request }) => {
  expect((await request.get('/404')).headers().link ?? '').not.toContain('.md>');
  expect((await request.get('/no-such-page')).headers().link ?? '').not.toContain('.md>');
  const md = await request.get('/install', { headers: { Accept: 'text/markdown' } });
  expect(md.headers().link).not.toContain('rel="alternate"');
  expect(md.headers().vary).toContain('Accept');
  expect((await request.get('/')).headers().link).not.toContain('rel="service-doc"');
});

test('Markdown answers a conditional request with a 304', async ({ request }) => {
  const first = await request.get('/install', { headers: { Accept: 'text/markdown' } });
  const etag = first.headers().etag;
  expect(etag).toBeTruthy();
  const again = await request.get('/install', { headers: { Accept: 'text/markdown', 'If-None-Match': etag } });
  expect(again.status()).toBe(304);
});

test('the header links the same accounts as the site footer, each named', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('header');
  for (const [name, href] of [
    ['TachyonCMS on GitHub', 'https://github.com/tachyon-cms'],
    ['TachyonCMS Discussions', 'https://github.com/orgs/tachyon-cms/discussions'],
    ['TachyonCMS on X', 'https://x.com/gotachyoncms'],
    ['TachyonCMS on YouTube', 'https://www.youtube.com/@TachyonCMS'],
    ['TachyonCMS blog feed', 'https://tachyoncms.com/rss.xml'],
  ]) {
    await expect(header.getByRole('link', { name, exact: true }).first()).toHaveAttribute('href', href);
  }
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '[]');
  expect(ld.find((i: { '@type': string }) => i['@type'] === 'Organization').sameAs).toContain('https://www.youtube.com/@TachyonCMS');
});

test('Markdown is served only at a page’s own URL, and names the page as canonical', async ({ request }) => {
  for (const path of ['/install/', '/index']) {
    const res = await request.get(path, { headers: { Accept: 'text/markdown' }, maxRedirects: 0 });
    expect(res.status(), path).toBe(308);
  }
  const home = await request.get('/', { headers: { Accept: 'text/markdown' } });
  expect(home.headers().link).toMatch(/<[^>]*\/>; rel="canonical"/);
  expect((await request.get('/index.md')).headers().link).toMatch(/<[^>]*\/>; rel="canonical"/);
});

// Wave 0 components: tabs, diagrams, video, the footer, the tutorial header and the
// Markdown copies of MDX pages. Each one is on a real page.

const cspWatch = (page: import('@playwright/test').Page) => {
  const violations: string[] = [];
  page.on('console', (m) => /Content Security Policy|Refused to/i.test(m.text()) && violations.push(m.text()));
  return violations;
};

test('client tabs show curl first, and a choice carries over to the next page load', async ({ page }) => {
  const violations = cspWatch(page);
  await page.goto('/sign-in');
  const tabs = page.locator('starlight-tabs[data-sync-key="client"]').first();
  await expect(tabs.getByRole('tab')).toHaveText(['curl', 'JavaScript', 'Python']);
  await expect(tabs.getByRole('tab', { name: 'curl' })).toHaveAttribute('aria-selected', 'true');
  await expect(tabs.getByRole('tabpanel')).toContainText('curl -X POST localhost:3000/api/auth/login');
  await tabs.getByRole('tab', { name: 'Python' }).click();
  await expect(tabs.getByRole('tabpanel')).toContainText('requests.post(');
  await page.goto('/drafts');
  await page.goto('/sign-in');
  await expect(page.locator('starlight-tabs[data-sync-key="client"]').first().getByRole('tab', { name: 'Python' })).toHaveAttribute('aria-selected', 'true');
  expect(violations).toEqual([]);
});

test('without JS, client tabs still show the first example', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/sign-in');
  await expect(page.locator('starlight-tabs[data-sync-key="client"] [role="tabpanel"]').first()).toBeVisible();
  await page.close();
});

test('a diagram is a same-origin SVG image with its size, alt text and caption', async ({ page, request }) => {
  const violations = cspWatch(page);
  await page.goto('/drafts');
  const img = page.locator('main img[src$=".svg"]').first();
  await expect(img).toHaveAttribute('src', /^\/_astro\/drafts\.[\w-]+\.svg$/);
  await expect(img).toHaveAttribute('width', /^\d+$/);
  await expect(img).toHaveAttribute('height', /^\d+$/);
  expect((await img.getAttribute('alt'))!.length).toBeGreaterThan(40);
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  const svg = await request.get((await img.getAttribute('src'))!);
  expect(svg.headers()['content-type']).toContain('image/svg+xml');
  expect(violations).toEqual([]);
});

test('a video plays from this origin, with captions, and fetches nothing before play', async ({ page, request }) => {
  const violations = cspWatch(page);
  const media: string[] = [];
  page.on('request', (r) => r.url().includes('/media/video/') && media.push(r.url()));
  await page.goto('/deploy/docker');
  const video = page.locator('main figure.video video');
  await expect(video).toHaveAttribute('preload', 'none');
  await expect(video).toHaveAttribute('poster', /^\/_astro\/start-here-compose\.[\w-]+\.avif$/);
  await expect(video.locator('source')).toHaveAttribute('src', '/media/video/start-here-compose.mp4');
  await expect(video.locator('track[kind="captions"][default]')).toHaveAttribute('src', '/media/video/start-here-compose.vtt');
  await expect(page.locator('main figure.video details summary')).toHaveText('Transcript');
  await expect(page.locator('main figure.video').getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=456ED-JQUus');
  await page.waitForLoadState('load');
  expect(media.filter((u) => u.endsWith('.mp4'))).toEqual([]);
  // The browser asks for a range; the Worker passes it to the assets, which answer 206.
  const part = await request.get('/media/video/start-here-compose.mp4', { headers: { Range: 'bytes=0-1023' } });
  expect(part.status()).toBe(206);
  expect(part.headers()['content-range']).toMatch(/^bytes 0-1023\/\d+$/);
  expect(part.headers()['content-type']).toBe('video/mp4');
  const captions = await request.get('/media/video/start-here-compose.vtt');
  expect(await captions.text()).toMatch(/^WEBVTT/);
  const poster = await request.get((await video.getAttribute('poster'))!);
  expect(poster.headers()['content-type']).toBe('image/avif');
  expect(violations).toEqual([]);
});

test('a page dates its last commit in the footer', async ({ page }) => {
  await page.goto('/access-rules');
  const committed = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'docs/src/content/docs/access-rules.md'], { encoding: 'utf8' }).trim();
  expect(committed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const shown = await page.locator('footer time').getAttribute('datetime');
  // Starlight dates by the author's clock; allow the day either side of the commit's.
  const days = Math.abs(Date.parse(shown!) - Date.parse(committed)) / 86_400_000;
  expect(days).toBeLessThan(2);
});

test('every page but the 404 asks for docs issues, with the page filled in', async ({ page }) => {
  await page.goto('/drafts');
  const link = page.getByRole('link', { name: 'Tell us on GitHub' });
  const url = new URL((await link.getAttribute('href'))!);
  expect(url.origin + url.pathname).toBe('https://github.com/tachyon-cms/website/issues/new');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    template: 'docs.yml',
    title: 'docs: Drafts and publishing',
    page: 'https://docs.tachyoncms.com/drafts',
  });
  await page.goto('/404');
  await expect(page.getByRole('link', { name: 'Tell us on GitHub' })).toHaveCount(0);
});

test('generated CLI pages have no Edit page link; written pages do', async ({ page }) => {
  await page.goto('/cli/tachyon-serve');
  await expect(page.getByRole('link', { name: /edit page/i })).toHaveCount(0);
  await page.goto('/cli');
  await expect(page.getByRole('link', { name: /edit page/i })).toHaveCount(1);
});

test('a tutorial says how long it takes and when it was last tested, under its title', async ({ page }) => {
  await page.goto('/tutorials/build-a-blog');
  await expect(page.locator('main .page-meta')).toHaveText(/^About 30 minutes\. Tested with v\d+\.\d+\.\d+ on \d{1,2} [A-Z][a-z]+ \d{4}\.$/);
  await page.goto('/drafts');
  await expect(page.locator('main .page-meta')).toHaveCount(0);
});

test('Markdown copies of MDX pages hold no components or imports', async ({ request }) => {
  const dist = new URL('../dist/', import.meta.url);
  const copies = readdirSync(dist, { recursive: true }).filter((f) => String(f).endsWith('.md'));
  expect(copies.length).toBeGreaterThan(50);
  const left: string[] = [];
  for (const f of copies) {
    const text = readFileSync(new URL(String(f), dist), 'utf8').replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1/gm, '')
      // Inline code too: a page about the components names them in backticks.
      .replace(/(`+)[^\n]*?\1/g, '');
    // Any capitalised tag or {expression} line is JSX that never became Markdown.
    if (/<\/?[A-Z]|^import\s|^[ \t]*\{/m.test(text)) left.push(String(f));
  }
  expect(left).toEqual([]);
  const md = await (await request.get('/sign-in.md')).text();
  expect(md).toContain('**Python**');
  expect(await (await request.get('/deploy/docker.md')).text()).toContain('(https://docs.tachyoncms.com/media/video/start-here-compose.mp4)');
  expect(await (await request.get('/drafts.md')).text()).toMatch(/\]\(https:\/\/docs\.tachyoncms\.com\/_astro\/drafts\.[\w-]+\.svg\)/);
});
