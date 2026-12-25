// Turns the public log into paced, readable moments. Every play is told on its own and held for a
// breath before anyone may act again, so nobody misses what just happened at the table.
import { useEffect, useRef, useState } from 'react';
import { CARDS } from '../../shared/cards.ts';
import type { LogEvent, PublicGame } from '../../shared/engine.ts';
import { play as sfx } from '../sound.ts';

export type PlayEvent = Extract<LogEvent, { kind: 'play' }>;

/** How long one play holds the stage: longer when there is more to take in. Shorter when several are queued (a reconnect). */
const dwell = (e: PlayEvent) =>
  e.out.length ? 5200 : ['guard', 'baron', 'prince', 'king'].includes(e.outcome.kind) ? 4600 : 3600;
const CATCH_UP = 1800;
/** A beat of quiet after each moment, so one scene leaves before the next arrives. */
const BREATH = 550;

export function usePacing(game: PublicGame) {
  const [queue, setQueue] = useState<PlayEvent[]>([]);
  // counters, not a flag: a skip batched with the breath's end must still start a fresh breath
  const [ended, setEnded] = useState(0);
  const [rested, setRested] = useState(0);
  const rest = ended !== rested;
  const next = () => { setQueue((q) => q.slice(1)); setEnded((n) => n + 1); };
  const seen = useRef<number | null>(null);

  useEffect(() => {
    const maxSeq = game.log.reduce((m, e) => Math.max(m, e.seq), 0);
    if (seen.current == null) { seen.current = maxSeq; return; } // joining mid-round: don't replay history
    const fresh = game.log.filter((e): e is PlayEvent => e.kind === 'play' && e.seq > seen.current!);
    seen.current = Math.max(seen.current, maxSeq);
    if (fresh.length) setQueue((q) => [...q, ...fresh]);
  }, [game.log]);

  useEffect(() => {
    if (ended === rested) return;
    const t = setTimeout(() => setRested(ended), BREATH);
    return () => clearTimeout(t);
  }, [ended, rested]);

  const current = rest ? null : queue[0] ?? null;
  useEffect(() => {
    if (!current) return;
    sfx(soundFor(current));
    const t = setTimeout(next, queue.length > 1 ? CATCH_UP : dwell(current));
    return () => clearTimeout(t);
  }, [current, queue.length]);

  return {
    current,
    /** Card ids still waiting to be told: they stay off the discard rows until their moment. */
    pendingIds: new Set(queue.map((e) => e.card.id)),
    skip: next,
    calm: queue.length === 0 && !rest,
  };
}

function soundFor(e: PlayEvent) {
  if (e.out.length) return 'out' as const;
  switch (e.outcome.kind) {
    case 'priest': return 'reveal' as const;
    case 'handmaid': return 'protect' as const;
    case 'king': return 'page' as const;
    case 'countess': return 'chime' as const;
    default: return 'place' as const;
  }
}

/** One line of narration for a play, in the court's voice. */
export function tell(e: PlayEvent, name: (id: string) => string, me: string): { line: string; aside?: string } {
  const who = e.player === me ? 'You' : name(e.player);
  const them = e.target ? (e.target === me ? 'you' : name(e.target)) : '';
  const title = CARDS[e.card.card].title;
  const o = e.outcome;
  switch (o.kind) {
    case 'guard':
      return {
        line: `${who} ${e.player === me ? 'ask' : 'asks'} whether ${them} ${e.target === me ? 'hold' : 'holds'} the ${CARDS[o.guess].title}.`,
        aside: o.hit ? `Right! ${cap(them)} ${e.target === me ? 'are' : 'is'} out of the round.` : 'A wrong guess.',
      };
    case 'priest': return { line: `${who} ${verb(e, me, 'look')} at ${possessive(them, e.target === me)} hand in secret.` };
    case 'baron':
      return {
        line: `${who} and ${them} compare hands in secret.`,
        aside: o.loser ? `${cap(o.loser === me ? 'you' : name(o.loser))} ${o.loser === me ? 'are' : 'is'} out of the round.` : 'A tie. Both stay in.',
      };
    case 'handmaid': return { line: `${who} ${verb(e, me, 'take')} the Handmaid's protection until ${e.player === me ? 'your' : 'their'} next turn.` };
    case 'prince':
      return {
        line: `${who} ${verb(e, me, 'make')} ${e.target === e.player ? (e.player === me ? 'yourself' : 'themselves') : them} discard the ${CARDS[o.discarded.card].title}.`,
        aside: e.out.length ? 'It was the Princess! Out of the round.' : o.drewRemoved ? 'The deck is empty, so the card set aside is drawn.' : 'A fresh card is drawn.',
      };
    case 'king': return { line: `${who} ${verb(e, me, 'trade')} hands with ${them}.` };
    case 'countess': return { line: `${who} ${verb(e, me, 'play')} the Countess.`, aside: 'Was she forced, or is it a bluff?' };
    case 'princess': return { line: `${who} ${verb(e, me, 'discard')} the Princess!`, aside: `${e.player === me ? 'You are' : `${name(e.player)} is`} out of the round.` };
    case 'spy': return { line: `${who} ${verb(e, me, 'play')} a Spy.`, aside: 'If no one else still in the round plays a Spy, that is one more token.' };
    case 'chancellor':
      return o.drew
        ? { line: `${who} ${verb(e, me, 'consult')} the Chancellor and ${verb(e, me, 'draw')} ${o.drew === 1 ? 'the last card' : 'two cards'}.`, aside: 'One is kept; the rest go back under the deck.' }
        : { line: `${who} ${verb(e, me, 'play')} the Chancellor.`, aside: 'The deck is empty, so nothing happens.' };
    case 'nothing': return { line: `${who} ${verb(e, me, 'play')} the ${title}.`, aside: 'Everyone else is protected, so nothing happens.' };
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const verb = (e: PlayEvent, me: string, v: string) => (e.player === me ? v : `${v}s`);
const possessive = (them: string, isMe: boolean) => (isMe ? 'your' : `${them}'s`);
