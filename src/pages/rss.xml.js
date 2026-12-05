import rss from '@astrojs/rss';
import { absoluteHtml } from '../lib/absolute.mjs';
import { publishedPosts } from '../lib/posts';

const site = 'https://tachyoncms.com';
// Feed readers show a post's full text away from the site, so its links and images,
// srcset candidates included, must name the site.
const absolute = (html) => absoluteHtml(html, site);

export async function GET(context) {
  const posts = await publishedPosts();
  // The feed last changed when its newest post went out, not whenever the site rebuilt.
  const updated = posts[0]?.data.date ?? new Date(0);
  return rss({
    title: 'TachyonCMS',
    description: 'Releases and notes from building TachyonCMS in public.',
    site: context.site,
    trailingSlash: false,
    xmlns: { atom: 'http://www.w3.org/2005/Atom' },
    customData: [
      `<atom:link href="${site}/rss.xml" rel="self" type="application/rss+xml"/>`,
      '<language>en-gb</language>',
      `<lastBuildDate>${updated.toUTCString()}</lastBuildDate>`,
    ].join(''),
    items: posts.map((p) => ({
      title: p.data.title,
      description: p.data.description,
      pubDate: p.data.date,
      link: `/blog/${p.id}`,
      author: `hello@tachyoncms.com (${p.data.author})`,
      content: absolute(p.rendered?.html ?? ''),
    })),
  });
}
