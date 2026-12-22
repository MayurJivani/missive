// Player accounts: an optional ledger of matches won. Passwords go through scrypt; session and
// reset tokens are random and stored only as a SHA-256 digest, so a leaked file hands over nothing live.
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import type { PublicUser, Stats } from '../shared/protocol.ts';

const scrypt = (pw: string, salt: Buffer, len: number, o: ScryptOptions) =>
  new Promise<Buffer>((res, rej) => scryptCb(pw, salt, len, o, (e, k) => (e ? rej(e) : res(k))));
const SCRYPT = { N: 16384, r: 8, p: 1 };

export const SESSION_COOKIE = 'missive_session';
export const SESSION_TTL_MS = 30 * 24 * 3600_000;
export const RESET_MINUTES = 60;

export interface User { id: string; email: string; name: string; passwordHash: string; stats: Stats; created: number; clubSub?: string }
interface Token { hash: string; userId: string; expires: number }
interface Db { users: User[]; sessions: Token[]; resets: Token[] }

// ---------- pure helpers ----------

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [scheme, N, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt') return false;
  try {
    const expected = Buffer.from(key, 'base64');
    const actual = await scrypt(pw, Buffer.from(salt, 'base64'), expected.length, { N: +N, r: +r, p: +p });
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(String(t)).digest('hex');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const cleanEmail = (e: unknown) => String(e ?? '').trim().toLowerCase();
export const cleanAccountName = (n: unknown) => String(n ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16);

const COMMON = new Set([
  'password', 'password1', 'passw0rd', '12345678', '123456789', '1234567890', '87654321', '11111111',
  'qwertyuiop', 'qwerty123', 'qwertyui', 'asdfghjkl', 'iloveyou', 'loveletter', 'princess', 'sunshine',
  'football', 'baseball', 'superman', 'letmein1', 'welcome1', 'trustno1', 'abc12345', 'dragon12', 'monkey12',
]);

/** Judged by how guessable it is, not by character classes. Returns an error or null. */
export function passwordProblem(pw: unknown, { email = '', name = '' }: { email?: string; name?: string } = {}): string | null {
  if (typeof pw !== 'string' || pw.length < 8) return 'Use at least 8 characters.';
  if (pw.length > 200) return 'That password is too long (200 characters at most).';
  const low = pw.toLowerCase();
  if (COMMON.has(low)) return 'That password is one of the first anyone would guess.';
  const local = email.split('@')[0].toLowerCase();
  if (local.length >= 4 && low.includes(local)) return 'Leave your email address out of your password.';
  if (name.length >= 4 && low.includes(name.toLowerCase())) return 'Leave your name out of your password.';
  if (/^(.)\1*$/.test(pw)) return 'One character repeated is easy to guess.';
  if ([...low].every((c, i) => i === 0 || c.charCodeAt(0) === low.charCodeAt(i - 1) + 1)) return 'A simple run like abcd or 1234 is easy to guess.';
  return null;
}

/** Parse a Cookie header into a plain object. Never throws on junk. */
export function parseCookies(header: unknown) {
  const out: Record<string, string> = {};
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i < 1) continue;
    const k = part.slice(0, i).trim();
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { out[k] = part.slice(i + 1).trim(); }
  }
  return out;
}

/** Secure follows how the request really arrived: behind a TLS proxy only the forwarded header says so. */
export function sessionCookie(token: string, forwardedProto: unknown, clear = false) {
  const bits = [`${SESSION_COOKIE}=${clear ? '' : token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${clear ? 0 : SESSION_TTL_MS / 1000}`];
  if (String(forwardedProto ?? '').split(',')[0].trim() === 'https') bits.push('Secure');
  return bits.join('; ');
}

/** True when an Origin header names the same host the request was sent to. */
export function sameOrigin(origin: unknown, host: unknown) {
  try { return typeof origin === 'string' && new URL(origin).host === host; } catch { return false; }
}

export const publicUser = (u: User): PublicUser => ({ id: u.id, email: u.email, name: u.name, stats: u.stats, club: !!u.clubSub });

// ---------- store ----------
// shortcut: flat JSON file rewritten on every change; move to Postgres past a few thousand accounts.
let db: Db = { users: [], sessions: [], resets: [] };
let file = '';

export function load(f: string) {
  file = f;
  try { db = JSON.parse(readFileSync(f, 'utf8')); } catch { db = { users: [], sessions: [], resets: [] }; }
}

function save() {
  const now = Date.now();
  db.sessions = db.sessions.filter((t) => t.expires > now);
  db.resets = db.resets.filter((t) => t.expires > now);
  if (!file) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file + '.tmp', JSON.stringify(db));
  renameSync(file + '.tmp', file);
}

