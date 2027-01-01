import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto';
import { CARDS, ORDER } from '../shared/cards.ts';
import type { PlayArgs, KeepArgs } from '../shared/engine.ts';
import type { StateMsg } from '../shared/protocol.ts';
import { startServer } from './spawn.ts';

// A stand-in Futile Club: it only publishes the key the test signs Club tokens with.
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
let CLUB = '';
let keys: Server;
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
function clubToken(nonce: string, sub: string) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'EdDSA', kid: 'k1' })}.${b64({ iss: CLUB, aud: 'love-letter', sub, email: `${sub}@example.com`, name: 'Iris', nonce, iat: now, exp: now + 120, jti: randomUUID() })}`;
  return `${body}.${sign(null, Buffer.from(body), privateKey).toString('base64url')}`;
}

let URL = '';
let stop = () => {};
beforeAll(async () => {
  keys = createServer((_q, s) => s.end(JSON.stringify({ keys: [jwk] }))).listen(0);
  await new Promise((r) => keys.once('listening', r));
  CLUB = `http://localhost:${(keys.address() as AddressInfo).port}`;
  ({ url: URL, stop } = await startServer({ CLUB_URL: CLUB }));
}, 20000);
afterAll(() => { keys.close(); return stop(); });

interface Bot { s: Socket; token: string; last: StateMsg | null; raw: string[]; no: string[]; emit: (ev: string, arg?: unknown) => Promise<any> }
const bots: Bot[] = [];
afterAll(() => bots.forEach((b) => b.s.close()));

function bot(token = Math.random().toString(36).slice(2).padEnd(20, 'x'), cookie?: string): Promise<Bot> {
  const s = io(URL, { auth: { token }, transports: ['websocket'], forceNew: true, extraHeaders: cookie ? { cookie } : undefined });
  const b: Bot = { s, token, last: null, raw: [], no: [], emit: (ev, arg) => new Promise((res) => s.emit(ev, arg, res)) };
  s.on('state', (m: StateMsg) => { b.last = m; b.raw.push(JSON.stringify(m)); });
  s.on('claim:no', (m: string) => b.no.push(m));
  bots.push(b);
  return new Promise((res) => s.on('connect', () => res(b)));
}
const tick = (ms = 120) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => boolean, ms = 5000) {
  for (const end = Date.now() + ms; !cond(); await tick(10)) if (Date.now() > end) throw new Error('timed out waiting');
}

async function table(n: number, host?: Bot) {
  const name = host ? undefined : 'P0'; // a signed-in host falls back to the account name
  host ??= await bot();
  const r = await host.emit('room:create', { name });
  expect(r.ok).toBe(true);
  const ps = [host];
  for (let i = 1; i < n; i++) {
    const b = await bot();
    expect((await b.emit('room:join', { code: r.code, name: `P${i}` })).ok).toBe(true);
    expect((await b.emit('room:ready', true)).ok).toBe(true);
    ps.push(b);
  }
  await until(() => ps.every((b) => b.last?.room.members.length === n));
  return { ps, code: r.code as string };
}
const idOf = (b: Bot) => b.last!.me;
const game = (b: Bot) => b.last!.room.game!;
const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
/** A Chancellor play leaves the turn number alone, so the pending flag is part of the stamp. */
const key = (g: { round: number; turn: number; phase: string; chancellor: boolean }) => `${g.round}:${g.turn}:${g.phase}:${g.chancellor}`;
const stamp = (b: Bot) => { const g = b.last?.room.game; return g ? key(g) : 'lobby'; };
const synced = (ps: Bot[]) => ps.every((b) => stamp(b) === stamp(ps[0]));

/** A random legal play from what this player can see; `prefer` is played whenever it is held and allowed. */
function choose(b: Bot, prefer?: string): PlayArgs {
  const g = game(b);
  const me = idOf(b);
  const secret = b.last!.secret!;
  const held = secret.hand.find((c) => c.card === prefer);
  const card = secret.mustPlayCountess ? 'countess' : held ? held.card : pick(secret.hand).card;
  const others = g.seats.filter((id) => id !== me && !g.players[id].out && !g.players[id].protected);
  const t = CARDS[card].targets;
  const legal = t === 'none' ? [] : t === 'any' ? [...others, me] : others;
  const target = legal.length ? pick(legal) : null;
  return { card, target, guess: card === 'guard' && target ? pick(ORDER.filter((c) => c !== 'guard')) : null, turn: g.turn };
}

