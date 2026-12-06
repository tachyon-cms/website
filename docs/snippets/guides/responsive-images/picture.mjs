// A <picture> for a post's cover: AVIF, then WebP, then the original's own type.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Sizes with the original's shape only: a cropped thumbnail would show the wrong picture.
const SAME_SHAPE = ['card', 'hero'];

function picture(image, sizes) {
  // A size bigger than the image isn't made, and one still being made is null: skip both.
  const made = SAME_SHAPE.map((name) => image.sizes?.[name]).filter((s) => s?.url);
  const srcset = (files) => files.map((f) => `${f.url} ${f.width}w`).join(', ');
  const sources = ['avif', 'webp']
    .map((format) => made.map((s) => s.formats?.[format]).filter((f) => f?.url))
    .filter((files) => files.length)
    .map((files) => `<source type="${files[0].mimeType}" srcset="${esc(srcset(files))}" sizes="${sizes}">`);
  const fallback = [...made, image]; // the original is the widest of its own type
  return (
    `<picture>${sources.join('')}` +
    `<img src="${esc(image.url)}" srcset="${esc(srcset(fallback))}" sizes="${sizes}"` +
    ` width="${image.width}" height="${image.height}" alt="${esc(image.alt ?? '')}"` +
    ` loading="lazy" decoding="async"></picture>`
  );
}

const url = new URL('/api/posts', process.env.TACHYON_SERVER);
url.search = 'where[slug][equals]=harbour-at-dawn&select[cover]=true';
const res = await fetch(url);
if (!res.ok) throw new Error(`${res.status}: ${(await res.json()).detail}`);
const [post] = (await res.json()).docs;
console.log(JSON.stringify({ html: picture(post.cover, '(max-width: 800px) 100vw, 800px') }, null, 2));
