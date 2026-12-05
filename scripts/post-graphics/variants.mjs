// Writes the smaller copies a post's infographic is served as: AVIF and WebP at each
// width in WIDTHS, beside the full-size PNG, which stays the download. The post's
// <picture> lists them (src/content/blog/<slug>.md), and the browser picks one.
//
//   node scripts/post-graphics/variants.mjs <slug>...
// render.mjs runs it after it renders an infographic.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// 680 covers a phone at 1.75x, the Lighthouse mobile device among them; 1600 is full size.
export const WIDTHS = [680, 1000, 1600];
const media = fileURLToPath(new URL('../../public/media/blog/', import.meta.url));

export async function variants(slug) {
  const png = join(media, slug, 'infographic.png');
  for (const width of WIDTHS) {
    const img = () => sharp(png).resize({ width, withoutEnlargement: true });
    await img().avif({ quality: 60, effort: 9 }).toFile(join(media, slug, `infographic-${width}.avif`));
    await img().webp({ quality: 80, effort: 6 }).toFile(join(media, slug, `infographic-${width}.webp`));
  }
}

/** The <source> elements for a post's infographic. */
export const sources = (slug) =>
  ['avif', 'webp']
    .map((type) => {
      const set = WIDTHS.map((w) => `/media/blog/${slug}/infographic-${w}.${type} ${w}w`).join(', ');
      return `<source type="image/${type}" srcset="${set}" sizes="(min-width: 64rem) 42rem, calc(100vw - 32px)" />`;
    })
    .join('');

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const slug of process.argv.slice(2)) {
    await variants(slug);
    console.log(`${slug}: infographic variants`);
  }
}
