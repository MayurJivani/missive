// Counts failures per key and refuses once there are too many in a window. Callers only count
// successes where each one costs something (a mail, a stored user), and nothing locks out forever: a lockout that outlives the attack is the attack.
// Pure data structure, testable without HTTP.
import type { IncomingMessage } from 'node:http';

export class Throttle {
  private hits = new Map<string, number[]>();
  constructor(private limit = 8, private windowMs = 15 * 60_000, private maxKeys = 5_000) {}

  /** How long this key must wait, in ms; 0 means go ahead. Ask BEFORE the expensive hash. */
  retryAfter(key: string, now = Date.now()) {
    const recent = this.recent(key, now);
    if (recent.length < this.limit) return 0;
    return Math.max(1, recent[0] + this.windowMs - now);
  }

  fail(key: string, now = Date.now()) {
    const recent = this.recent(key, now);
    recent.push(now);
    this.hits.set(key, recent);
    this.sweep(now);
  }

  clear(key: string) {
    this.hits.delete(key);
  }

  private recent(key: string, now: number) {
    const all = this.hits.get(key) ?? [];
    const from = all.findIndex((t) => t > now - this.windowMs);
    return from < 0 ? [] : from === 0 ? all : all.slice(from);
  }

  private sweep(now: number) {
    if (this.hits.size <= this.maxKeys) return;
    for (const [key, all] of this.hits) {
      if (!all.length || all[all.length - 1] <= now - this.windowMs) this.hits.delete(key);
      if (this.hits.size <= this.maxKeys) return;
    }
    // still over: an active flood, drop oldest keys rather than refusing to track new ones
    for (const key of this.hits.keys()) {
      if (this.hits.size <= this.maxKeys) return;
      this.hits.delete(key);
    }
  }
}

/**
 * Who is asking. CF-Connecting-IP is only read from a loopback peer (a local proxy in front);
 * X-Forwarded-For only when trustProxy, since any client can send it. Null when there is no
 * address worth distinguishing: the caller then throttles by account alone.
 */
export function clientIp(req: IncomingMessage, trustProxy = false): string | null {
  const h = req.headers ?? {};
  const raw = req.socket?.remoteAddress ?? '';
  const loopback = raw === '127.0.0.1' || raw === '::1' || raw === '::ffff:127.0.0.1';
  const cf = loopback ? String(h['cf-connecting-ip'] ?? '').trim() : '';
  if (cf) return cf;
  if (trustProxy) {
    const fwd = String(h['x-forwarded-for'] ?? '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  if (!raw || loopback) return null;
  return raw;
}
