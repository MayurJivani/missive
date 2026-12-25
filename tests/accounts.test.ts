import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as A from '../server/accounts.ts';
import { Throttle } from '../server/throttle.ts';
import { startServer } from './spawn.ts';

describe('password policy', () => {
  const who = { email: 'rosalind@example.com', name: 'Tomas' };
  it.each([
    ['short1', /at least 8/],
    ['x'.repeat(201), /too long/],
    ['Password', /first anyone would guess/],
    ['loveletter', /first anyone would guess/],
    ['12345678', /first anyone would guess/],
    ['my-rosalind-pw', /email/],
    ['tomas the brave', /name/],
    ['zzzzzzzzzz', /repeated/],
    ['abcdefghij', /simple run/],
    ['3456789', /at least 8/],
  ])('rejects %s', (pw, why) => expect(A.passwordProblem(pw, who)).toMatch(why));

  it('accepts a long, unremarkable phrase and short names or locals', () => {
    expect(A.passwordProblem('candle under the stair', who)).toBeNull();
    expect(A.passwordProblem('bob was here today', { email: 'bob@x.io', name: 'Bo' })).toBeNull();
    expect(A.passwordProblem(undefined)).toMatch(/at least 8/);
  });
});

describe('tokens and throttle', () => {
  it('hashes tokens one way and consistently', () => {
    const t = A.newToken();
    expect(Buffer.from(t, 'base64url')).toHaveLength(32);
    expect(A.hashToken(t)).toBe(A.hashToken(t));
    expect(A.hashToken(t)).not.toContain(t);
    expect(A.hashToken(t)).not.toBe(A.hashToken(A.newToken()));
  });

  it('allows one under the limit, refuses at it, forgets on success and after the window', () => {
    const t = new Throttle(3, 1000);
    for (let i = 0; i < 2; i++) t.fail('k', 100);
    expect(t.retryAfter('k', 100)).toBe(0);
    t.fail('k', 100);
    expect(t.retryAfter('k', 100)).toBe(1000);
    expect(t.retryAfter('other', 100)).toBe(0);
    expect(t.retryAfter('k', 1101)).toBe(0);
    t.clear('k');
    expect(t.retryAfter('k', 100)).toBe(0);
  });
});

describe('accounts service', () => {
  const dir = mkdtempSync(join(tmpdir(), 'missive-acc-'));
  const file = join(dir, 'accounts.json');
  beforeAll(() => A.load(file));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('registers, signs in, and refuses duplicates', async () => {
    const { user, token } = await A.register({ email: ' Ann@Example.com ', password: 'rain on the moat', name: 'Ann' });
    expect(user.email).toBe('ann@example.com');
    expect(A.userForSession(token)?.id).toBe(user.id);
    await expect(A.register({ email: 'ann@example.com', password: 'another fine phrase' })).rejects.toThrow(/already/);
    expect(await A.checkLogin('ANN@example.com', 'rain on the moat')).toMatchObject({ id: user.id });
    expect(await A.checkLogin('ann@example.com', 'wrong guess here')).toBeNull();
    expect(await A.checkLogin('nobody@example.com', 'rain on the moat')).toBeNull();
    const stored = readFileSync(file, 'utf8');
    expect(stored).not.toContain(token);
    expect(stored).not.toContain('rain on the moat');
  });

  it('resets once with a fresh token, revoking old sessions; reuse and expiry fail', async () => {
    const { user, token: oldSession } = await A.register({ email: 'bea@example.com', password: 'lantern by the gate', name: 'Bea' });
    expect(A.createReset('ghost@example.com')).toBeNull();
    const r = A.createReset('bea@example.com')!;
    expect(readFileSync(file, 'utf8')).not.toContain(r.token);
    await expect(A.resetPassword(r.token, 'password')).rejects.toThrow(/guess/);
    const done = await A.resetPassword(r.token, 'a brand new lantern');
    expect(done.user.id).toBe(user.id);
    expect(A.userForSession(oldSession)).toBeNull();
    expect(A.userForSession(done.token)?.id).toBe(user.id);
    expect(await A.checkLogin('bea@example.com', 'a brand new lantern')).toBeTruthy();
    await expect(A.resetPassword(r.token, 'yet another lantern')).rejects.toThrow(/expired or was already used/);

    const late = A.createReset('bea@example.com')!;
    await expect(A.resetPassword(late.token, 'yet another lantern', Date.now() + 61 * 60_000)).rejects.toThrow(/expired/);
    await expect(A.resetPassword('made-up', 'yet another lantern')).rejects.toThrow(/expired/);
  });
});

describe('auth over HTTP', () => {
  let url = '';
  let stop = () => {};
  beforeAll(async () => ({ url, stop } = await startServer()), 20000);
  afterAll(() => stop());
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(url + '/api/auth/' + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

  it('registers with an HttpOnly cookie, knows you, and signs in and out', async () => {
    const r = await post('register', { email: 'cleo@example.com', password: 'velvet and ink', name: 'Cleo' });
    expect(r.status).toBe(200);
    expect(r.headers.get('x-powered-by')).toBeNull();
    const set = r.headers.get('set-cookie')!;
    expect(set).toMatch(/^missive_session=[\w-]{43};/);
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/SameSite=Lax/);
    expect(set).not.toMatch(/Secure/);
    const cookie = set.split(';')[0];
    const body = await r.json();
    expect(body.user).toMatchObject({ email: 'cleo@example.com', name: 'Cleo', stats: { matches: 0 } });
    expect(JSON.stringify(body)).not.toMatch(/passwordHash/);
    expect((await (await fetch(url + '/api/auth/me', { headers: { cookie } })).json()).user.name).toBe('Cleo');
    expect((await (await fetch(url + '/api/auth/me')).json()).user).toBeNull();

    expect((await post('login', { email: 'cleo@example.com', password: 'velvet and inks' })).status).toBe(401);
    const ok = await post('login', { email: 'CLEO@example.com', password: 'velvet and ink' });
    expect(ok.status).toBe(200);
    expect((await post('logout', {}, { cookie })).status).toBe(200);
    expect((await (await fetch(url + '/api/auth/me', { headers: { cookie } })).json()).user).toBeNull();

    const https = await post('register', { email: 'dora@example.com', password: 'velvet and ink' }, { 'x-forwarded-proto': 'https' });
    expect(https.headers.get('set-cookie')).toMatch(/Secure/);
  });

  it('answers forgot the same for unknown emails', async () => {
    const r = await post('forgot', { email: 'nobody@example.com' });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
  });

  it('refuses non-JSON and cross-origin posts, weak passwords and bad resets', async () => {
    const form = await fetch(url + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=a&password=b' });
    expect(form.status).toBe(415);
    expect((await post('login', { email: 'cleo@example.com', password: 'x' }, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await post('register', { email: 'eve@example.com', password: 'princess' })).status).toBe(400);
    expect((await post('reset', { token: 'nope', password: 'a fine new phrase' })).status).toBe(400);
    expect((await fetch(url + '/api/nope')).status).toBe(404);
  });

  it('caps registrations per address, not for everyone', async () => {
    const from = (ip: string) => ({ 'cf-connecting-ip': ip });
    for (let i = 0; i < 200; i++) expect((await post('register', { email: 'bad' }, from('203.0.113.9'))).status).toBe(400);
    const r = await post('register', { email: 'bad' }, from('203.0.113.9'));
    expect(r.status).toBe(429);
    expect(r.headers.get('retry-after')).toBeTruthy();
    expect((await post('register', { email: 'bad' }, from('203.0.113.10'))).status).toBe(400);
  });
});
