// The demo bakery's photos, drawn from code: flat scenes, no photo and no third-party
// image in them, so they're ours to show. Each is a 1600x1000 JPEG.
import sharp from 'sharp';
import { join } from 'node:path';

const W = 1600, H = 1000;
const svg = (body, sky) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${i / (sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient></defs>` +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>${body}</svg>`;

// A loaf: a rounded dome with three scores across it.
const loaf = (x, y, s, crust = '#b86b2c') =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="0" rx="180" ry="110" fill="${crust}"/>` +
  `<ellipse cx="-20" cy="-30" rx="140" ry="60" fill="#d08a45" opacity=".7"/>` +
  [-70, 0, 70].map((dx) => `<path d="M${dx - 40} -60 q40 30 80 0" stroke="#f3d3a4" stroke-width="12" fill="none" stroke-linecap="round"/>`).join('') +
  `</g>`;

export const PICTURES = [
  {
    file: 'sourdough-on-the-bench.jpg',
    alt: 'Three sourdough loaves cooling on a wooden bench',
    svg: svg(
      `<rect y="620" width="${W}" height="380" fill="#8a5a33"/><rect y="620" width="${W}" height="24" fill="#a06c40"/>` +
        loaf(430, 600, 1.1) + loaf(820, 620, 1.25, '#a85f25') + loaf(1200, 605, 1.05),
      ['#f6efe4', '#ead9c0'],
    ),
  },
  {
    file: 'sunrise-over-the-hills.jpg',
    alt: 'The sun coming up over green hills',
    svg: svg(
      `<circle cx="1050" cy="560" r="150" fill="#ffd27a"/>` +
        `<path d="M0 640 Q400 480 800 620 T1600 600 V1000 H0Z" fill="#6f9a5b"/>` +
        `<path d="M0 760 Q500 620 1000 760 T1600 740 V1000 H0Z" fill="#4f7d43"/>`,
      ['#ffb36b', '#ffe2b0'],
    ),
  },
  {
    file: 'morning-coffee.jpg',
    alt: 'A cup of coffee and a cinnamon bun on the counter',
    svg: svg(
      `<rect y="660" width="${W}" height="340" fill="#d9c3a5"/>` +
        `<ellipse cx="620" cy="700" rx="230" ry="40" fill="#f4f1ec"/><path d="M450 470 h340 l-30 230 h-280z" fill="#f4f1ec"/>` +
        `<path d="M790 520 q90 10 70 90 q-20 60 -90 50" stroke="#f4f1ec" stroke-width="28" fill="none"/>` +
        `<ellipse cx="620" cy="478" rx="160" ry="22" fill="#5b3a22"/>` +
        `<ellipse cx="1110" cy="690" rx="190" ry="70" fill="#c27a3a"/>` +
        `<path d="M1110 690 m-120 0 a120 45 0 1 1 240 0 a90 32 0 1 1 -180 0 a60 20 0 1 1 120 0" stroke="#f3d3a4" stroke-width="14" fill="none"/>`,
      ['#eef3f7', '#dde6ee'],
    ),
  },
  {
    file: 'the-shop-front.jpg',
    alt: 'The bakery shop front with a striped awning',
    svg: svg(
      `<rect x="300" y="260" width="1000" height="740" fill="#2f5d62"/>` +
        Array.from({ length: 10 }, (_, i) => `<path d="M${300 + i * 100} 260 h100 v120 q-50 40 -100 0z" fill="${i % 2 ? '#f4f1ec' : '#d9534f'}"/>`).join('') +
        `<rect x="380" y="460" width="520" height="360" fill="#cfe3e8"/><rect x="980" y="460" width="240" height="540" fill="#1f3f43"/>` +
        loaf(520, 760, 0.45) + loaf(740, 770, 0.5, '#a85f25') +
        `<rect y="940" width="${W}" height="60" fill="#9aa5ab"/>`,
      ['#bfe0f0', '#e8f4fa'],
    ),
  },
  {
    file: 'flour-and-wheat.jpg',
    alt: 'A sack of flour beside stalks of wheat',
    svg: svg(
      `<rect y="700" width="${W}" height="300" fill="#b08d63"/>` +
        `<path d="M520 380 q-40 -60 40 -70 h280 q80 10 40 70 l40 380 q0 40 -40 40 h-360 q-40 0 -40 -40z" fill="#f2ead8"/>` +
        `<text x="700" y="600" font-family="Georgia, serif" font-size="72" fill="#8a6a45" text-anchor="middle">FLOUR</text>` +
        Array.from({ length: 5 }, (_, i) => {
          const x = 1060 + i * 50;
          return `<path d="M${x} 800 L${x + 20} 360" stroke="#c9a44c" stroke-width="8"/>` +
            Array.from({ length: 6 }, (_, j) => `<ellipse cx="${x + 18 - j * 2}" cy="${380 + j * 34}" rx="14" ry="24" fill="#ddb85a"/>`).join('');
        }).join(''),
      ['#f7f2e8', '#efe4cf'],
    ),
  },
];

/** Writes every picture into `dir` and returns their paths, in PICTURES order. */
export async function drawPictures(dir) {
  const out = [];
  for (const p of PICTURES) {
    const path = join(dir, p.file);
    await sharp(Buffer.from(p.svg)).jpeg({ quality: 88 }).toFile(path);
    out.push(path);
  }
  return out;
}
