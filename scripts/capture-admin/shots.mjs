// The screens, in the order a new install meets them. The site is a made-up neighbourhood
// bakery; every name, address and post in it is invented. Selectors follow the admin's own
// e2e tests (admin/e2e in the tachyoncms repo), so a renamed button fails loudly here too.

import { readFileSync } from 'node:fs';
import { PICTURES } from './pictures.mjs';

const SAM = { name: 'Sam', email: 'sam@example.com', password: 'not-a-real-password-just-long' };
const JO = { name: 'Jo', email: 'jo@example.com', password: 'also-not-real-but-long-enough', role: 'editor' };
const until = (locator) => locator.waitFor({ state: 'visible', timeout: 30_000 });

const HOURS = `From the first Sunday in January we open at nine and close at three. Same bread, same coffee, one more morning a week.

| Day | Open | Close |
| --- | --- | --- |
| Monday to Friday | 7:00 | 17:00 |
| Saturday | 8:00 | 16:00 |
| Sunday | 9:00 | 15:00 |

{IMAGE}

The cinnamon buns come out of the oven at half past nine. Get there early.`;

// Twelve posts, oldest first. Three carry an excerpt, so the builder's review has
// something to count when Excerpt is removed.
const POSTS = [
  { title: 'Notes from our first year', cats: ['News'], body: 'A year ago we opened the door with two ovens and one loaf on the menu. Here is what we learned.' },
  { title: 'Our flour comes from up the valley', cats: ['Baking'], body: 'Every sack is milled a short drive from the shop, and you can taste the difference in the crust.' },
  { title: 'Why we start baking at four', cats: ['Behind the counter'], body: 'Sourdough keeps its own hours. Ours begin before the street lights go off.' },
  { title: 'How we feed the sourdough starter', cats: ['Baking'], excerpt: 'Flour, water, and a schedule the starter sets for us.', image: 0, body: 'Flour, water, and patience. The starter is fed twice a day, every day, including Christmas.' },
  { title: 'The rye loaf is back', cats: ['News'], image: 4, body: 'It took three tries to get the new oven to bake it right. It is back on the shelf from Tuesday.' },
  { title: 'A cinnamon bun for every season', cats: ['Baking'], image: 2, body: 'Cardamom in winter, rhubarb in spring. The dough stays the same.' },
  { title: 'What happens to yesterday’s bread', cats: ['Behind the counter'], body: 'Nothing goes in the bin. Day-old loaves go to the food bank on Elm Road every evening.' },
  { title: 'Gluten-free Fridays', cats: ['News'], excerpt: 'A separate bake, on a separate bench, every Friday morning.', body: 'From this month, Friday mornings start with a separate bake on a separate bench.' },
  { title: 'Holiday pre-orders are open', cats: ['News'], image: 3, body: 'Stollen, panettone and the big seeded loaf. Order by the 20th and pick up on the 23rd.' },
  { title: 'Meet the new oven', cats: ['Behind the counter'], status: 'draft', body: 'It is bigger, it is hotter, and it took four people to get it through the door.' },
  { title: 'Our spring menu', cats: ['Baking'], status: 'draft', body: 'Rhubarb, wild garlic, and the first strawberries. Still a draft until the farm says when.' },
  { title: 'We’re open on Sundays now', cats: ['News'], excerpt: 'From January, the shop opens at nine on Sundays.', image: 1, hours: true },
];

