// Futile Party (club.futile.studio/party.js): a no-op unless the page was opened from a party.
import type { StateMsg } from '../shared/protocol.ts';

declare global {
  interface Window {
    FutileParty?: {
      active: boolean;
      isHost: boolean;
      name: string;
      code: string;
      room(code: string): void;
      caps(list: string[]): void;
      on(cmd: string, fn: (arg?: unknown) => void): void;
      results(rows: { name: string; score: number; team?: string; role?: string }[], opts: { rounds?: number; highlights?: string[]; over?: boolean }): void;
      back(): void;
    };
  }
}

/** Final ranking of a finished match, scored in tokens of affection. */
export function partyResults({ room }: StateMsg) {
  const g = room.game!;
  const name = (id: string) => room.members.find((m) => m.id === id)?.name ?? 'Someone';
  const rows = g.seats.map((id) => ({ name: name(id), score: g.players[id].tokens }));
  return { rows, rounds: g.round, highlights: [`${g.matchWinners.map(name).join(' and ')} reached ${g.target} tokens in ${g.round} rounds`] };
}

let reportedRoom = '';
let reported = false;
/** Host screen: tell the party our room code once, and the results once per finished match. */
export function reportToParty(state: StateMsg) {
  const p = window.FutileParty;
  if (!p?.isHost || state.room.hostId !== state.me) return;
  if (reportedRoom !== state.room.code) p.room((reportedRoom = state.room.code));
  const over = state.room.game?.phase === 'matchOver';
  if (over && !reported) {
    const { rows, rounds, highlights } = partyResults(state);
    p.results(rows, { rounds, highlights, over: true });
  }
  reported = over;
}
