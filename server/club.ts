import { Router, type Request } from 'express';
import { STATE_COOKIE, type createClubSso } from './club-sso.js';
import * as A from './accounts.ts';

const RETURN_COOKIE = 'missive_club_return';
// A plain path on this site only, so the return can never become an open redirect.
const back = (p: unknown) => (typeof p === 'string' && /^\/(?![/\\])[\w\-/]{0,64}$/.test(p) ? p : '/');
const https = (q: Request) => String(q.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() === 'https';

export function clubRoutes(club: ReturnType<typeof createClubSso>) {
  const r = Router();
  r.get('/auth/club/start', (q, s) => {
    const { url, state } = club.start();
    const opts = { httpOnly: true, secure: https(q), sameSite: 'lax', maxAge: 600_000, path: '/auth/club' } as const;
    s.cookie(STATE_COOKIE, state, opts).cookie(RETURN_COOKIE, back(q.query.return), opts).redirect(url);
  });
  r.get('/auth/club/callback', async (q, s) => {
    const c = A.parseCookies(q.headers.cookie);
    s.clearCookie(STATE_COOKIE, { path: '/auth/club' }).clearCookie(RETURN_COOKIE, { path: '/auth/club' });
    try {
      const p = await club.finish(q.query, c[STATE_COOKIE]);
      const { token } = A.clubSignIn(p, A.userForSession(c[A.SESSION_COOKIE]));
      s.append('Set-Cookie', A.sessionCookie(token, q.headers['x-forwarded-proto']));
    } catch (e) {
      console.warn('club sign-in failed:', (e as Error).message);
    }
    s.redirect(back(c[RETURN_COOKIE]));
  });
  return r;
}
