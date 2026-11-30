// Full-match playthrough on three real browsers (desktop, phone, tablet) through the UI only.
// Needs a built dist/ (npm run build). Screenshots land in /tmp/missive-e2e/.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4459;
const BASE = `http://localhost:${PORT}`;
const OUT = '/tmp/missive-e2e';
const STUCK_MS = 30_000;
const MATCH_MS = 20 * 60_000;
const CHROME = process.env.CHROME ?? join(homedir(), '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const dataDir = mkdtempSync(join(tmpdir(), 'missive-e2e-'));
const env = { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, ROUND_PAUSE_MS: '2500' };
delete env.NODE_ENV;
const server = spawn('node_modules/.bin/tsx', ['server/index.ts'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

let browser;
const errors = [];
const warnings = [];
const log = (...a) => console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...a);

async function cleanup() {
  await browser?.close().catch(() => {});
  server.kill();
  rmSync(dataDir, { recursive: true, force: true });
}
async function fail(msg) {
  console.error(`\nE2E FAILED: ${msg}`);
  if (errors.length) console.error('Browser errors:\n  ' + errors.join('\n  '));
  if (serverLog.trim()) console.error('Server log (tail):\n' + serverLog.slice(-2000));
  await cleanup();
  process.exit(1);
}
process.on('unhandledRejection', (e) => fail(e?.stack ?? String(e)));

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode != null) return fail(`server exited early:\n${serverLog}`);
    try { if ((await fetch(`${BASE}/health`)).ok) return; } catch { /* not up yet */ }
    await sleep(150);
  }
  fail('server did not answer /health within 15 s');
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** One screenshot per (client, state); also flags horizontal overflow. */
async function shot(c, state, fullPage = false) {
  const key = `${c.name}-${state}`;
  if (c.shots.has(key)) return;
  c.shots.add(key);
  await sleep(450); // let entrance springs settle
  await c.page.screenshot({ path: `${OUT}/${key}.png`, fullPage });
  const over = await c.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 1) warnings.push(`${key}: page is ${over}px wider than the viewport`);
  log(`shot ${key}`);
}

