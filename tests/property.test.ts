import { describe, it, expect } from 'vitest';
import {
  buildDeck, createGame, play, keep, nextRound, validTargets, mustPlayCountess, shuffle,
  type Game, type CardInst, type PlayArgs,
} from '../shared/engine.ts';
import { ORDER } from '../shared/cards.ts';

// ---------- helpers ----------

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const pick = <T>(rng: () => number, xs: T[]) => xs[Math.floor(rng() * xs.length)];
const allCards = (g: Game): CardInst[] => [...g.deck, ...g.faceUp, ...(g.removed ? [g.removed] : []),
  ...g.seats.flatMap((id) => [...g.players[id].hand, ...g.players[id].discards])];
const lastPlay = (g: Game) => [...g.log].reverse().find((e) => e.kind === 'play');

/** A random legal play, voluntary Countess included. */
function randomPlay(g: Game, rng: () => number): PlayArgs {
  const me = g.players[g.current];
  const card = mustPlayCountess(me.hand) ? 'countess' : pick(rng, me.hand).card;
  const targets = validTargets(g, g.current, card);
  const target = targets.length ? pick(rng, targets) : null;
  const guess = card === 'guard' && target ? pick(rng, ORDER.filter((c) => c !== 'guard')) : null;
  return { card, target, guess, turn: g.turn };
}

/** Every invariant that holds after any action. `drew` is the pending Chancellor draw, if any. */
function check(g: Game) {
  const total = buildDeck().length;
  const all = allCards(g);
  expect(all).toHaveLength(total);
  expect(new Set(all.map((c) => c.id)).size).toBe(total);
  expect(all.map((c) => c.card).sort()).toEqual(buildDeck().sort());
  const drew = g.chancellor ? (lastPlay(g) as { outcome: { drew: number } }).outcome.drew : 0;
  if (g.phase === 'turn') expect(g.players[g.current].out).toBe(false);
  for (const id of g.seats) {
    const p = g.players[id];
    const want = p.out ? 0 : g.phase === 'turn' && id === g.current ? 2 + drew - (g.chancellor ? 1 : 0) : 1;
    expect(p.hand, `hand of ${id}`).toHaveLength(want);
    if (p.out) expect(p.protected).toBe(false);
  }
  const reached = g.seats.filter((id) => g.players[id].tokens >= g.target);
  expect(g.matchWinners).toEqual(g.phase === 'matchOver' ? reached : []);
  if (g.phase === 'roundOver') expect(reached).toEqual([]);
  if (g.phase === 'matchOver') expect(reached.length).toBeGreaterThan(0);
}

/** Token changes: none inside a round; at round end exactly +1 per winner and +1 for the lone Spy. */
function checkTokens(g: Game, before: number[], roundEnded: boolean) {
  g.seats.forEach((id, i) => {
    const delta = g.players[id].tokens - before[i];
    if (!roundEnded) return expect(delta).toBe(0);
    const want = (g.result!.winners.includes(id) ? 1 : 0) + (g.result!.spy === id ? 1 : 0);
    expect(delta, `token delta of ${id}`).toBe(want);
    expect(delta).toBeLessThanOrEqual(2);
  });
}

interface Stats { keeps: number; spyTokens: number; deckOuts: number; shared: number; multiWinners: number; refusals: number }

/** One whole match; every action checks the invariants and a refused action is checked not to mutate. */
function runMatch(seed: number, s: Stats) {
  const rng = mulberry32(seed);
  const n = 2 + (seed % 5);
  const g = createGame(ids(n), rng);
  check(g);
  for (let step = 0; g.phase !== 'matchOver'; step++) {
    expect(step).toBeLessThan(5000);
    const tokens = g.seats.map((id) => g.players[id].tokens);
    const { round, turn } = g;

    // a refused action never changes the state
    const snapshot = JSON.stringify(g);
    const other = g.seats.find((id) => id !== g.current)!;
    expect(play(g, other, { card: g.players[other].hand[0]?.card ?? 'guard', turn: g.turn })).toBeTypeOf('string');
    expect(play(g, g.current, { card: 'guard', turn: g.turn + 1 })).toBeTypeOf('string');
    expect(JSON.stringify(g)).toBe(snapshot);
    s.refusals += 2;

    if (g.phase === 'roundOver') {
      expect(nextRound(g, rng)).toBeNull();
      expect(g.round).toBe(round + 1);
      checkTokens(g, tokens, false);
    } else if (g.chancellor) {
      const hand = g.players[g.current].hand;
      const kept = pick(rng, hand);
      const bottom = shuffle(hand.filter((c) => c !== kept), rng);
      const deckBefore = g.deck.slice();
      const mover = g.current;
      expect(keep(g, mover, { keep: kept.id, bottom: bottom.map((c) => c.id), turn: g.turn })).toBeNull();
      s.keeps++;
      expect(g.turn).toBe(turn + 1);
      expect(g.players[mover].hand).toEqual([kept]);
      // the round always goes on after a keep: the deck is back to its pre-Chancellor size
      expect(g.phase).toBe('turn');
      const expected = [...bottom, ...deckBefore];
      const drawn = expected.pop()!;
      expect(g.players[g.current].hand.at(-1)).toEqual(drawn);
      expect(g.deck.map((c) => c.id)).toEqual(expected.map((c) => c.id));
      checkTokens(g, tokens, false);
    } else {
      const args = randomPlay(g, rng);
      expect(play(g, g.current, args), `seed ${seed} step ${step} ${JSON.stringify(args)}`).toBeNull();
      expect(g.turn).toBe(g.chancellor ? turn : turn + 1);
      const ended = g.phase !== 'turn';
      checkTokens(g, tokens, ended);
      if (ended) {
        expect(g.round).toBe(round);
        if (g.result!.spy) s.spyTokens++;
        if (g.result!.reason === 'deck') s.deckOuts++;
        if (g.result!.winners.length > 1) s.shared++;
      }
    }
    check(g);
  }
  expect(g.matchWinners.length).toBeGreaterThan(0);
  if (g.matchWinners.length > 1) s.multiWinners++;
  for (const id of g.seats) {
    if (g.matchWinners.includes(id)) expect(g.players[id].tokens).toBeGreaterThanOrEqual(g.target);
    else expect(g.players[id].tokens).toBeLessThan(g.target);
  }
}

describe('property: seeded random matches', () => {
  it('600 matches over 2 to 6 players keep every invariant after every action', () => {
    const s: Stats = { keeps: 0, spyTokens: 0, deckOuts: 0, shared: 0, multiWinners: 0, refusals: 0 };
    for (let seed = 1; seed <= 600; seed++) {
      try {
        runMatch(seed, s);
      } catch (e) {
        throw new Error(`failed at seed ${seed}: ${(e as Error).message}`);
      }
    }
    // the random walk really reached the interesting paths
    expect(s.keeps).toBeGreaterThan(100);
    expect(s.spyTokens).toBeGreaterThan(20);
    expect(s.deckOuts).toBeGreaterThan(100);
    expect(s.shared).toBeGreaterThan(0);
  }, 120000);
});
