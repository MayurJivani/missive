import express, { type Request, type Response } from 'express';
import * as A from './accounts.ts';
import { Throttle, clientIp } from './throttle.ts';
import { resetLetter } from './mail/templates.ts';
import type { Mailer } from './mail/mailer.js';

export function authRoutes({ mailer, publicUrl, trustProxy }: { mailer: Mailer; publicUrl: string; trustProxy: boolean }) {
  const r = express.Router();
  const logins = new Throttle(8, 15 * 60_000);
  const forgets = new Throttle(5, 15 * 60_000);
  const registers = new Throttle(200, 60 * 60_000); // per address, successes too (each costs a scrypt and a stored user); high so a whole event on one NAT fits

  // CSRF: the cookie is SameSite=Lax, so other sites cannot send it on a cross-site POST. On top,
  // a JSON content type cannot be sent cross-origin without a CORS preflight (which we never
  // answer), and a present Origin must match our Host. Together that rules out forged posts.
  r.use((req, res, next) => {
    if (req.method !== 'POST') return next();
    if (!req.is('application/json')) return void res.status(415).json({ error: 'Send JSON.' });
    if (req.headers.origin && !A.sameOrigin(req.headers.origin, req.headers.host)) return void res.status(403).json({ error: 'Cross-origin request refused.' });
    next();
  });
  r.use(express.json({ limit: '10kb' }));

  const keysFor = (req: Request, email: string) => [clientIp(req, trustProxy), email].filter(Boolean).map((k, i) => `${i}:${k}`);
  const wait = (t: Throttle, keys: string[], res: Response) => {
    const ms = Math.max(0, ...keys.map((k) => t.retryAfter(k)));
    if (ms) res.status(429).set('Retry-After', String(Math.ceil(ms / 1000))).json({ error: 'Too many tries. Wait a few minutes and try again.' });
    return ms > 0;
  };
  const signIn = (req: Request, res: Response, user: A.User, token: string) =>
    res.set('Set-Cookie', A.sessionCookie(token, req.headers['x-forwarded-proto'])).json({ user: A.publicUser(user) });
  const body = (req: Request) => (req.body && typeof req.body === 'object' ? req.body : {});

  r.post('/register', async (req, res) => {
    const ip = clientIp(req, trustProxy);
    const keys = ip ? [ip] : [];
    if (wait(registers, keys, res)) return;
    keys.forEach((k) => registers.fail(k));
    try {
      const { user, token } = await A.register(body(req));
      signIn(req, res, user, token);
    } catch (e) {
      res.status(400).json({ error: (e as Error).message });
    }
  });

  r.post('/login', async (req, res) => {
    const email = A.cleanEmail(body(req).email);
    const keys = keysFor(req, email);
    if (wait(logins, keys, res)) return;
    const user = await A.checkLogin(email, body(req).password);
    if (!user) {
      keys.forEach((k) => logins.fail(k));
      return void res.status(401).json({ error: 'That email and password do not match.' });
    }
    keys.forEach((k) => logins.clear(k));
    signIn(req, res, user, A.createSession(user.id));
  });

  r.post('/logout', (req, res) => {
    A.endSession(A.parseCookies(req.headers.cookie)[A.SESSION_COOKIE]);
    res.set('Set-Cookie', A.sessionCookie('', req.headers['x-forwarded-proto'], true)).json({ ok: true });
  });

  r.get('/me', (req, res) => {
    const u = A.userForSession(A.parseCookies(req.headers.cookie)[A.SESSION_COOKIE]);
    res.json({ user: u && A.publicUser(u) });
  });

  r.post('/forgot', (req, res) => {
    const email = A.cleanEmail(body(req).email);
    const keys = keysFor(req, email);
    if (wait(forgets, keys, res)) return;
    keys.forEach((k) => forgets.fail(k)); // every request counts: each one can send a mail
    const reset = A.createReset(email);
    if (reset) {
      const url = `${publicUrl || 'http://localhost:5173'}/reset#${reset.token}`;
      mailer.send(reset.user.email, resetLetter({ url, name: reset.user.name, minutes: A.RESET_MINUTES }))
        .catch(() => console.error('[mail] reset letter failed to send'));
    }
    res.json({ ok: true }); // same answer either way: no account enumeration
  });

  r.post('/reset', async (req, res) => {
    try {
      const { user, token } = await A.resetPassword(body(req).token, body(req).password);
      signIn(req, res, user, token);
    } catch (e) {
      res.status(400).json({ error: (e as Error).message });
    }
  });

  return r;
}