export default async function flow({ page, context, api, shot, pictures }) {
  const sidebar = page.getByRole('navigation', { name: 'Main' });
  const box = page.getByRole('group', { name: 'Publish', exact: true });

  // ---- S01, S02: the setup wizard
  await page.goto('/admin/');
  await until(page.getByRole('heading', { name: 'Your account' }));
  await page.getByLabel('Name').fill(SAM.name);
  await page.getByLabel('Email').fill(SAM.email);
  await page.getByLabel('Password', { exact: true }).fill(SAM.password);
  await page.getByRole('button', { name: 'Create account' }).focus();
  await shot('s01-setup');
  await page.getByRole('button', { name: 'Create account' }).click();
  await until(page.getByRole('heading', { name: 'Start with' }));
  await page.getByRole('radio', { name: /^Blog/ }).check();
  await shot('s02-start-with');
  await page.getByRole('button', { name: 'Finish setup' }).click();
  await until(page.locator('p.done'));
  await page.getByRole('button', { name: 'Go to the dashboard' }).click();
  await until(sidebar.getByRole('link', { name: 'Posts', exact: true }));

  // ---- the bakery's content, through the API as Sam
  const ok = async (res, what) => {
    if (!res.ok()) throw new Error(`${what}: ${res.status()} ${await res.text()}`);
    return res.json();
  };
  await ok(await api.post('/api/auth/login', { data: { email: SAM.email, password: SAM.password } }), 'sign in');
  await ok(await api.post('/api/users', { data: JO }), 'Jo');
  const media = [];
  // The last picture is uploaded on screen, for S12.
  for (const [i, path] of pictures.slice(0, -1).entries()) {
    const doc = await ok(
      await api.post('/api/media', {
        multipart: {
          file: { name: PICTURES[i].file, mimeType: 'image/jpeg', buffer: readFileSync(path) },
          _data: JSON.stringify({ alt: PICTURES[i].alt }),
        },
      }),
      PICTURES[i].file,
    );
    media.push(doc.doc?.id ?? doc.id);
  }
  const cats = {};
  for (const title of ['News', 'Baking', 'Behind the counter']) {
    const doc = await ok(await api.post('/api/categories', { data: { title } }), title);
    cats[title] = doc.doc?.id ?? doc.id;
  }
  await ok(await api.patch('/api/globals/site', { data: { siteTitle: 'Larkspur Bakery', tagline: 'Bread from four in the morning' } }), 'site');
  const ids = {};
  for (const p of POSTS) {
    const value = p.hours ? HOURS.replace('{IMAGE}', `![](media:media/${media[1]})`) : p.body;
    const doc = await ok(
      await api.post('/api/posts', {
        data: {
          title: p.title,
          ...(p.excerpt && { excerpt: p.excerpt }),
          content: { format: 'markdown', value },
          categories: p.cats.map((c) => cats[c]),
          ...(p.image !== undefined && { featuredImage: media[p.image] }),
        },
      }),
      p.title,
    );
    ids[p.title] = doc.doc?.id ?? doc.id;
    if (p.status !== 'draft') await ok(await api.post(`/api/posts/${ids[p.title]}/publish`, { data: {} }), `publish ${p.title}`);
  }
  const about = await ok(
    await api.post('/api/pages', { data: { title: 'About us', content: { format: 'markdown', value: 'We are a small bakery on Juniper Street, open since last winter.' } } }),
    'About us',
  );
  const aboutId = about.doc?.id ?? about.id;
  await ok(await api.post(`/api/pages/${aboutId}/publish`, { data: {} }), 'publish About us');

  // ---- S03: the dashboard
  await page.goto('/admin/');
  await until(sidebar);
  await shot('s03-dashboard');

  // ---- S04: the posts list, three picked for a bulk action
  await sidebar.getByRole('link', { name: 'Posts', exact: true }).click();
  await until(page.getByRole('row').filter({ hasText: 'Gluten-free Fridays' }));
  for (const t of ['Gluten-free Fridays', 'The rye loaf is back', 'Holiday pre-orders are open'])
    await page.getByRole('checkbox', { name: `Select ${t}`, exact: true }).check();
  await until(page.getByRole('region', { name: 'Bulk actions' }));
  await page.evaluate(() => window.scrollTo(0, 0)); // ticking the boxes scrolled the tabs and search away
  await shot('s04-list');

  // ---- S05, S13: the edit screen, then its rich text further down
  await page.goto(`/admin/collections/posts/${ids['We’re open on Sundays now']}/`);
  await until(box);
  await shot('s05-edit');
  const content = page.getByRole('textbox', { name: 'Content', exact: true });
  await until(content.locator('table'));
  await page.getByRole('toolbar', { name: 'Content formatting' }).evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.evaluate(() => window.scrollBy(0, -24));
  await shot('s13-rich-text');

  // ---- S06: schedule a draft for 7:00 tomorrow
  await page.goto(`/admin/collections/posts/${ids['Meet the new oven']}/`);
  await until(box);
  await box.getByRole('button', { name: 'Edit publish time', exact: true }).click();
  const on = box.getByRole('group', { name: 'Publish on', exact: true });
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA', { timeZone: 'America/Denver' });
  await on.getByLabel('Date').fill(tomorrow);
  await on.getByLabel('Time').fill('07:00');
  await shot('s06-schedule');
  await box.getByRole('button', { name: 'Schedule', exact: true }).click();
  await until(box.locator('p').filter({ hasText: 'Status: Scheduled' }));
  await shot('s06-scheduled');

  // ---- S07: someone else saves the page while it's open here
  await page.goto(`/admin/collections/pages/${aboutId}/`);
  await until(page.getByLabel('Title'));
  await ok(
    await api.patch(`/api/pages/${aboutId}`, {
      data: { content: { format: 'markdown', value: 'We are a small bakery on Juniper Street, open since last winter. Come and say hello.' } },
    }),
    'their save',
  );
  await page.getByLabel('Title').fill('About the bakery');
  await box.getByRole('button', { name: 'Save draft', exact: true }).focus();
  await page.keyboard.press('Enter');
  const stale = page.getByRole('dialog', { name: 'Changed since you opened it' });
  await until(stale);
  await shot('s07-someone-saved');
  await stale.getByRole('button', { name: 'Keep editing' }).click();

  // ---- S12, S08: upload with its alt text, the library, then the focal point
  await page.goto('/admin/collections/media/');
  await until(page.locator('input[type="file"]'));
  await page.locator('input[type="file"]').setInputFiles(pictures.at(-1));
  const details = page.getByRole('region', { name: 'Details for 1 file' });
  await until(details);
  await details.getByLabel(/Alt text/).fill(PICTURES.at(-1).alt);
  await shot('s12-upload');
  await details.getByRole('button', { name: 'Upload 1 file' }).click();
  await until(page.getByRole('img', { name: PICTURES.at(-1).alt }));
  await page.waitForTimeout(2500); // the sizes are made after the upload
  await page.reload();
  await until(page.getByRole('img', { name: PICTURES.at(-1).alt }));
  await shot('s08-library');
  await page.getByRole('link', { name: /sunrise-over-the-hills/ }).click();
  await page.getByRole('group', { name: 'File', exact: true }).getByRole('button', { name: 'Edit image' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit image' });
  await until(editor);
  for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowRight'); // onto the sun, by keyboard
  await shot('s08-focal-point');
  await page.keyboard.press('Escape');

  // ---- S09, S11, S10: content types, the builder, a field's settings, and the review
  await sidebar.getByRole('link', { name: 'Content types', exact: true }).click();
  await until(page.getByRole('heading', { level: 1, name: 'Content types' }));
  await shot('s09-content-types');
  await page.goto('/admin/content-types/edit/posts/?tab=fields');
  const view = page.getByRole('region', { name: 'Editor view: how writers see Posts' });
  await until(view);
  await shot('s09-builder');
  const row = (label) => page.getByRole('button', { name: new RegExp(`^${label}, `, 'i') });
  await row('excerpt').click();
  await until(page.locator('li.row', { has: row('excerpt') }).getByRole('checkbox', { name: 'Required', exact: true }));
  await shot('s11-field-settings');
  await page.getByRole('button', { name: /^More: excerpt$/i }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Review and save' }).click();
  const review = page.getByRole('dialog', { name: /^Review changes to / });
  await until(review.getByRole('heading', { level: 3 }).first());
  await shot('s10-review');
}