/** A random Chancellor keep: one card kept, the rest returned in a random order. */
function chooseKeep(b: Bot): KeepArgs {
  const ids = b.last!.secret!.hand.map((c) => c.id).sort(() => Math.random() - 0.5);
  return { keep: ids[0], bottom: ids.slice(1), turn: game(b).turn };
}
const move = (b: Bot, prefer?: string) => game(b).chancellor
  ? { action: 'keep', arg: chooseKeep(b) }
  : { action: 'play', arg: choose(b, prefer) };

/** Plays random moves (rematching if needed) until `cond` holds on a synced table. */
async function driveUntil(ps: Bot[], cond: (g: ReturnType<typeof game>) => boolean, prefer?: string) {
  for (let step = 0; step < 5000; step++) {
    await until(() => synced(ps));
    const g = game(ps[0]);
    if (cond(g)) return;
    if (g.phase === 'matchOver') { expect((await ps[0].emit('room:rematch')).ok).toBe(true); await until(() => ps.every((b) => game(b).round === 1 && game(b).phase === 'turn')); continue; }
    if (g.phase === 'roundOver') { await until(() => game(ps[0]).round !== g.round); continue; }
    const mover = ps.find((b) => idOf(b) === g.current)!;
    expect((await mover.emit('game:act', move(mover, prefer))).ok).toBe(true);
  }
  throw new Error('condition never reached');
}

async function start(ps: Bot[]) {
  expect((await ps[0].emit('room:start')).ok).toBe(true);
  await until(() => ps.every((b) => b.last?.room.game?.phase === 'turn'));
}

/** Plays to matchOver and returns how many Chancellor keeps were made. */
async function playMatch(ps: Bot[], prefer?: string) {
  let keeps = 0;
  for (let step = 0; step < 3000; step++) {
    await until(() => synced(ps));
    const g = game(ps[0]);
    if (g.phase === 'matchOver') return keeps;
    if (g.phase === 'roundOver') { await until(() => game(ps[0]).round !== g.round); continue; }
    const mover = ps.find((b) => idOf(b) === g.current)!;
    const m = move(mover, prefer);
    if (m.action === 'keep') keeps++;
    const r = await mover.emit('game:act', m);
    expect(r).toEqual({ ok: true, code: mover.last!.room.code });
  }
  throw new Error('match did not end');
}

/** Every state message any bot received keeps everyone else's cards, the deck and the set-aside card hidden. */
function audit(ps: Bot[]) {
  const hands = new Map<string, Map<string, number[]>>();
  const removed = new Map<number, number>();
  const msgs = ps.flatMap((b) => b.raw.map((raw) => ({ raw, m: JSON.parse(raw) as StateMsg })));
  for (const { m } of msgs) {
    const g = m.room.game;
    if (!g) continue;
    if (m.secret) hands.set(key(g), (hands.get(key(g)) ?? new Map()).set(m.me, m.secret.hand.map((c) => c.id)));
    if (g.result?.removed) removed.set(g.round, g.result.removed.id);
  }
  let checked = 0;
  for (const { raw, m } of msgs) {
    expect(raw).not.toMatch(/"token"|"userId"|"passwordHash"/);
    const g = m.room.game;
    if (!g) continue;
    for (const k of ['deck', 'removed', 'notes']) expect(g).not.toHaveProperty(k);
    for (const p of Object.values(g.players)) expect(p.hand.every((x) => typeof x === 'number')).toBe(true);
    expect(m.secret!.notes.every((n) => n.for === m.me)).toBe(true);
    expect(m.secret!.hand.map((c) => c.id)).toEqual(g.players[m.me].hand);
    if (g.phase !== 'turn') continue;
    const visible = JSON.stringify({ room: m.room, hand: m.secret!.hand }); // everything but your own notes
    for (const [pid, ids] of hands.get(key(g))!)
      if (pid !== m.me) for (const id of ids) expect(visible).not.toContain(`{"id":${id},"card"`);
    const r = removed.get(g.round);
    if (r !== undefined) expect(visible).not.toContain(`{"id":${r},"card"`);
    checked++;
  }
  expect(checked).toBeGreaterThan(20);
  expect(removed.size).toBeGreaterThan(0);
}

