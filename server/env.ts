// All configuration, parsed once at startup. Nothing else reads process.env.
const e = process.env;

function fail(msg: string): never {
  console.error(`config error: ${msg}`);
  process.exit(1);
}

function int(name: string, def: number, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const v = e[name];
  if (v === undefined || v === '') return def;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) fail(`${name} must be a whole number from ${min} to ${max}, got "${v}".`);
  return n;
}

const PUBLIC_URL = (e.PUBLIC_URL ?? '').replace(/\/+$/, '');
if (e.NODE_ENV === 'production' && !PUBLIC_URL) fail('PUBLIC_URL is required when NODE_ENV=production (it is used for reset links).');
if (PUBLIC_URL && !/^https?:\/\/[^/\s]+/.test(PUBLIC_URL)) fail(`PUBLIC_URL must be an http(s) URL, got "${PUBLIC_URL}".`);

export const env = {
  PORT: int('PORT', 4451, 1, 65535),
  DATA_DIR: e.DATA_DIR || 'data',
  PUBLIC_URL,
  CLUB_URL: e.CLUB_URL || undefined,
  BREVO_API_KEY: e.BREVO_API_KEY || '',
  MAIL_FROM: e.MAIL_FROM || 'Love Letter <hello@futile.studio>',
  ROUND_PAUSE_MS: int('ROUND_PAUSE_MS', 9000),
  HOST_GRACE_MS: int('HOST_GRACE_MS', 20000),
  CLAIM_MS: int('CLAIM_MS', 120_000), // how long a seat claim by name waits for the host
  TRUST_PROXY: e.TRUST_PROXY === '1',
};