function watch(page, name) {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${name} pageerror: ${e.message}`));
}

async function client(name, opts) {
  const ctx = await browser.newContext({ baseURL: BASE, ...opts });
  const page = await ctx.newPage();
  watch(page, name);
  return { name, ctx, page, shots: new Set(), done: false };
}

/** Everything the bot needs to decide, read in one round trip. */
const readState = (page) => page.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const vis = (el) => !!el && el.getClientRects().length > 0;
  const text = (re) => [...document.querySelectorAll('button, p, h2, span')].some((el) => vis(el) && re.test(el.textContent ?? ''));
  const hand = [...document.querySelectorAll('section[aria-label="Your hand"] button[aria-pressed]')]
    .filter((b) => !b.disabled).map((b) => b.getAttribute('aria-label'));
  return {
    sig: (q('header')?.textContent ?? '') + '|' + (q('section[aria-label="Your hand"]')?.textContent ?? '') + '|' + document.body.innerText.length,
    header: q('header')?.textContent ?? '',
    moment: text(/^tap to continue$/),
    matchOver: text(/^Write another letter$/) || text(/^The host may deal a rematch/),
    roundOver: text(/^Shuffling for the next round/),
    chancellor: vis(q('[aria-label="Card to keep"]')),
    draw: [...document.querySelectorAll('button')].some((b) => vis(b) && !b.disabled && /^Draw a card/.test(b.getAttribute('aria-label') ?? '')),
    desk: [...document.querySelectorAll('button')].some((b) => vis(b) && /^\s*Send the /.test(b.textContent ?? '')),
    guess: vis(q('[aria-label="Name a card"]')),
    hand,
  };
});

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const tryClick = (loc) => loc.click({ timeout: 2500 }).then(() => true, () => false);

/** One look at a client and at most one action. Returns true once the match is over there. */
async function step(c) {
  const { page } = c;
  const s = await readState(page);
  if (s.matchOver) { await shot(c, 'match-end'); return true; }
  if (s.roundOver) { await shot(c, 'round-end'); return false; }
  if (s.moment) {
    await shot(c, 'moment');
    await tryClick(page.getByText('tap to continue', { exact: true }));
    return false;
  }
  if (s.draw) {
    await shot(c, 'draw');
    // the deck pulses forever, so it never counts as "stable" for a normal click
    await page.getByRole('button', { name: /^Draw a card/ }).click({ force: true, timeout: 2500 }).catch(() => {});
    return false;
  }
  if (s.chancellor) {
    await shot(c, 'chancellor-keep');
    const keep = page.locator('[aria-label="Card to keep"] [role="radio"]');
    await tryClick(keep.nth(Math.floor(Math.random() * (await keep.count()))));
    await tryClick(page.getByRole('button', { name: /Keep it and file the rest/ }));
    return false;
  }
  if (s.desk) {
    const targets = page.locator('[aria-label="Choose a player"] [role="radio"]');
    if ((await targets.count()) && !(await page.locator('[aria-label="Choose a player"] [aria-checked="true"]').count()))
      await tryClick(targets.nth(Math.floor(Math.random() * (await targets.count()))));
    if (await page.locator('[aria-label="Name a card"]').isVisible()) {
      await shot(c, 'guard-desk');
      if (!(await page.locator('[aria-label="Name a card"] [aria-checked="true"]').count())) {
        const g = page.locator('[aria-label="Name a card"] [role="radio"]');
        await tryClick(g.nth(Math.floor(Math.random() * (await g.count()))));
      }
    } else await shot(c, 'desk');
    const send = page.getByRole('button', { name: /^Send the / });
    if (await send.isEnabled().catch(() => false)) await tryClick(send);
    return false;
  }
  if (s.hand.length) {
    await shot(c, 'first-turn');
    // any legal card; skip the Countess-blocked ones and keep the Princess while there is a choice
    const legal = s.hand.filter((l) => !/blocked/.test(l));
    const choice = pick(legal.filter((l) => !/^Princess/.test(l)).length ? legal.filter((l) => !/^Princess/.test(l)) : legal);
    await tryClick(page.locator(`section[aria-label="Your hand"] button[aria-label="${choice}"]`).first());
    return false;
  }
  if (/Round/.test(s.header)) await shot(c, 'table-waiting');
  return false;
}

async function playMatch(clients) {
  const start = Date.now();
  let lastSig = '';
  let lastChange = Date.now();
  for (const c of clients) c.done = false;
  while (!clients.every((c) => c.done)) {
    const sigs = [];
    for (const c of clients) {
      c.done = await step(c);
      sigs.push((await readState(c.page)).sig);
    }
    if (errors.length) return fail('browser reported errors during play');
    const sig = sigs.join('#');
    if (sig !== lastSig) { lastSig = sig; lastChange = Date.now(); }
    if (Date.now() - lastChange > STUCK_MS) {
      for (const c of clients) await c.page.screenshot({ path: `${OUT}/${c.name}-STUCK.png` });
      const states = await Promise.all(clients.map(async (c) => `${c.name}: ${JSON.stringify(await readState(c.page))}`));
      return fail(`no progress for ${STUCK_MS / 1000} s. Screens saved as *-STUCK.png.\n  ${states.join('\n  ')}`);
    }
    if (Date.now() - start > MATCH_MS) return fail('match took longer than 20 minutes');
    await sleep(120);
  }
}

async function staticPages() {
  for (const width of [390, 1440]) {
    const c = await client(`static${width}`, { viewport: { width, height: width < 600 ? 844 : 900 } });
    for (const path of ['/cards', '/rules', '/account']) {
      await c.page.goto(path);
      await c.page.waitForLoadState('networkidle');
      await shot(c, path.slice(1), true);
    }
    await c.ctx.close();
  }
}

// ---------------------------------------------------------------- run
await waitForServer();
browser = await chromium.launch({ executablePath: CHROME });
const desk = await client('desktop', { viewport: { width: 1440, height: 900 } });
const phone = await client('phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const tab = await client('tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true });
const all = [desk, phone, tab];

for (const c of all) { await c.page.goto('/'); await c.page.waitForLoadState('networkidle'); await shot(c, 'landing', true); }

await desk.page.fill('#name', 'Alinor');
await desk.page.getByRole('button', { name: 'Create a room' }).click();
await desk.page.waitForURL(/\/r\/[A-Z]{5}$/, { timeout: 10_000 }).catch(() => fail('host never reached a room URL'));
const code = desk.page.url().split('/').pop();
log(`room ${code}`);

for (const [c, n] of [[phone, 'Bryony'], [tab, 'Corwin']]) {
  await c.page.goto(`/r/${code}`);
  await shot(c, 'invitation');
  await c.page.fill('#jname', n);
  await c.page.getByRole('button', { name: 'Take a seat' }).click();
  await c.page.getByRole('button', { name: 'Seal it, I am ready' }).click({ timeout: 10_000 }).catch(() => fail(`${c.name} never saw the ready button`));
}
const deal = desk.page.getByRole('button', { name: 'Deal the cards' });
await deal.waitFor();
for (let i = 0; i < 50 && !(await deal.isEnabled()); i++) await sleep(200);
if (!(await deal.isEnabled())) fail('Deal button never enabled: ' + (await desk.page.locator('main').innerText()));
for (const c of all) await shot(c, 'lobby', true);

// a full table of six for the lobby grid, then the extra guests leave before the deal
const extras = [];
for (const n of ['Dorian', 'Elspeth', 'Fenwick']) {
  const c = await client(`guest-${n}`, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await c.page.goto(`/r/${code}`);
  await c.page.fill('#jname', n);
  await c.page.getByRole('button', { name: 'Take a seat' }).click();
  await c.page.getByRole('button', { name: 'Leave the room' }).waitFor({ timeout: 10_000 });
  extras.push(c);
}
for (const c of all) await shot(c, 'lobby-6', true);
for (const c of extras) { await c.page.getByRole('button', { name: 'Leave the room' }).click(); await c.page.waitForURL(`${BASE}/`); await c.ctx.close(); }
for (let i = 0; i < 50 && !(await deal.isEnabled()); i++) await sleep(200);
await deal.click();

log('match 1');
await playMatch(all);
log('match over on all clients');

await desk.page.getByRole('button', { name: 'Write another letter' }).click();
for (const c of all)
  await c.page.getByText(/Round 1 · first to/).waitFor({ timeout: 10_000 }).catch(() => fail(`${c.name} never returned to the table after rematch`));
await sleep(2000);
for (const c of all) { c.shots.clear(); await shot(c, 'rematch'); }

// motion check: the table with prefers-reduced-motion: reduce
await phone.page.emulateMedia({ reducedMotion: 'reduce' });
await shot(phone, 'reduced-motion-table');
await phone.page.emulateMedia({ reducedMotion: 'no-preference' });

await staticPages();
if (errors.length) await fail('browser reported errors');
if (warnings.length) console.warn('\nWarnings:\n  ' + warnings.join('\n  '));
log(`PASS: full match and rematch on ${all.length} clients. Screenshots in ${OUT}`);
await cleanup();
