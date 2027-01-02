import { create } from 'zustand';
import { io } from 'socket.io-client';
import type { StateMsg, PublicUser } from '../shared/protocol.ts';
import type { CardName } from '../shared/cards.ts';
import { reportToParty } from './party.ts';

function token() {
  let t = localStorage.getItem('missive:token');
  if (!t) {
    t = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('missive:token', t);
  }
  return t;
}

export const socket = io({ auth: { token: token() }, autoConnect: true });
const ROOM_PATH = /^\/r\/([A-Z]{5})$/i;

interface Store {
  state: StateMsg | null;
  connected: boolean;
  error: string | null;
  /** Set while the host decides on our claim to a dropped seat. */
  waiting: string | null;
  name: string;
  path: string;
  user: PublicUser | null;
  setName: (n: string) => void;
  clearError: () => void;
  go: (path: string) => void;
  send: (ev: string, arg?: unknown) => Promise<boolean>;
  refreshUser: () => Promise<void>;
}

export const useStore = create<Store>((set, get) => ({
  state: null,
  connected: socket.connected,
  error: null,
  waiting: null,
  // a party phone signs with its party name, and the connect handler below takes the seat with it
  name: (window.FutileParty?.active && window.FutileParty.name) || (localStorage.getItem('missive:name') ?? ''),
  path: location.pathname,
  user: null,
  setName: (name) => {
    localStorage.setItem('missive:name', name);
    set({ name });
  },
  clearError: () => set({ error: null }),
  go: (path) => {
    if (path !== location.pathname) history.pushState(null, '', path);
    set({ path });
    window.scrollTo(0, 0);
  },
  send: (ev, arg) =>
    new Promise((resolve) => {
      socket.timeout(8000).emit(ev, arg, (err: unknown, res?: { ok: boolean; error?: string; code?: string; pending?: boolean }) => {
        if (err || !res) return set({ error: 'The connection was lost. Trying again…' }), resolve(false);
        if (res.pending) return set({ waiting: res.error ?? null }), resolve(false);
        if (!res.ok) return set({ error: res.error ?? 'Something went wrong.' }), resolve(false);
        if (res.code && location.pathname !== `/r/${res.code}`) get().go(`/r/${res.code}`);
        resolve(true);
      });
    }),
  refreshUser: async () => {
    try {
      const r = await fetch('/api/auth/me');
      set({ user: r.ok ? (await r.json()).user : null });
    } catch { /* offline: stay anonymous */ }
  },
}));

window.addEventListener('popstate', () => useStore.setState({ path: location.pathname }));
const ROOM_KEY = 'missive:room'; // the last table this browser sat at, so a reopened browser finds it
let resume = localStorage.getItem(ROOM_KEY);
socket.on('state', (state: StateMsg) => {
  localStorage.setItem(ROOM_KEY, state.room.code);
  const { waiting, go } = useStore.getState();
  useStore.setState({ state, waiting: null });
  reportToParty(state);
  if (waiting) go(`/r/${state.room.code}`); // the host let us back in
});
socket.on('claim:no', (error: string) => useStore.setState({ waiting: null, error }));
socket.on('left', () => {
  localStorage.removeItem(ROOM_KEY);
  useStore.setState({ state: null });
  useStore.getState().go('/');
});
socket.on('connect', () => {
  useStore.setState({ connected: true });
  // rejoin the room in the URL on every (re)connect; the token keeps the same seat
  const code = location.pathname.match(ROOM_PATH)?.[1];
  const { name, state, user } = useStore.getState();
  if (code && (name || state || user)) useStore.getState().send('room:join', { code, name });
  // opened on the cover: quietly take the seat back, once per page load
  else if (!code && resume && location.pathname === '/') {
    const saved = resume;
    resume = null;
    socket.emit('room:join', { code: saved, name, resume: true }, (r?: { ok: boolean }) =>
      r?.ok ? useStore.getState().go(`/r/${saved}`) : localStorage.removeItem(ROOM_KEY));
  }
});
socket.on('disconnect', () => useStore.setState({ connected: false, waiting: null })); // the server drops our claim

export const roomCodeInPath = (p: string) => p.match(ROOM_PATH)?.[1]?.toUpperCase() ?? null;
export const playCard = (card: CardName, target: string | null, guess: CardName | null, turn: number) =>
  useStore.getState().send('game:act', { action: 'play', arg: { card, target, guess, turn } });
export const keepCard = (keep: number, bottom: number[], turn: number) =>
  useStore.getState().send('game:act', { action: 'keep', arg: { keep, bottom, turn } });

/** JSON POST to the account API; returns the parsed body, or { error }. */
export async function api<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T & { error?: string }> {
  try {
    const r = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
    const j = await r.json().catch(() => ({}));
    return r.ok ? j : { ...j, error: j.error ?? 'Something went wrong.' };
  } catch {
    return { error: 'The post office is closed. Check your connection.' } as T & { error: string };
  }
}