/**
 * Stricter: during a turn, every card face in the room view is in someone's discards or face up.
 * Covers other hands, the deck, the set-aside card and the Chancellor's drawn and returned cards.
 */
function auditFaces(ps: Bot[]) {
  let checked = 0;
  for (const b of ps) for (const raw of b.raw) {
    const m = JSON.parse(raw) as StateMsg;
    const g = m.room.game;
    if (!g) continue;
    const open = new Set([...g.faceUp, ...Object.values(g.players).flatMap((p) => p.discards)].map((c) => c.id));
    if (g.result) {
      for (const c of Object.values(g.result.hands ?? {})) open.add(c.id);
      if (g.result.removed) open.add(g.result.removed.id);
    }
    for (const [, id] of JSON.stringify(m.room).matchAll(/\{"id":(\d+),"card"/g))
      expect(open.has(Number(id)), `card ${id} visible to ${m.me} at ${key(g)}`).toBe(true);
    checked++;
  }
  expect(checked).toBeGreaterThan(10);
}

describe('server: rooms', () => {
  it('rejects bad joins and enforces host-only actions', async () => {
    const { ps, code } = await table(2);
    const late = await bot();
    expect((await late.emit('room:join', { code: 'ZZZZZ', name: 'X' })).error).toMatch(/No room/);
    expect((await late.emit('room:join', { code, name: 'p1' })).error).toMatch(/taken/);
    expect((await late.emit('room:join', { code, name: '' })).error).toMatch(/name/);
    expect((await late.emit('room:join')).error).toMatch(/No room/);
    expect((await ps[1].emit('room:start')).error).toMatch(/host/);
    expect((await ps[1].emit('room:lobby')).error).toMatch(/host/);
    expect((await ps[1].emit('room:rematch')).error).toMatch(/host/);
    expect((await ps[0].emit('room:rematch')).error).toMatch(/not over/);
    await start(ps);
    expect((await late.emit('room:join', { code, name: 'Late' })).error).toMatch(/underway/);
    expect((await ps[0].emit('room:lobby')).error).toMatch(/Finish/);
    expect((await ps[0].emit('room:leave')).error).toMatch(/mid-game/);
    expect((await ps[0].emit('game:act', { action: 'cheat', arg: {} })).error).toMatch(/Unknown action/);
  });

  it('caps the table at 6', async () => {
    const { code } = await table(6);
    const x = await bot();
    expect((await x.emit('room:join', { code, name: 'Seven' })).error).toMatch(/full \(6 players\)/);
  });

  it('refuses to start alone or with an unready player', async () => {
    const { ps, code } = await table(1);
    expect((await ps[0].emit('room:start')).error).toMatch(/2 to 6/);
    const b = await bot();
    await b.emit('room:join', { code, name: 'Slow' });
    expect((await ps[0].emit('room:start')).error).toMatch(/ready/);
    await b.emit('room:ready', true);
    expect((await ps[0].emit('room:start')).ok).toBe(true);
  });

  it('throttles wrong room codes but never a seat holder rejoining', async () => {
    const { ps, code } = await table(1);
    const other = await table(1);
    const p = ps[0]; // loopback test clients are keyed per socket
    for (let i = 0; i < 60; i++) expect((await p.emit('room:join', { code: 'ZZZZZ', name: 'X' })).error).toMatch(/No room/);
    expect((await p.emit('room:join', { code: 'ZZZZZ', name: 'X' })).error).toMatch(/Too many/);
    expect((await p.emit('room:join', { code: other.code, name: 'X' })).error).toMatch(/Too many/);
    expect((await p.emit('room:join', { code, name: 'P0' })).ok).toBe(true);
  });

  it('a second tab with the same token takes the seat without the lobby dropping it', async () => {
    const { ps, code } = await table(2);
    const tab = await bot(ps[1].token);
    expect((await tab.emit('room:join', { code, name: 'P1' })).ok).toBe(true);
    await tick(500); // past HOST_GRACE_MS
    expect(ps[0].last!.room.members.map((m) => [m.name, m.connected])).toEqual([['P0', true], ['P1', true]]);
  });

  it('a name claim on a dropped lobby seat only asks the host, and ends when the seat closes', async () => {
    const { ps, code } = await table(2);
    ps[1].s.close();
    await until(() => ps[0].last!.room.members[1].connected === false);
    const other = await bot();
    expect(await other.emit('room:join', { code, name: 'P1' })).toMatchObject({ ok: false, pending: true });
    await until(() => !!other.no.length); // the lobby drops the seat after HOST_GRACE_MS
    expect(other.no[0]).toMatch(/closed/);
    expect(other.last).toBeNull();
  });

  it('moving to another room releases the old seat, so the host passes on', async () => {
    const { ps } = await table(3);
    await start(ps);
    expect((await ps[0].emit('room:create', { name: 'Elsewhere' })).ok).toBe(true);
    await until(() => ps[1].last!.room.members[0].connected === false);
    await tick(500);
    expect(ps[1].last!.room.hostId).not.toBe(ps[1].last!.room.members[0].id);
  });

  it('caps room creation per client', async () => {
    const b = await bot();
    for (let i = 0; i < 30; i++) expect((await b.emit('room:create', { name: 'Maker' })).ok).toBe(true);
    expect((await b.emit('room:create', { name: 'Maker' })).error).toMatch(/Too many/);
  });

  it('sends a CSP and nosniff on every reply', async () => {
    const r = await fetch(URL + '/health');
    expect(r.headers.get('content-security-policy')).toMatch(/frame-ancestors 'none'/);
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

describe('server: play', () => {
  it('refuses a doubled play and a stale turn', async () => {
    const { ps } = await table(3);
    await start(ps);
    const mover = ps.find((b) => idOf(b) === game(b).current)!;
    const arg = choose(mover);
    const rs = await Promise.all([mover.emit('game:act', { action: 'play', arg }), mover.emit('game:act', { action: 'play', arg })]);
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect(rs.find((r) => !r.ok)!.error).toBeTruthy();
    await until(() => synced(ps));
    const next = ps.find((b) => idOf(b) === game(b).current)!;
    expect((await next.emit('game:act', { action: 'play', arg: { ...choose(next), turn: game(next).turn - 1 } })).error).toMatch(/passed/);
    expect((await next.emit('game:act', { action: 'play', arg: { ...choose(next), turn: undefined } })).error).toMatch(/passed/);
    expect((await next.emit('game:act', { action: 'play', arg: null })).ok).toBe(false);
  });

  it('a reconnect with the same token gets the same seat and hand; a new token cannot', async () => {
    const { ps, code } = await table(3);
    await start(ps);
    const victim = ps[2];
    const id = idOf(victim);
    const hand = victim.last!.secret!.hand;
    victim.s.close();
    await tick();
    const again = await bot(victim.token);
    expect((await again.emit('room:join', { code, name: 'whatever' })).ok).toBe(true);
    await until(() => !!again.last);
    expect(idOf(again)).toBe(id);
    expect(again.last!.secret!.hand).toEqual(hand);
    expect(again.last!.room.members.find((m) => m.id === id)!.name).toBe('P2');
    const thief = await bot();
    expect((await thief.emit('room:join', { code, name: 'P2' })).error).toMatch(/underway/);
  });

  it('a new device gets a dropped seat by name only when the host allows it, never a connected one', async () => {
    const { ps, code } = await table(3);
    await start(ps);
    const victim = ps[2];
    const id = idOf(victim);
    const hand = victim.last!.secret!.hand;
    expect((await (await bot()).emit('room:join', { code, name: 'P2' })).error).toMatch(/underway/);
    victim.s.close();
    await tick(500); // past HOST_GRACE_MS: the seat stays for the whole game
    expect(ps[0].last!.room.members.find((m) => m.id === id)).toMatchObject({ name: 'P2', connected: false });
    const phone = await bot();
    expect(await phone.emit('room:join', { code, name: 'p2' })).toMatchObject({ ok: false, pending: true });
    await until(() => !!ps[0].last!.requests?.length);
    expect(ps[0].last!.requests).toEqual([{ id, name: 'P2' }]);
    expect(ps[1].last!.requests).toBeUndefined(); // only the host is asked
    expect((await (await bot()).emit('room:join', { code, name: 'P2' })).error).toMatch(/already asked/);
    await tick();
    expect(phone.last).toBeNull(); // nothing private before the answer
    expect((await ps[1].emit('claim:answer', { id, allow: true })).error).toMatch(/host/);
    expect((await ps[0].emit('claim:answer', { id, allow: true })).ok).toBe(true);
    await until(() => !!phone.last);
    expect(idOf(phone)).toBe(id);
    expect(phone.last!.secret!.hand).toEqual(hand);
    await until(() => !ps[0].last!.requests?.length);
    const old = await bot(victim.token); // the old browser no longer holds the seat
    expect((await old.emit('room:join', { code, name: 'P2' })).error).toMatch(/underway/);
    expect(old.last).toBeNull();
  });

  it('the current host can deny a claim; expiry and the player coming back also end it', async () => {
    const { ps, code } = await table(3);
    await start(ps);
    const [p0, p1, p2] = ps;
    p0.s.close();
    p2.s.close();
    await tick(500); // the host role passes to P1
    expect(p1.last!.room.hostId).toBe(idOf(p1));
    const deny = await bot();
    expect((await deny.emit('room:join', { code, name: 'P2' })).pending).toBe(true);
    await until(() => p1.last!.requests?.[0]?.name === 'P2');
    expect((await p1.emit('claim:answer', { id: idOf(p2), allow: false })).ok).toBe(true);
    await until(() => !!deny.no.length);
    expect(deny.no[0]).toMatch(/did not let you/);
    expect(p1.last!.requests).toEqual([]);

    const slow = await bot();
    expect((await slow.emit('room:join', { code, name: 'P2' })).pending).toBe(true);
    await until(() => !!slow.no.length, 4000); // CLAIM_MS is 1.5 s in tests
    expect(slow.no[0]).toMatch(/did not answer/);

    const late = await bot();
    expect((await late.emit('room:join', { code, name: 'P2' })).pending).toBe(true);
    const back = await bot(p2.token);
    expect((await back.emit('room:join', { code })).ok).toBe(true);
    await until(() => !!late.no.length);
    expect(late.no[0]).toMatch(/back at the table/);
    expect(late.last).toBeNull();
    for (const b of [deny, slow, late]) expect(b.last).toBeNull();
  });

  it('refuses a name claim when the dropped seat is the host and nobody else can answer', async () => {
    const { ps, code } = await table(2);
    await start(ps);
    ps.forEach((b) => b.s.close());
    await tick(500);
    expect((await (await bot()).emit('room:join', { code, name: 'P0' })).error).toMatch(/Nobody/);
    expect((await (await bot()).emit('room:join', { code, name: 'P1' })).error).toMatch(/Nobody/);
    const back = await bot(ps[0].token); // the token still works
    expect((await back.emit('room:join', { code })).ok).toBe(true);
  });

  it('a signed-in player takes back a dropped seat by account; a stranger cannot take it by name', async () => {
    const reg = await fetch(URL + '/api/auth/register', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'reseat@example.com', password: 'a quiet orchard', name: 'Reseat' }),
    });
    const cookie = reg.headers.get('set-cookie')!.split(';')[0];
    const { ps, code } = await table(3, await bot(undefined, cookie));
    await start(ps);
    const id = idOf(ps[0]);
    ps[0].s.close();
    await tick(500);
    expect((await (await bot()).emit('room:join', { code, name: 'Reseat' })).error).toMatch(/underway/);
    const laptop = await bot(undefined, cookie);
    expect((await laptop.emit('room:join', { code, name: 'Other' })).ok).toBe(true);
    await until(() => !!laptop.last);
    expect(idOf(laptop)).toBe(id);
    expect(laptop.last!.secret!.hand.length).toBeGreaterThan(0);
  });

  it('a Club sign-in the server verified takes its seat back; a forged Club cookie does not', async () => {
    const state = 's'.repeat(24);
    const cb = await fetch(`${URL}/auth/club/callback?state=${state}&token=${clubToken(state, 'club-reseat')}`, { redirect: 'manual', headers: { cookie: `club_sso_state=${state}` } });
    const cookie = cb.headers.getSetCookie().find((c) => c.startsWith('missive_session='))!.split(';')[0];
    expect(cb.headers.getSetCookie().join()).toMatch(/missive_session=[^;]+;.*HttpOnly/);
    const { ps, code } = await table(3, await bot(undefined, cookie));
    await start(ps);
    const id = idOf(ps[0]);
    const hand = ps[0].last!.secret!.hand;
    ps[0].s.close();
    await tick(500);
    const forged = [
      `missive_session=${b64({ sub: 'club-reseat', name: 'Iris' })}`,
      `missive_session=${encodeURIComponent(JSON.stringify({ sub: 'club-reseat', name: 'Iris' }))}`,
      `club=${b64({ sub: 'club-reseat', name: 'Iris' })}`,
    ];
    for (const c of forged) {
      const b = await bot(undefined, c);
      expect((await b.emit('room:join', { code, name: 'Stranger' })).error).toMatch(/underway/);
      expect((await b.emit('room:join', { code, name: 'Iris' })).error).toMatch(/underway/); // an account seat is never claimed by name
      expect(b.last).toBeNull();
    }
    const laptop = await bot(undefined, cookie);
    expect((await laptop.emit('room:join', { code, name: 'Other' })).ok).toBe(true);
    await until(() => !!laptop.last);
    expect(idOf(laptop)).toBe(id);
    expect(laptop.last!.secret!.hand).toEqual(hand);
  });

  it('hands the host to a connected player when the host vanishes mid-game', async () => {
    const { ps } = await table(3);
    await start(ps);
    ps[0].s.close();
    await tick(700);
    expect(ps[1].last!.room.hostId).toBe(idOf(ps[1]));
    expect(ps[1].last!.room.members.find((m) => m.name === 'P0')!.connected).toBe(false);
  });

  it('plays whole matches with nothing leaked, credits the account once per game, rematches and returns to the lobby', async () => {
    const reg = await fetch(URL + '/api/auth/register', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'ledger@example.com', password: 'a quiet orchard', name: 'Ledger' }),
    });
    expect(reg.ok).toBe(true);
    const cookie = reg.headers.get('set-cookie')!.split(';')[0];
    const me = async () => (await (await fetch(URL + '/api/auth/me', { headers: { cookie } })).json()).user;

    const { ps } = await table(3, await bot(undefined, cookie));
    expect(ps[0].last!.room.members[0]).toMatchObject({ name: 'Ledger', account: true });
    expect(ps[0].last!.room.members[1].account).toBe(false);
    await start(ps);
    await playMatch(ps);
    audit(ps);
    auditFaces(ps);
    const g = game(ps[0]);
    expect(g.matchWinners.length).toBeGreaterThan(0);
    await tick(400); // a late round timer must not fire on a finished match
    expect(game(ps[0]).phase).toBe('matchOver');
    const tokens = g.players[idOf(ps[0])].tokens;
    expect((await me()).stats).toEqual({ matches: 1, wins: g.matchWinners.includes(idOf(ps[0])) ? 1 : 0, rounds: tokens, tokens });

    ps.forEach((b) => (b.raw = []));
    expect((await ps[0].emit('room:rematch')).ok).toBe(true);
    await until(() => ps.every((b) => game(b).round === 1 && game(b).phase === 'turn'));
    expect(Object.values(game(ps[1]).players).every((p) => p.tokens === 0)).toBe(true);
    expect((await ps[0].emit('room:lobby')).error).toMatch(/Finish/);
    await playMatch(ps);
    audit(ps);
    expect((await me()).stats.matches).toBe(2);

    expect((await ps[0].emit('room:lobby')).ok).toBe(true);
    await until(() => ps.every((b) => b.last!.room.game === null));
    expect(ps[1].last!.room.members.map((m) => m.ready)).toEqual([true, false, false]);
  }, 90000);
});

