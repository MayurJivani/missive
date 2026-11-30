import { describe, it, expect } from 'vitest';
import {
  buildDeck, createGame, play, nextRound, validTargets, mustPlayCountess, privateView, type Game, type CardInst, type PlayArgs,
} from '../shared/engine.ts';
import { ORDER, TOKENS_TO_WIN, type CardName } from '../shared/cards.ts';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

let nextId = 900;
const inst = (card: CardName): CardInst => ({ id: nextId++, card });

/** A game with hands, deck (last element is drawn next) and the player to move set by hand. */
function rig(hands: CardName[][], deck: CardName[] = ['guard', 'guard', 'guard', 'guard'], removed: CardName = 'priest'): Game {
  const g = createGame(ids(hands.length), seeded(7));
  hands.forEach((h, i) => (g.players[`p${i}`].hand = h.map(inst)));
  g.deck = deck.map(inst);
  g.removed = inst(removed);
  g.faceUp = [];
  g.current = 'p0';
  return g;
}
const ok = (g: Game, by: string, a: PlayArgs) => expect(play(g, by, { turn: g.turn, ...a })).toBeNull();
const hand = (g: Game, id: string) => g.players[id].hand.map((c) => c.card);
const discards = (g: Game, id: string) => g.players[id].discards.map((c) => c.card);
const lastPlay = (g: Game) => [...g.log].reverse().find((e) => e.kind === 'play');

describe('deck and setup', () => {
  it('has the 21 cards', () => {
    const d = buildDeck();
    expect(d).toHaveLength(21);
    const count = (c: CardName) => d.filter((x) => x === c).length;
    expect(ORDER.map(count)).toEqual([2, 6, 2, 2, 2, 2, 2, 1, 1, 1]);
  });

  it.each([[2, 21 - 4 - 2 - 1, 3], [3, 21 - 1 - 3 - 1, 0], [4, 21 - 1 - 4 - 1, 0], [5, 21 - 1 - 5 - 1, 0], [6, 21 - 1 - 6 - 1, 0]])('deals %i players', (n, deck, faceUp) => {
    const g = createGame(ids(n), seeded(n));
    expect(g.removed).not.toBeNull();
    expect(g.faceUp).toHaveLength(faceUp);
    expect(g.deck).toHaveLength(deck);
    for (const id of g.seats) expect(g.players[id].hand).toHaveLength(id === g.current ? 2 : 1);
    expect(g.target).toBe(TOKENS_TO_WIN[n]);
  });

  it('shuffles with the rng it is given', () => {
    expect(createGame(ids(3), seeded(42))).toEqual(createGame(ids(3), seeded(42)));
    const deals = new Set([1, 2, 3, 4, 5].map((s) => JSON.stringify(createGame(ids(3), seeded(s)).deck.map((c) => c.card))));
    expect(deals.size).toBeGreaterThan(1);
  });

  it('needs 6, 5, 4, 3 or 3 tokens for 2 to 6 players', () => {
    expect(TOKENS_TO_WIN).toEqual({ 2: 6, 3: 5, 4: 4, 5: 3, 6: 3 });
    expect(() => createGame(ids(1), seeded(1))).toThrow(/2 to 6/);
    expect(() => createGame(ids(7), seeded(1))).toThrow(/2 to 6/);
  });
});

