// Renders the 1200x630 link preview card to public/og.png from the real card art.
// Run: npm run og (needs the Playwright Chromium already in ~/.cache/ms-playwright).
import { renderToStaticMarkup } from 'react-dom/server';
import { chromium } from 'playwright-core';
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { PrincessHero, Portrait, CardBackArt } from '../src/art/portraits.tsx';
import type { CardName } from '../shared/cards.ts';

const font = (pkg: string, file: string) => `data:font/woff2;base64,${readFileSync(`node_modules/${pkg}/files/${file}`).toString('base64')}`;
const fell = font('@fontsource/im-fell-english', 'im-fell-english-latin-400-normal.woff2');
const script = font('@fontsource/pinyon-script', 'pinyon-script-latin-400-normal.woff2');

const fan = (['guard', 'handmaid', 'king'] as CardName[]).map((c, i) => `
  <div class="card" style="transform: rotate(${-14 + i * 9}deg) translate(${i * 70}px, ${Math.abs(i - 1) * 16}px)">
    ${renderToStaticMarkup(<Portrait card={c} className="art" />)}
  </div>`).join('');

const html = `<!doctype html><html><head><style>
@font-face { font-family: Fell; src: url(${fell}); }
@font-face { font-family: Pinyon; src: url(${script}); }
body { margin: 0; width: 1200px; height: 630px; overflow: hidden;
  background: radial-gradient(ellipse at 30% 20%, #6c5288 0%, #563f6e 45%, #3f2b52 100%); font-family: Fell, serif; }
.frame { position: absolute; inset: 18px; border: 2px solid rgb(230 211 172 / .6); border-radius: 18px; }
.frame::after { content: ''; position: absolute; inset: 8px; border: 1px solid rgb(230 211 172 / .3); border-radius: 12px; }
.hero { position: absolute; left: 40px; top: 20px; width: 440px; }
h1 { position: absolute; left: 520px; top: 120px; margin: 0; font-size: 128px; line-height: .9; color: #fbf5ea; font-weight: 400; }
.sub { position: absolute; left: 526px; top: 250px; font-family: Pinyon; font-size: 52px; color: #f2cfcf; }
.tag { position: absolute; left: 530px; top: 340px; font-size: 30px; color: #e6d3ac; }
.fan { position: absolute; left: 640px; top: 420px; }
.card { position: absolute; width: 130px; height: 182px; border-radius: 9px; overflow: hidden; background: #f3e9d8;
  box-shadow: 0 0 0 3px #f3e9d8, 0 0 0 4.5px #8d78a8, 0 16px 30px -8px rgb(20 8 18 / .7); }
.art { width: 100%; height: 100%; display: block; }
.back { position: absolute; left: 1010px; top: 400px; width: 130px; height: 182px; transform: rotate(12deg); border-radius: 9px; overflow: hidden;
  box-shadow: 0 16px 30px -8px rgb(20 8 18 / .7); }
</style></head><body>
<div class="frame"></div>
<div class="hero">${renderToStaticMarkup(<PrincessHero className="art" />)}</div>
<h1>Love Letter</h1>
<div class="sub">a new illustrated edition</div>
<div class="tag">Play online with up to six players.</div>
<div class="fan">${fan}</div>
<div class="back">${renderToStaticMarkup(<CardBackArt className="art" />)}</div>
</body></html>`;

const pw = `${homedir()}/.cache/ms-playwright`;
const shell = readdirSync(pw).filter((d) => d.startsWith('chromium_headless_shell')).sort().pop();
const browser = await chromium.launch({ executablePath: `${pw}/${shell}/chrome-headless-shell-linux64/chrome-headless-shell` });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og.png' });
// the envelope from the card back, for the top of the reset mail (mail clients do not show SVG)
await page.setViewportSize({ width: 250, height: 350 });
await page.setContent(`<body style="margin:0;background:#2e1a2c">${renderToStaticMarkup(<CardBackArt className="art" />)}</body>`);
await page.screenshot({ path: 'public/mail-letter.png', clip: { x: 0, y: 0, width: 250, height: 350 } });
await browser.close();
console.log('wrote public/og.png');
