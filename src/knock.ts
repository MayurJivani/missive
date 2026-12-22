import { broadcast, listen } from './vendor/knock/index.js';

// Same profile as Chorusify: eight tones from 18kHz, above almost everyone's hearing.
const CONFIG = { baseHz: 18000, spacingHz: 125, syncHz: 19125, symbolMs: 30, syncSymbols: 3 };
const VOLUME = 0.2;

/** Room codes as server/rooms.ts makes them: five letters, no I or O. */
export const CODE = /^[A-HJ-NP-Z]{5}$/;

/** A scanned QR or a typed-in-a-generator code: this site's own /r/{code} link, or a bare code. Anything else is ignored. */
export function parseRoomCode(raw: string, origin = location.origin): string | null {
  const text = raw.trim().toUpperCase();
  if (CODE.test(text)) return text;
  try {
    const url = new URL(raw.trim());
    const code = url.pathname.match(/^\/r\/([a-z]{5})\/?$/i)?.[1]?.toUpperCase();
    return url.origin === origin && code && CODE.test(code) ? code : null;
  } catch {
    return null;
  }
}

/** Must be called from a user gesture: the browser will not start an AudioContext otherwise. */
export async function announceRoom(code: string) {
  return broadcast(code, { ...CONFIG, volume: VOLUME });
}

/** `usable` is false where the mic is resampled too low for 18kHz (Firefox). */
export async function listenForRoom(onCode: (code: string) => void) {
  return listen((bytes) => {
    // Anyone with a speaker can transmit and the CRC is not a signature: shape-check first.
    const text = new TextDecoder().decode(bytes).trim().toUpperCase();
    if (CODE.test(text)) onCode(text);
  }, CONFIG);
}
