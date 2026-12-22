import type { PublicGame, PrivateView } from './engine.ts';

export interface Member {
  id: string;
  name: string;
  connected: boolean;
  ready: boolean;
  /** Set when the player is signed in, so their ledger can be credited. */
  account?: boolean;
}

export interface RoomView {
  code: string;
  hostId: string;
  members: Member[];
  game: PublicGame | null;
}

/** One per socket, rebuilt on every change: the room as everyone sees it, plus your own secrets. */
export interface StateMsg {
  me: string;
  room: RoomView;
  secret: PrivateView | null;
}

export type Ack = (r: { ok: boolean; error?: string; code?: string }) => void;

export interface PublicUser { id: string; email: string; name: string; stats: Stats; club: boolean }
export interface Stats { matches: number; wins: number; rounds: number; tokens: number }
