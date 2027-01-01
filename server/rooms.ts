import { randomBytes, randomInt } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { type Game, type PlayArgs, type KeepArgs, createGame, play, keep, publicView, privateView } from '../shared/engine.ts';
import { MAX_PLAYERS } from '../shared/cards.ts';
import type { Member, StateMsg } from '../shared/protocol.ts';

export type Seat = Member & { token: string; userId?: string };

export interface Room {
  code: string;
  hostId: string;
  members: Seat[];
  game: Game | null;
  /** Set once the finished game has been written to the players' ledgers. */
  credited: boolean;
  started: number;
  touched: number;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O to avoid misreads
export const rooms = new Map<string, Room>();
export const rng = () => randomInt(2 ** 47) / 2 ** 47;

export const cleanName = (n: unknown) =>
  typeof n === 'string' ? n.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 16) : '';
const err = (e: string): never => { throw new Error(e); };

export function createRoom(token: string, name: string, userId?: string): Room {
  let code: string;
  do code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
  while (rooms.has(code));
  const id = randomBytes(6).toString('hex');
  const room: Room = {
    code, hostId: id, game: null, credited: false, started: 0, touched: Date.now(),
    members: [{ id, token, name, connected: true, ready: true, account: !!userId, userId }],
  };
  rooms.set(code, room);
  return room;
}

/**
 * Joins or reconnects. Same token = same seat, so refreshing never leaks or loses a hand.
 * A dropped seat can also be taken back from another browser by the same signed-in account
 * (the session is server-side, so the account is verified). A connected seat never moves.
 * A claim by name alone goes through the host first: see claimable() and `claims`.
 */
export function joinRoom(room: Room, token: string, name: string, userId?: string) {
  const existing = room.members.find((m) => m.token === token)
    ?? room.members.find((m) => !m.connected && !!userId && m.userId === userId);
  if (existing) {
    existing.token = token;
    existing.connected = true;
    if (name && !room.game) existing.name = name;
    if (userId) Object.assign(existing, { userId, account: true });
    return existing;
  }
  if (room.game) err('This game is already underway.');
  if (room.members.length >= MAX_PLAYERS) err(`The table is full (${MAX_PLAYERS} players).`);
  if (!name) err('Choose a name first.');
  if (room.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) err('That name is taken at this table.');
  const m: Seat = { id: randomBytes(6).toString('hex'), token, name, connected: true, ready: false, account: !!userId, userId };
  room.members.push(m);
  return m;
}

/** A name claim from a new device, waiting for the host's answer. Keyed by seat id; lives in memory only. */
export interface Claim { code: string; token: string; socket: string; timer: NodeJS.Timeout }
export const claims = new Map<string, Claim>();

/** The dropped, account-free seat this name would claim, when joinRoom would not seat this token or account. */
export function claimable(room: Room, token: string, name: string, userId?: string) {
  if (room.members.some((m) => m.token === token || !m.connected && !!userId && m.userId === userId)) return undefined;
  return room.members.find((m) => !m.connected && !m.userId && !!name && m.name.toLowerCase() === name.toLowerCase());
}

const finished = (room: Room) => !room.game || room.game.phase === 'matchOver';

export function leaveRoom(room: Room, id: string) {
  if (!finished(room)) err('You cannot leave mid-game; close the tab to step away.');
  room.members = room.members.filter((m) => m.id !== id);
  if (room.hostId === id && room.members.length) room.hostId = room.members[0].id;
}

/** Hand the crown to the first connected member when the host has gone. */
export function passHost(room: Room) {
  const host = room.members.find((m) => m.id === room.hostId);
  if (host?.connected) return false;
  const next = room.members.find((m) => m.connected);
  if (!next) return false;
  room.hostId = next.id;
  next.ready = true;
  return true;
}

const requireHost = (room: Room, id: string) => room.hostId !== id && err('Only the host can do that.');

function deal(room: Room) {
  const seats = room.members.map((m) => m.id);
  for (let i = seats.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [seats[i], seats[j]] = [seats[j], seats[i]];
  }
  room.game = createGame(seats, rng);
  room.credited = false;
  room.started = Date.now();
}

export function startGame(room: Room, by: string) {
  requireHost(room, by);
  if (!finished(room)) err('A game is already running.');
  const gone = room.members.filter((m) => !m.connected).map((m) => m.name);
  if (gone.length) err(`${gone.join(', ')} disconnected. Return to the lobby to play without them.`);
  if (room.members.some((m) => !m.ready && m.id !== room.hostId)) err('Not everyone is ready.');
  deal(room); // createGame refuses fewer than 2 or more than 6
}

export function backToLobby(room: Room, by: string) {
  requireHost(room, by);
  if (!finished(room)) err('Finish the game first.');
  room.game = null;
  room.members = room.members.filter((m) => m.connected); // seats lost during the game would block the next start
  room.members.forEach((m) => (m.ready = m.id === room.hostId));
}

/** Same table again, minus anyone who has gone. */
export function rematch(room: Room, by: string) {
  requireHost(room, by);
  if (room.game?.phase !== 'matchOver') err('The match is not over yet.');
  const here = room.members.filter((m) => m.connected);
  if (here.length < 2) err('A rematch needs at least 2 players still at the table.');
  room.members = here;
  deal(room);
}

export function act(room: Room, by: string, action: string, arg: unknown) {
  const g = room.game ?? err('No game is running.');
  if (action !== 'play' && action !== 'keep') err('Unknown action.');
  const a = (arg ?? {}) as PlayArgs & KeepArgs;
  if (typeof a.turn !== 'number') err('That moment has passed.');
  const e = action === 'play'
    ? play(g, by, { card: a.card, target: a.target, guess: a.guess, turn: a.turn })
    : keep(g, by, { keep: a.keep, bottom: a.bottom, turn: a.turn });
  if (e) err(e);
}

export function stateFor(room: Room, me: string): StateMsg {
  return {
    me,
    room: {
      code: room.code,
      hostId: room.hostId,
      members: room.members.map(({ token: _t, userId: _u, ...m }) => m),
      game: room.game && publicView(room.game),
    },
    secret: room.game && privateView(room.game, me),
    // only the host sees who is asking for a seat back
    requests: me === room.hostId
      ? room.members.filter((m) => claims.get(m.id)?.code === room.code).map(({ id, name }) => ({ id, name }))
      : undefined,
  };
}

// ---------- persistence ----------
// shortcut: whole-file JSON snapshot; move to SQLite if rooms ever exceed a few thousand.
export function load(file: string) {
  try {
    for (const r of JSON.parse(readFileSync(file, 'utf8')) as Room[]) {
      r.members.forEach((m) => (m.connected = false));
      rooms.set(r.code, r);
    }
  } catch { /* first run */ }
}
let timer: NodeJS.Timeout | null = null;
export function save(file: string) {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + '.tmp', JSON.stringify([...rooms.values()]));
    renameSync(file + '.tmp', file);
  }, 300);
}
export function sweep(maxIdleMs: number) {
  const now = Date.now();
  for (const [code, r] of rooms)
    if (!r.members.some((m) => m.connected) && now - r.touched > maxIdleMs) rooms.delete(code);
}