describe('server: the deal', () => {
  it.each([[2, 6, 14, 3], [6, 3, 13, 0]])('a %i-player table plays the 21-card deck to %i tokens', async (n, target, deckCount, faceUp) => {
    const { ps } = await table(n);
    await start(ps);
    const g = game(ps[n - 1]);
    expect(g).toMatchObject({ target, deckCount });
    expect(g.faceUp).toHaveLength(faceUp);
    expect(g).not.toHaveProperty('edition');
    expect(ps[0].last!.room).not.toHaveProperty('edition');
    for (const b of ps) expect(b.last!.secret!.hand).toHaveLength(idOf(b) === game(b).current ? 2 : 1);
  });
});

describe('server: 5- and 6-player tables', () => {
  it('plays a whole 5-player match with Chancellor keeps and leaks no card face', async () => {
    const { ps } = await table(5);
    await start(ps);
    expect(game(ps[0])).toMatchObject({ target: 3 });
    let keeps = 0;
    for (let i = 0; i < 4 && keeps === 0; i++) {
      if (i) { expect((await ps[0].emit('room:rematch')).ok).toBe(true); await until(() => ps.every((b) => game(b).round === 1)); }
      keeps += await playMatch(ps, 'chancellor');
    }
    expect(keeps).toBeGreaterThan(0);
    const g = game(ps[0]);
    expect(g.phase).toBe('matchOver');
    expect(g.matchWinners.length).toBeGreaterThan(0);
    for (const id of g.matchWinners) expect(g.players[id].tokens).toBeGreaterThanOrEqual(3);
    audit(ps);
    auditFaces(ps);
  }, 90000);

  it('a pending Chancellor: bad keeps refused, others see only ids, a doubled keep succeeds once', async () => {
    const { ps } = await table(6);
    await start(ps);
    await driveUntil(ps, (g) => g.phase === 'turn' && g.chancellor, 'chancellor');
    const mover = ps.find((b) => idOf(b) === game(b).current)!;
    const others = ps.filter((b) => b !== mover);
    const drawn = mover.last!.secret!.hand;
    expect(drawn.length).toBeGreaterThanOrEqual(2);
    for (const b of others) {
      expect(game(b).players[idOf(mover)].hand).toEqual(drawn.map((c) => c.id));
      // the viewer's own notes may rightly name the card the mover held before (an earlier Priest, Baron or King)
      const seen = JSON.stringify({ ...b.last, secret: { ...b.last!.secret, notes: [] } });
      for (const c of drawn) expect(seen).not.toContain(`{"id":${c.id},"card"`);
    }
    const turn = game(mover).turn;
    const arg = chooseKeep(mover);
    expect((await mover.emit('game:act', { action: 'keep', arg: { keep: -1, bottom: arg.bottom, turn } })).error).toMatch(/Keep one card/);
    expect((await mover.emit('game:act', { action: 'keep', arg: { keep: arg.keep, bottom: [arg.keep], turn } })).error).toMatch(/Keep one card/);
    expect((await mover.emit('game:act', { action: 'keep', arg: { keep: arg.keep, bottom: arg.bottom } })).error).toMatch(/passed/);
    expect((await mover.emit('game:act', { action: 'keep', arg: { ...arg, turn: turn - 1 } })).error).toMatch(/passed/);
    expect((await mover.emit('game:act', { action: 'play', arg: { card: drawn[0].card, turn } })).error).toMatch(/Chancellor keeps first/);
    expect((await others[0].emit('game:act', { action: 'keep', arg })).error).toMatch(/not your turn/);
    expect((await mover.emit('game:act', { action: 'keep', arg: null })).ok).toBe(false);
    const rs = await Promise.all([mover.emit('game:act', { action: 'keep', arg }), mover.emit('game:act', { action: 'keep', arg })]);
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect(rs.find((r) => !r.ok)!.error).toMatch(/nothing to keep/);
    await until(() => synced(ps) && !game(ps[0]).chancellor);
    expect(mover.last!.secret!.hand.map((c) => c.id)).toEqual([arg.keep]);
    auditFaces(ps);
  }, 90000);
});
