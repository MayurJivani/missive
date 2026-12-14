// Bakes the SVG card art to WebP in public/art. Live SVG filters (turbulence, displacement, blur) on every card
// were re-rasterised on each repaint and drained phones; images are decoded once and composited.
// Run: npm run art after changing src/art/portraits.tsx (needs the Playwright Chromium in ~/.cache/ms-playwright).
import { renderToStaticMarkup } from 'react-dom/server';
import { chromium } from 'playwright-core';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { PrincessHero, Portrait, CardBackArt } from '../src/art/portraits.tsx';
import { ORDER } from '../shared/cards.ts';

const grain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .29 0 0 0 0 .17 0 0 0 0 .27 0 0 0 .09 0"/></filter><rect width="160" height="160" filter="url(#n)"/></svg>`;

// name, markup, output width and height (3x for portraits so the 210px Moment card stays sharp on 3x phones)
const jobs: [string, string, number, number][] = [
  ...ORDER.map((c) => [c, renderToStaticMarkup(<Portrait card={c} />), 600, 720] as [string, string, number, number]),
  ['back', renderToStaticMarkup(<CardBackArt />), 500, 700],
  ['hero', renderToStaticMarkup(<PrincessHero />), 960, 1280],
  ['grain', grain, 160, 160],
];

const pw = `${homedir()}/.cache/ms-playwright`;
const shell = readdirSync(pw).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop();
const browser = await chromium.launch({ executablePath: `${pw}/${shell}/chrome-headless-shell-linux64/chrome-headless-shell` });
const page = await browser.newPage();
mkdirSync('public/art', { recursive: true });
for (const [name, svg, w, h] of jobs) {
  const sized = svg.replace('<svg ', `<svg width="${w}" height="${h}" `);
  const url = await page.evaluate(async ({ sized, w, h }) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d')!.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/webp', 0.86);
  }, { sized, w, h });
  writeFileSync(`public/art/${name}.webp`, Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
console.log(`wrote ${jobs.length} images to public/art`);
