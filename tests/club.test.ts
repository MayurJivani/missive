import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { generateKeyPairSync, sign, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createClubSso } from '../server/club-sso.js';
import { clubRoutes } from '../server/club.ts';
import * as A from '../server/accounts.ts';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (nonce: string) => {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'EdDSA', kid: 'k1' })}.${b64({ iss: 'https://club.futile.studio', aud: 'love-letter', sub: 'u-1', email: 'Iris@Example.com', name: 'Iris', nonce, iat: now, exp: now + 120, jti: randomUUID() })}`;
  return `${body}.${sign(null, Buffer.from(body), privateKey).toString('base64url')}`;
};

let srv: Server, base = '';
beforeAll(async () => {
  A.load(''); // in memory
  srv = express().use(clubRoutes(createClubSso({ client: 'love-letter', publicUrl: 'http://localhost:5173', fetchKeys: async () => ({ keys: [jwk] }) }))).listen(0);
  await new Promise((r) => srv.once('listening', r));
  base = `http://localhost:${(srv.address() as AddressInfo).port}`;
});
afterAll(() => { srv.close(); });

const get = (path: string, cookie = '') => fetch(base + path, { redirect: 'manual', headers: { cookie } });
const session = (r: Response) => r.headers.getSetCookie().find((c) => c.startsWith(`${A.SESSION_COOKIE}=`))?.split(';')[0].split('=')[1];

describe('Futile Club sign-in', () => {
  it('start sets the state cookie and redirects to Club', async () => {
    const r = await get('/auth/club/start?return=/r/ABCDE');
    const loc = new URL(r.headers.get('location')!);
    expect(loc.origin + loc.pathname).toBe('https://club.futile.studio/sso/authorize');
    expect(loc.searchParams.get('redirect_uri')).toBe('http://localhost:5173/auth/club/callback');
    expect(r.headers.get('set-cookie')).toMatch(new RegExp(`club_sso_state=${loc.searchParams.get('state')};.*Path=/auth/club.*HttpOnly.*SameSite=Lax`));
  });

  it('callback signs in, links by sub next time, and returns only to a local path', async () => {
    const state = 's'.repeat(24);
    const cb = (ret: string) => get(`/auth/club/callback?state=${state}&token=${token(state)}`, `club_sso_state=${state}; missive_club_return=${ret}`);
    const first = await cb('%2Fr%2FABCDE');
    expect(first.headers.get('location')).toBe('/r/ABCDE');
    const u = A.userForSession(session(first))!;
    expect(A.publicUser(u)).toMatchObject({ email: 'iris@example.com', name: 'Iris', club: true });
    const again = await cb('%2F%2Fevil.com');
    expect(again.headers.get('location')).toBe('/');
    expect(A.userForSession(session(again))?.id).toBe(u.id);
  });

  it('callback rejects a state that does not match the cookie', async () => {
    const state = 's'.repeat(24);
    const r = await get(`/auth/club/callback?state=${state}&token=${token(state)}`, `club_sso_state=${'x'.repeat(24)}`);
    expect(r.headers.get('location')).toBe('/');
    expect(session(r)).toBeUndefined();
  });
});