describe('card effects', () => {
  it('Guard: hit knocks out with the hand face up, miss does nothing', () => {
    const g = rig([['guard', 'priest'], ['baron'], ['king']]);
    expect(play(g, 'p0', { card: 'guard', target: 'p1', guess: 'guard', turn: g.turn })).toMatch(/other than Guard/);
    expect(play(g, 'p0', { card: 'guard', guess: 'baron', turn: g.turn })).toMatch(/Choose a player/);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.players.p1.out).toBe(true);
    expect(discards(g, 'p1')).toEqual(['baron']);
    expect(g.players.p1.hand).toEqual([]);
    expect(g.current).toBe('p2');

    const h = rig([['guard', 'priest'], ['baron'], ['king']]);
    ok(h, 'p0', { card: 'guard', target: 'p1', guess: 'king' });
    expect(h.players.p1.out).toBe(false);
    expect(lastPlay(h)).toMatchObject({ kind: 'play', outcome: { kind: 'guard', guess: 'king', hit: false } });
  });

  it('Priest: only the player who played it learns the card', () => {
    const g = rig([['priest', 'guard'], ['countess'], ['king']]);
    ok(g, 'p0', { card: 'priest', target: 'p1' });
    expect(privateView(g, 'p0')!.notes).toMatchObject([{ kind: 'peek', target: 'p1', card: { card: 'countess' } }]);
    expect(privateView(g, 'p1')!.notes).toEqual([]);
    expect(privateView(g, 'p2')!.notes).toEqual([]);
  });

  it('Baron: lower card is out, tie leaves both in, both see both cards', () => {
    const win = rig([['baron', 'king'], ['guard'], ['priest']]);
    ok(win, 'p0', { card: 'baron', target: 'p1' });
    expect(win.players.p1.out).toBe(true);
    expect(privateView(win, 'p0')!.notes).toMatchObject([{ kind: 'compare', mine: { card: 'king' }, theirs: { card: 'guard' } }]);
    expect(privateView(win, 'p1')!.notes).toMatchObject([{ kind: 'compare', mine: { card: 'guard' }, theirs: { card: 'king' } }]);
    expect(privateView(win, 'p2')!.notes).toEqual([]);

    const lose = rig([['baron', 'guard'], ['king'], ['priest']]);
    ok(lose, 'p0', { card: 'baron', target: 'p1' });
    expect(lose.players.p0.out).toBe(true);
    expect(discards(lose, 'p0')).toEqual(['baron', 'guard']);

    const tie = rig([['baron', 'priest'], ['priest'], ['king']]);
    ok(tie, 'p0', { card: 'baron', target: 'p1' });
    expect(tie.players.p0.out || tie.players.p1.out).toBe(false);
    expect(lastPlay(tie)).toMatchObject({ outcome: { kind: 'baron', loser: null } });
  });

  it('Handmaid: blocks targeting until the start of her player\'s next turn', () => {
    const g = rig([['handmaid', 'guard'], ['guard'], ['priest']], Array(8).fill('guard'));
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.players.p0.protected).toBe(true);
    expect(validTargets(g, 'p1', 'guard')).toEqual(['p2']);
    expect(play(g, 'p1', { card: 'guard', target: 'p0', guess: 'priest', turn: g.turn })).toMatch(/Choose a player/);
    ok(g, 'p1', { card: 'guard', target: 'p2', guess: 'king' });
    ok(g, 'p2', { card: 'guard', target: 'p1', guess: 'king' });
    expect(g.current).toBe('p0');
    expect(g.players.p0.protected).toBe(false);
  });

  it('a targeted card with every other player protected has no effect', () => {
    const g = rig([['guard', 'king'], ['princess'], ['priest']]);
    g.players.p1.protected = g.players.p2.protected = true;
    expect(validTargets(g, 'p0', 'king')).toEqual([]);
    expect(play(g, 'p0', { card: 'king', target: 'p1', turn: g.turn })).toMatch(/no effect/);
    ok(g, 'p0', { card: 'guard' });
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'nothing' } });
    expect(hand(g, 'p0')).toEqual(['king']);
    expect(g.players.p1.out).toBe(false);
  });

  it('Prince: target discards and draws; self is allowed; the Princess discarded is out', () => {
    const g = rig([['prince', 'guard'], ['baron'], ['priest']], ['guard', 'king', 'countess']);
    ok(g, 'p0', { card: 'prince', target: 'p1' });
    expect(discards(g, 'p1')).toEqual(['baron']);
    expect(hand(g, 'p1')).toEqual(['countess', 'king']); // drew the countess, then his own turn's king

    const self = rig([['prince', 'priest'], ['baron'], ['guard']], ['guard', 'handmaid']);
    expect(validTargets(self, 'p0', 'prince')).toContain('p0');
    ok(self, 'p0', { card: 'prince', target: 'p0' });
    expect(discards(self, 'p0')).toEqual(['prince', 'priest']);
    expect(hand(self, 'p0')).toEqual(['handmaid']);

    const kill = rig([['prince', 'guard'], ['princess'], ['priest']]);
    ok(kill, 'p0', { card: 'prince', target: 'p1' });
    expect(kill.players.p1.out).toBe(true);
    expect(kill.players.p1.hand).toEqual([]);
    expect(discards(kill, 'p1')).toEqual(['princess']);
  });

  it('Prince with an empty deck draws the card set aside', () => {
    const g = rig([['prince', 'guard'], ['baron'], ['priest']], [], 'princess');
    ok(g, 'p0', { card: 'prince', target: 'p1' });
    expect(hand(g, 'p1')).toEqual(['princess']);
    expect(g.removed).toBeNull();
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'prince', drewRemoved: true } });
    expect(g.result).toMatchObject({ reason: 'deck', winners: ['p1'] });
  });

  it('King: trade hands, both sides note the trade', () => {
    const g = rig([['king', 'guard'], ['priest'], ['princess']]);
    ok(g, 'p0', { card: 'king', target: 'p2' });
    expect(hand(g, 'p0')).toEqual(['princess']);
    expect(hand(g, 'p2')).toEqual(['guard']);
    expect(privateView(g, 'p0')!.notes).toMatchObject([{ kind: 'trade', gave: { card: 'guard' }, got: { card: 'princess' } }]);
    expect(privateView(g, 'p2')!.notes).toMatchObject([{ kind: 'trade', gave: { card: 'princess' }, got: { card: 'guard' } }]);
  });

  it('Countess: forced with King or Prince, optional otherwise', () => {
    for (const other of ['king', 'prince'] as const) {
      const g = rig([['countess', other], ['guard'], ['priest']]);
      expect(mustPlayCountess(g.players.p0.hand)).toBe(true);
      expect(play(g, 'p0', { card: other, target: 'p1', turn: g.turn })).toMatch(/Countess must be played/);
      ok(g, 'p0', { card: 'countess' });
    }
    const free = rig([['countess', 'guard'], ['baron'], ['priest']]);
    expect(mustPlayCountess(free.players.p0.hand)).toBe(false);
    ok(free, 'p0', { card: 'guard', target: 'p1', guess: 'king' });
  });

  it('discarding the Princess knocks you out', () => {
    const g = rig([['princess', 'guard'], ['baron'], ['priest']]);
    ok(g, 'p0', { card: 'princess' });
    expect(g.players.p0.out).toBe(true);
    expect(discards(g, 'p0')).toEqual(['princess', 'guard']);
  });
});