const fail = (msg: string): never => { throw new Error(msg); };
export const userById = (id: string) => db.users.find((u) => u.id === id) ?? null;
export const userByEmail = (email: unknown) => db.users.find((u) => u.email === cleanEmail(email)) ?? null;

export function createSession(userId: string, now = Date.now()) {
  const token = newToken();
  db.sessions.push({ hash: hashToken(token), userId, expires: now + SESSION_TTL_MS });
  save();
  return token;
}

export function userForSession(token: unknown, now = Date.now()) {
  if (typeof token !== 'string' || !token) return null;
  const h = hashToken(token);
  const s = db.sessions.find((t) => t.hash === h && t.expires > now);
  return s ? userById(s.userId) : null;
}

export function endSession(token: unknown) {
  if (typeof token !== 'string') return;
  const h = hashToken(token);
  db.sessions = db.sessions.filter((t) => t.hash !== h);
  save();
}

export async function register(input: { email?: unknown; password?: unknown; name?: unknown }) {
  const email = cleanEmail(input.email);
  if (!EMAIL.test(email) || email.length > 200) fail('That does not look like an email address.');
  const name = cleanAccountName(input.name) || email.split('@')[0].slice(0, 16);
  const problem = passwordProblem(input.password, { email, name });
  if (problem) fail(problem);
  if (userByEmail(email)) fail('There is already an account with that email. Try signing in.');
  const user: User = {
    id: randomBytes(8).toString('hex'), email, name, passwordHash: await hashPassword(input.password as string),
    stats: { matches: 0, wins: 0, rounds: 0, tokens: 0 }, created: Date.now(),
  };
  if (userByEmail(email)) fail('There is already an account with that email. Try signing in.'); // raced during the hash
  db.users.push(user);
  return { user, token: createSession(user.id) };
}

let dummy: Promise<string> | null = null;
/** The user when the password matches, else null. Unknown emails still pay for a hash. */
export async function checkLogin(email: unknown, password: unknown) {
  const u = userByEmail(email);
  const pw = typeof password === 'string' ? password.slice(0, 200) : '';
  const ok = await verifyPassword(pw, u?.passwordHash ?? (await (dummy ??= hashPassword('not a real password'))));
  return u && ok ? u : null;
}

/** A reset token for that email, or null when no such account exists. */
export function createReset(email: unknown, now = Date.now()) {
  const u = userByEmail(email);
  if (!u) return null;
  const token = newToken();
  db.resets.push({ hash: hashToken(token), userId: u.id, expires: now + RESET_MINUTES * 60_000 });
  save();
  return { user: u, token };
}

/** Sets the new password, revokes every session and reset of that user, and signs in. */
export async function resetPassword(token: unknown, password: unknown, now = Date.now()) {
  const h = hashToken(String(token ?? ''));
  const r = db.resets.find((t) => t.hash === h && t.expires > now);
  const u = r && userById(r.userId);
  if (!u) return fail('That reset link has expired or was already used. Ask for a new one.');
  const problem = passwordProblem(password, u);
  if (problem) fail(problem); // the link stays valid so they can try another password
  const passwordHash = await hashPassword(password as string);
  if (!db.resets.some((t) => t.hash === h)) fail('That reset link was already used.'); // consumed during the hash
  u.passwordHash = passwordHash;
  db.sessions = db.sessions.filter((t) => t.userId !== u.id);
  db.resets = db.resets.filter((t) => t.userId !== u.id);
  return { user: u, token: createSession(u.id, now) };
}

/** SSO.md case 1: the account linked to this Club player, else the one signed in here, else the one with
 *  Club's verified email, else a new passwordless one. Signs in to it. */
export function clubSignIn(p: { sub: string; email: string; name: string | null }, me: User | null) {
  const email = cleanEmail(p.email);
  let u = db.users.find((x) => x.clubSub === p.sub) ?? [me, userByEmail(email)].find((x) => x && !x.clubSub) ?? null;
  if (!u) {
    if (userByEmail(email)) fail('That email belongs to an account linked to another Club player.');
    u = { id: randomBytes(8).toString('hex'), email, name: cleanAccountName(p.name) || email.split('@')[0].slice(0, 16), passwordHash: '', stats: { matches: 0, wins: 0, rounds: 0, tokens: 0 }, created: Date.now() };
    db.users.push(u);
  }
  u.clubSub = p.sub;
  return { user: u, token: createSession(u.id) };
}

export function credit(userId: string, { won, tokens }: { won: boolean; tokens: number }) {
  const u = userById(userId);
  if (!u) return;
  u.stats.matches++;
  if (won) u.stats.wins++;
  u.stats.rounds += tokens; // one affection token per round won
  u.stats.tokens += tokens;
  save();
}
