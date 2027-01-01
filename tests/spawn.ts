import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Boots the real server on a random port with a throwaway DATA_DIR. Returns its URL and a stop(). */
export async function startServer(extra: Record<string, string> = {}) {
  const port = 39000 + Math.floor(Math.random() * 20000);
  const dir = mkdtempSync(join(tmpdir(), 'missive-test-'));
  const srv = spawn('node', ['node_modules/tsx/dist/cli.mjs', 'server/index.ts'], {
    env: { ...process.env, NODE_ENV: 'test', PORT: String(port), DATA_DIR: dir, ROUND_PAUSE_MS: '200', HOST_GRACE_MS: '300', CLAIM_MS: '1500', BREVO_API_KEY: '', ...extra },
    stdio: 'ignore',
  });
  const url = `http://localhost:${port}`;
  const stop = () => new Promise<void>((done) => {
    srv.once('exit', () => { rmSync(dir, { recursive: true, force: true }); done(); });
    srv.kill();
  });
  for (let i = 0; i < 75; i++) {
    try { if ((await fetch(url + '/health')).ok) return { url, stop }; } catch { /* booting */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  stop();
  throw new Error('server did not start');
}