describe('round and match end', () => {
  it('last player standing takes a token, hands stay hidden', () => {
    const g = rig([['guard', 'priest'], ['baron']]);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.phase).toBe('roundOver');
    expect(g.result).toMatchObject({ reason: 'last', winners: ['p0'], hands: null });
    expect(g.players.p0.tokens).toBe(1);
  });

  it('an empty deck ends the round and the highest card wins', () => {
    const g = rig([['guard', 'handmaid'], ['king'], ['priest']], []);
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.result).toMatchObject({ reason: 'deck', winners: ['p1'], hands: { p0: { card: 'guard' }, p1: { card: 'king' } } });
    expect(g.players.p1.tokens).toBe(1);
  });

  it('a tie gives every tied player a token, whatever their discards', () => {
    const t = rig([['handmaid', 'baron'], ['baron']], []);
    t.players.p0.discards = [inst('guard')];
    t.players.p1.discards = [inst('prince')];
    ok(t, 'p0', { card: 'handmaid' });
    expect(t.result!.winners).toEqual(['p0', 'p1']);
    expect([t.players.p0.tokens, t.players.p1.tokens]).toEqual([1, 1]);
  });

  it.each([2, 3, 4, 5, 6])('the match ends at the token target for %i players', (n) => {
    const g = rig([['guard', 'priest'], ...Array(n - 1).fill(['baron'])]);
    for (const id of g.seats.slice(2)) Object.assign(g.players[id], { out: true, hand: [] });
    g.players.p0.tokens = TOKENS_TO_WIN[n] - 1;
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.phase).toBe('matchOver');
    expect(g.players.p0.tokens).toBe(TOKENS_TO_WIN[n]);
    expect(g.matchWinners).toEqual(['p0']);
    expect(nextRound(g, seeded(1))).toMatch(/still being played/);
  });

  it('the round winner starts the next round', () => {
    const g = rig([['baron', 'guard'], ['king']]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(g.result!.winners).toEqual(['p1']);
    expect(nextRound(g, seeded(3))).toBeNull();
    expect(g.round).toBe(2);
    expect(g.current).toBe('p1');
    expect(g.players.p1.hand).toHaveLength(2);
  });
});

describe('invalid actions', () => {
  it('refuses plays out of turn, of cards not held, stale, unknown, or after the round', () => {
    const g = rig([['guard', 'priest'], ['baron'], ['king']]);
    expect(play(g, 'p1', { card: 'baron', target: 'p0', turn: g.turn })).toMatch(/not your turn/);
    expect(play(g, 'p0', { card: 'king', target: 'p1', turn: g.turn })).toMatch(/do not hold/);
    expect(play(g, 'p0', { card: 'priest', target: 'p1', turn: g.turn - 1 })).toMatch(/passed/);
    expect(play(g, 'p0', { card: 'joker' as CardName, turn: g.turn })).toMatch(/Unknown card/);
    g.phase = 'roundOver';
    expect(play(g, 'p0', { card: 'priest', target: 'p1', turn: g.turn })).toMatch(/round is over/);
  });
});
