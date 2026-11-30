import { describe, it, expect } from 'vitest';
import {
  buildDeck, createGame, play, keep, nextRound, validTargets, publicView, privateView,
  type Game, type CardInst, type PlayArgs, type KeepArgs,
} from '../shared/engine.ts';
import { CARDS, ORDER, TOKENS_TO_WIN, type CardName } from '../shared/cards.ts';

// ---------- helpers ----------

/** Small seeded PRNG so every deal is reproducible. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

let nextId = 5000;
const inst = (card: CardName): CardInst => ({ id: nextId++, card });

/**
 * A game whose hands, deck (last element is drawn next), set-aside card and mover are set by hand.
 * Players beyond `hands` hold a Handmaid.
 */
function rig(n: number, hands: CardName[][], deck: CardName[] = Array(6).fill('guard'), removed: CardName = 'priest'): Game {
  const g = createGame(ids(n), mulberry32(7));
  g.seats.forEach((id, i) => {
    g.players[id].hand = (hands[i] ?? ['handmaid']).map(inst);
    g.players[id].discards = [];
  });
  g.deck = deck.map(inst);
  g.removed = inst(removed);
  g.faceUp = [];
  g.current = 'p0';
  return g;
}
/** Takes a player out of the round as if eliminated earlier, with those cards face up. */
function knockOut(g: Game, id: string, discards: CardName[] = ['guard']) {
  Object.assign(g.players[id], { out: true, protected: false, hand: [], discards: discards.map(inst) });
}
const ok = (g: Game, by: string, a: PlayArgs) => expect(play(g, by, { turn: g.turn, ...a })).toBeNull();
const okKeep = (g: Game, by: string, a: Omit<KeepArgs, 'turn'>) => expect(keep(g, by, { turn: g.turn, ...a })).toBeNull();
/** A refused action returns an error and never changes the state. */
function refused(g: Game, act: () => string | null, msg?: RegExp) {
  const before = JSON.stringify(g);
  const e = act();
  expect(typeof e).toBe('string');
  if (msg) expect(e).toMatch(msg);
  expect(JSON.stringify(g)).toBe(before);
}
const hand = (g: Game, id: string) => g.players[id].hand.map((c) => c.card);
const discards = (g: Game, id: string) => g.players[id].discards.map((c) => c.card);
const lastPlay = (g: Game) => [...g.log].reverse().find((e) => e.kind === 'play');
const allCards = (g: Game) => [...g.deck, ...g.faceUp, ...(g.removed ? [g.removed] : []),
  ...g.seats.flatMap((id) => [...g.players[id].hand, ...g.players[id].discards])];
const faceOf = (c: CardInst) => `{"id":${c.id},"card"`;
const tokens = (g: Game) => g.seats.map((id) => g.players[id].tokens);

/** Card effects run at a small, a 5- and a full 6-player table. */
const COUNTS = [3, 5, 6];

// ---------- 1. deck and setup ----------

describe('setup for every player count', () => {
  it('builds the 21-card deck', () => {
    const d = buildDeck();
    expect(d).toHaveLength(21);
    expect(ORDER).toEqual(['spy', 'guard', 'priest', 'baron', 'handmaid', 'prince', 'chancellor', 'king', 'countess', 'princess']);
    expect(ORDER.map((c) => d.filter((x) => x === c).length)).toEqual([2, 6, 2, 2, 2, 2, 2, 1, 1, 1]);
  });

  it('uses the 2019 values 0 to 9', () => {
    expect(ORDER.map((c) => CARDS[c].value)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it.each([
    [2, 14, 3, 6],
    [3, 16, 0, 5],
    [4, 15, 0, 4],
    [5, 14, 0, 3],
    [6, 13, 0, 3],
  ] as const)('%i players: deck %i after the deal, %i face up, %i tokens to win', (n, deck, up, target) => {
    const total = 21;
    for (let seed = 1; seed <= 20; seed++) {
      const g = createGame(ids(n), mulberry32(seed));
      expect(g.target).toBe(target);
      expect(g.deck).toHaveLength(deck);
      expect(g.faceUp).toHaveLength(up);
      expect(g.removed).not.toBeNull();
      expect(g.round).toBe(1);
      expect(g.phase).toBe('turn');
      expect(g.chancellor).toBe(false);
      for (const id of g.seats) expect(g.players[id].hand).toHaveLength(id === g.current ? 2 : 1);
      const all = allCards(g);
      expect(all).toHaveLength(total);
      expect(new Set(all.map((c) => c.id)).size).toBe(total);
      expect(all.map((c) => c.card).sort()).toEqual(buildDeck().sort());
      expect(publicView(g).removedHidden).toBe(true);
    }
  });

  it.each([1, 7, 0])('refuses %i players', (n) => {
    expect(() => createGame(ids(n), mulberry32(1))).toThrow(/2 to 6/);
  });

  it('needs 6, 5, 4, 3, 3 tokens for 2 to 6 players', () => {
    expect(TOKENS_TO_WIN).toEqual({ 2: 6, 3: 5, 4: 4, 5: 3, 6: 3 });
  });

  it('starts with a random seat chosen by the rng', () => {
    const starters = new Set(Array.from({ length: 40 }, (_, s) => createGame(ids(5), mulberry32(s)).current));
    expect(starters.size).toBeGreaterThan(1);
  });
});

// ---------- 2. card effects ----------

describe.each(COUNTS)('card effects (%i players)', (n) => {
  const named = ORDER.filter((c) => c !== 'guard');

  it.each(named)('Guard naming %s knocks out its holder, hand face up', (card) => {
    const g = rig(n, [['guard', 'priest'], [card]]);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: card });
    expect(g.players.p1.out).toBe(true);
    expect(g.players.p1.hand).toEqual([]);
    expect(discards(g, 'p1')).toEqual([card]);
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'guard', guess: card, hit: true }, out: ['p1'] });
  });

  it.each(named)('Guard naming %s wrongly does nothing', (card) => {
    const other = named.find((c) => c !== card)!;
    const g = rig(n, [['guard', 'priest'], [other]]);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: card });
    expect(g.players.p1.out).toBe(false);
    expect(g.players.p1.hand[0].card).toBe(other); // plus the card drawn for p1's turn
  });

  it('Guard may not name Guard', () => {
    const g = rig(n, [['guard', 'priest'], ['guard']]);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p1', guess: 'guard', turn: g.turn }), /other than Guard/);
  });

  it('Guard needs a guess when a target exists', () => {
    const g = rig(n, [['guard', 'priest'], ['baron']]);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p1', turn: g.turn }), /other than Guard/);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p1', guess: null, turn: g.turn }), /other than Guard/);
  });

  it.each(['__proto__', 'toString', 'constructor', 'hasOwnProperty', 'joker', ''])('Guard refuses the guess %j', (guess) => {
    const g = rig(n, [['guard', 'priest'], ['baron']]);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p1', guess: guess as CardName, turn: g.turn }), /other than Guard/);
  });

  it('Guard refuses yourself as target', () => {
    const g = rig(n, [['guard', 'priest'], ['baron']]);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p0', guess: 'priest', turn: g.turn }), /Choose a player/);
  });

  it('Guard refuses a protected player while another is legal', () => {
    const g = rig(n, [['guard', 'priest'], ['baron'], ['king']]);
    g.players.p1.protected = true;
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron', turn: g.turn }), /Choose a player/);
  });

  it('Guard refuses an out player while another is legal', () => {
    const g = rig(n, [['guard', 'priest'], ['baron'], ['king']]);
    knockOut(g, 'p2');
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p2', guess: 'king', turn: g.turn }), /Choose a player/);
  });

  it('Guard refuses an omitted or unknown target while a legal one exists', () => {
    const g = rig(n, [['guard', 'priest'], ['baron']]);
    refused(g, () => play(g, 'p0', { card: 'guard', guess: 'baron', turn: g.turn }), /Choose a player/);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'nobody', guess: 'baron', turn: g.turn }), /Choose a player/);
    refused(g, () => play(g, 'p0', { card: 'guard', target: '__proto__', guess: 'baron', turn: g.turn }), /Choose a player/);
  });

  it('Guard with every other player protected or out has no effect and needs no target or guess', () => {
    const g = rig(n, [['guard', 'priest'], ['baron'], ['king'], ['handmaid'], ['handmaid']]);
    for (const id of g.seats.slice(1)) g.players[id].protected = true;
    knockOut(g, 'p2');
    expect(validTargets(g, 'p0', 'guard')).toEqual([]);
    refused(g, () => play(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron', turn: g.turn }), /no effect/);
    ok(g, 'p0', { card: 'guard' });
    expect(lastPlay(g)).toMatchObject({ target: null, outcome: { kind: 'nothing' }, out: [] });
    expect(g.players.p1.out).toBe(false);
    expect(discards(g, 'p0')).toEqual(['guard']);
  });

  it('Priest shows the target card to the priest only', () => {
    const g = rig(n, [['priest', 'guard'], ['countess'], ['king']]);
    ok(g, 'p0', { card: 'priest', target: 'p1' });
    const seen = g.notes[0];
    expect(privateView(g, 'p0')!.notes).toMatchObject([{ kind: 'peek', for: 'p0', target: 'p1', card: { card: 'countess' } }]);
    for (const id of g.seats.slice(1)) expect(privateView(g, id)!.notes).toEqual([]);
    expect(publicView(g)).not.toHaveProperty('notes');
    expect(JSON.stringify(publicView(g))).not.toContain(faceOf((seen as { card: CardInst }).card));
  });

  it('Priest refuses a protected target', () => {
    const g = rig(n, [['priest', 'guard'], ['countess'], ['king']]);
    g.players.p1.protected = true;
    refused(g, () => play(g, 'p0', { card: 'priest', target: 'p1', turn: g.turn }), /Choose a player/);
  });

  it('Baron: the lower card is out, both see both cards, nobody else does', () => {
    const g = rig(n, [['baron', 'king'], ['guard'], ['priest']]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(g.players.p1.out).toBe(true);
    expect(discards(g, 'p1')).toEqual(['guard']);
    expect(privateView(g, 'p0')!.notes).toMatchObject([{ kind: 'compare', mine: { card: 'king' }, theirs: { card: 'guard' } }]);
    expect(privateView(g, 'p1')!.notes).toMatchObject([{ kind: 'compare', mine: { card: 'guard' }, theirs: { card: 'king' } }]);
    expect(privateView(g, 'p2')!.notes).toEqual([]);
  });

  it('Baron: the player of the Baron loses with the lower card', () => {
    const g = rig(n, [['baron', 'guard'], ['king'], ['priest']]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(g.players.p0.out).toBe(true);
    expect(discards(g, 'p0')).toEqual(['baron', 'guard']);
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'baron', loser: 'p0' }, out: ['p0'] });
  });

  it('Baron: a tie knocks nobody out', () => {
    const g = rig(n, [['baron', 'priest'], ['priest'], ['king']]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect([g.players.p0.out, g.players.p1.out]).toEqual([false, false]);
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'baron', loser: null }, out: [] });
  });

  it('Handmaid protects until exactly the start of her player\'s next turn, through other eliminations', () => {
    const g = rig(Math.max(n, 4), [['handmaid', 'guard'], ['guard'], ['baron'], ['priest']], Array(10).fill('guard'));
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.players.p0.protected).toBe(true);
    expect(publicView(g).players.p0.protected).toBe(true);
    expect(validTargets(g, 'p1', 'guard')).not.toContain('p0');
    refused(g, () => play(g, 'p1', { card: 'guard', target: 'p0', guess: 'priest', turn: g.turn }), /Choose a player/);
    ok(g, 'p1', { card: 'guard', target: 'p2', guess: 'baron' });
    expect(g.players.p2.out).toBe(true);
    expect(g.current).toBe('p3');
    expect(g.players.p0.protected).toBe(true);
    expect(validTargets(g, 'p3', 'king')).toEqual(g.seats.filter((id) => !['p0', 'p2', 'p3'].includes(id)));
    while (g.current !== 'p0') {
      expect(g.players.p0.protected).toBe(true);
      ok(g, g.current, { card: 'guard', target: 'p1', guess: 'princess' });
    }
    expect(g.players.p0.protected).toBe(false);
    expect(validTargets(g, 'p0', 'guard')).toContain('p1');
  });

  it('Prince: target discards and draws from the deck', () => {
    const g = rig(n, [['prince', 'guard'], ['baron'], ['priest']], ['guard', 'king', 'countess']);
    ok(g, 'p0', { card: 'prince', target: 'p1' });
    expect(discards(g, 'p1')).toEqual(['baron']);
    expect(hand(g, 'p1')).toEqual(['countess', 'king']); // drew the countess, then his own turn's king
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'prince', discarded: { card: 'baron' }, drewRemoved: false } });
  });

  it('Prince on yourself discards your other card and draws', () => {
    const g = rig(n, [['prince', 'priest'], ['baron'], ['guard']], ['guard', 'handmaid']);
    expect(validTargets(g, 'p0', 'prince')).toContain('p0');
    ok(g, 'p0', { card: 'prince', target: 'p0' });
    expect(discards(g, 'p0')).toEqual(['prince', 'priest']);
    expect(hand(g, 'p0')).toEqual(['handmaid']);
  });

  it('Prince on the Princess holder knocks them out without a draw', () => {
    const g = rig(n, [['prince', 'guard'], ['princess'], ['priest']]);
    const deckBefore = g.deck.length;
    ok(g, 'p0', { card: 'prince', target: 'p1' });
    expect(g.players.p1.out).toBe(true);
    expect(g.players.p1.hand).toEqual([]);
    expect(discards(g, 'p1')).toEqual(['princess']);
    expect(g.deck).toHaveLength(deckBefore - 1); // only the next player's draw
  });

  it('Prince on yourself while holding the Princess knocks you out', () => {
    const g = rig(n, [['prince', 'princess'], ['baron'], ['priest']]);
    ok(g, 'p0', { card: 'prince', target: 'p0' });
    expect(g.players.p0.out).toBe(true);
    expect(discards(g, 'p0')).toEqual(['prince', 'princess']);
  });

  it('Prince with an empty deck draws the set-aside card, which is then gone', () => {
    const g = rig(n, [['prince', 'guard'], ['baron'], ['priest']], [], 'princess');
    expect(publicView(g).removedHidden).toBe(true);
    const removedId = g.removed!.id;
    ok(g, 'p0', { card: 'prince', target: 'p1' });
    expect(g.players.p1.hand).toEqual([{ id: removedId, card: 'princess' }]);
    expect(g.removed).toBeNull();
    expect(publicView(g).removedHidden).toBe(false);
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'prince', drewRemoved: true } });
    expect(g.result).toMatchObject({ reason: 'deck', winners: ['p1'], removed: null });
  });

  it('Prince on yourself with an empty deck draws the set-aside card', () => {
    const g = rig(n, [['prince', 'guard'], ['baron'], ['priest']], [], 'countess');
    ok(g, 'p0', { card: 'prince', target: 'p0' });
    expect(hand(g, 'p0')).toEqual(['countess']);
    expect(g.removed).toBeNull();
  });

  it('Prince must target yourself when every other player is protected or out', () => {
    const g = rig(n, [['prince', 'guard'], ['baron'], ['priest']], ['king', 'handmaid']);
    for (const id of g.seats.slice(1)) g.players[id].protected = true;
    knockOut(g, 'p2');
    expect(validTargets(g, 'p0', 'prince')).toEqual(['p0']);
    refused(g, () => play(g, 'p0', { card: 'prince', turn: g.turn }), /Choose a player/);
    refused(g, () => play(g, 'p0', { card: 'prince', target: 'p1', turn: g.turn }), /Choose a player/);
    ok(g, 'p0', { card: 'prince', target: 'p0' });
    expect(discards(g, 'p0')).toEqual(['prince', 'guard']);
    expect(hand(g, 'p0')).toEqual(['handmaid']);
  });

  it('King trades hands and both sides get a note', () => {
    const g = rig(n, [['king', 'guard'], ['priest'], ['princess']]);
    ok(g, 'p0', { card: 'king', target: 'p2' });
    expect(hand(g, 'p0')).toEqual(['princess']);
    expect(hand(g, 'p2')).toEqual(['guard']);
    expect(privateView(g, 'p0')!.notes).toMatchObject([{ kind: 'trade', target: 'p2', gave: { card: 'guard' }, got: { card: 'princess' } }]);
    expect(privateView(g, 'p2')!.notes).toMatchObject([{ kind: 'trade', target: 'p0', gave: { card: 'princess' }, got: { card: 'guard' } }]);
    expect(privateView(g, 'p1')!.notes).toEqual([]);
  });

  it('King with every other player protected has no effect', () => {
    const g = rig(n, [['king', 'guard'], ['priest'], ['princess']]);
    for (const id of g.seats.slice(1)) g.players[id].protected = true;
    refused(g, () => play(g, 'p0', { card: 'king', target: 'p1', turn: g.turn }), /no effect/);
    ok(g, 'p0', { card: 'king' });
    expect(hand(g, 'p0')).toEqual(['guard']);
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'nothing' } });
    expect(g.notes).toEqual([]);
  });

  it('Baron and Priest with every other player out or protected have no effect', () => {
    for (const card of ['baron', 'priest'] as const) {
      const g = rig(n, [[card, 'guard'], ['princess'], ['king']]);
      for (const id of g.seats.slice(1)) g.players[id].protected = true;
      ok(g, 'p0', { card });
      expect(g.seats.every((id) => !g.players[id].out)).toBe(true);
      expect(g.notes).toEqual([]);
    }
  });

  it.each(['king', 'prince'] as const)('Countess is forced while holding the %s', (other) => {
    const g = rig(n, [['countess', other], ['guard'], ['priest']]);
    expect(privateView(g, 'p0')!.mustPlayCountess).toBe(true);
    refused(g, () => play(g, 'p0', { card: other, target: 'p1', turn: g.turn }), /Countess must be played/);
    ok(g, 'p0', { card: 'countess' });
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'countess' } });
    expect(hand(g, 'p0')).toEqual([other]);
  });

  it('Countess may be played voluntarily, and need not be', () => {
    const a = rig(n, [['countess', 'guard'], ['baron'], ['priest']]);
    expect(privateView(a, 'p0')!.mustPlayCountess).toBe(false);
    ok(a, 'p0', { card: 'countess' });
    const b = rig(n, [['countess', 'guard'], ['baron'], ['priest']]);
    ok(b, 'p0', { card: 'guard', target: 'p1', guess: 'king' });
  });

  it('playing the Princess knocks you out with your hand face up', () => {
    const g = rig(n, [['princess', 'guard'], ['baron'], ['priest']]);
    ok(g, 'p0', { card: 'princess' });
    expect(g.players.p0.out).toBe(true);
    expect(g.players.p0.hand).toEqual([]);
    expect(discards(g, 'p0')).toEqual(['princess', 'guard']);
    expect(g.current).toBe('p1');
  });

  it('an out player cannot be chosen and is skipped', () => {
    const g = rig(n, [['handmaid', 'guard'], ['baron'], ['priest']]);
    knockOut(g, 'p1');
    expect(validTargets(g, 'p2', 'guard')).not.toContain('p1');
    expect(validTargets(g, 'p2', 'prince')).not.toContain('p1');
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.current).toBe('p2');
  });
});

describe('card values and the Spy', () => {
  it.each([
    ['king', 'chancellor', 'p1'],
    ['chancellor', 'king', 'p0'],
    ['countess', 'princess', 'p0'],
    ['princess', 'countess', 'p1'],
    ['guard', 'spy', 'p1'],
    ['chancellor', 'prince', 'p1'],
  ] as const)('Baron with %s against %s knocks out %s', (mine, theirs, loser) => {
    const g = rig(5, [['baron', mine], [theirs]]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'baron', loser } });
    expect(g.players[loser].out).toBe(true);
  });

  it('Baron: two Chancellors tie', () => {
    const g = rig(5, [['baron', 'chancellor'], ['chancellor']]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'baron', loser: null } });
  });

  it('Baron: King loses to Countess at 3 players', () => {
    const g = rig(3, [['baron', 'king'], ['countess']]);
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(g.players.p0.out).toBe(true);
  });

  it('Spy has no effect when played', () => {
    const g = rig(5, [['spy', 'guard'], ['baron']]);
    ok(g, 'p0', { card: 'spy' });
    expect(lastPlay(g)).toMatchObject({ target: null, outcome: { kind: 'spy' }, out: [] });
    expect(discards(g, 'p0')).toEqual(['spy']);
    expect(g.current).toBe('p1');
  });

  it.each(['spy', 'chancellor'] as const)('Guard may name %s in a 2-player game', (guess) => {
    const g = rig(2, [['guard', 'priest'], [guess]]);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess });
    expect(g.result).toMatchObject({ reason: 'last', winners: ['p0'] });
  });
});

// ---------- 3. Chancellor ----------

/** p0 holds Chancellor and a Guard; the top of the deck is the last listed card. */
function chancellorGame(deck: CardName[] = ['handmaid', 'handmaid', 'handmaid', 'handmaid', 'baron', 'priest']) {
  const g = rig(5, [['chancellor', 'guard'], ['handmaid'], ['handmaid'], ['handmaid'], ['handmaid']], deck);
  return g;
}

describe('Chancellor', () => {
  it('draws two, waits for keep, and keeps the turn number', () => {
    const g = chancellorGame();
    const [top, second] = [g.deck.at(-1)!, g.deck.at(-2)!];
    const turn = g.turn;
    ok(g, 'p0', { card: 'chancellor' });
    expect(g.chancellor).toBe(true);
    expect(g.current).toBe('p0');
    expect(g.turn).toBe(turn);
    expect(g.phase).toBe('turn');
    expect(g.deck).toHaveLength(4);
    expect(g.players.p0.hand.map((c) => c.id)).toEqual([g.players.p0.hand[0].id, top.id, second.id]);
    expect(hand(g, 'p0')).toEqual(['guard', 'priest', 'baron']);
    expect(lastPlay(g)).toMatchObject({ card: { card: 'chancellor' }, target: null, outcome: { kind: 'chancellor', drew: 2 } });
    expect(publicView(g).chancellor).toBe(true);
  });

  it('keep returns two cards under the deck in the given order, bottom[0] at the very bottom', () => {
    const g = chancellorGame();
    const before = g.deck.slice(0, 4);
    ok(g, 'p0', { card: 'chancellor' });
    const [guard, priest, baron] = g.players.p0.hand;
    okKeep(g, 'p0', { keep: baron.id, bottom: [priest.id, guard.id] });
    expect(g.chancellor).toBe(false);
    expect(hand(g, 'p0')).toEqual(['baron']);
    expect(g.current).toBe('p1');
    // p1 drew the old top; the returned cards sit underneath the rest
    expect(g.deck.map((c) => c.id)).toEqual([priest.id, guard.id, ...before.slice(0, 3).map((c) => c.id)]);
  });

  it('the returned cards are drawn last, top card of the pair first', () => {
    const g = chancellorGame();
    ok(g, 'p0', { card: 'chancellor' });
    const [guard, priest, baron] = g.players.p0.hand;
    okKeep(g, 'p0', { keep: baron.id, bottom: [priest.id, guard.id] });
    const draws: number[] = [];
    while (g.phase === 'turn') {
      draws.push(g.players[g.current].hand.at(-1)!.id);
      const me = g.players[g.current];
      const card = me.hand.find((c) => c.card === 'handmaid') ? 'handmaid' : me.hand[me.hand.length - 1].card;
      const t = validTargets(g, g.current, card);
      ok(g, g.current, { card, target: t[0] ?? null, guess: card === 'guard' && t.length ? 'princess' : null });
    }
    expect(draws.slice(-2)).toEqual([guard.id, priest.id]);
  });

  it('with one card in the deck draws it and returns one', () => {
    const g = chancellorGame(['priest']);
    ok(g, 'p0', { card: 'chancellor' });
    expect(g.chancellor).toBe(true);
    expect(g.deck).toHaveLength(0);
    expect(g.phase).toBe('turn'); // an empty deck mid-Chancellor does not end the round
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'chancellor', drew: 1 } });
    const [guard, priest] = g.players.p0.hand;
    refused(g, () => keep(g, 'p0', { keep: guard.id, bottom: [priest.id, guard.id], turn: g.turn }), /Keep one card/);
    refused(g, () => keep(g, 'p0', { keep: guard.id, bottom: [], turn: g.turn }), /Keep one card/);
    okKeep(g, 'p0', { keep: guard.id, bottom: [priest.id] });
    expect(g.current).toBe('p1');
    expect(g.players.p1.hand.at(-1)!.id).toBe(priest.id);
    expect(g.deck).toHaveLength(0);
    expect(g.phase).toBe('turn');
  });

  it('with an empty deck has no effect and the turn ends (here: the round, by deck-out)', () => {
    const g = chancellorGame([]);
    const turn = g.turn;
    ok(g, 'p0', { card: 'chancellor' });
    expect(g.chancellor).toBe(false);
    expect(g.turn).toBe(turn + 1);
    expect(hand(g, 'p0')).toEqual(['guard']);
    expect(lastPlay(g)).toMatchObject({ outcome: { kind: 'chancellor', drew: 0 } });
    expect(g.phase).toBe('roundOver');
    expect(g.result!.reason).toBe('deck');
    refused(g, () => keep(g, 'p0', { keep: g.players.p0.hand[0].id, bottom: [], turn: g.turn }), /nothing to keep/);
  });

  it('a Chancellor that empties the deck does not end the round; the check runs after keep', () => {
    const g = chancellorGame(['baron', 'priest']);
    ok(g, 'p0', { card: 'chancellor' });
    expect(g.deck).toHaveLength(0);
    expect(g.phase).toBe('turn');
    const [guard, priest, baron] = g.players.p0.hand;
    okKeep(g, 'p0', { keep: guard.id, bottom: [baron.id, priest.id] });
    expect(g.phase).toBe('turn');
    expect(g.deck.map((c) => c.id)).toEqual([baron.id]);
    expect(g.players.p1.hand.at(-1)!.id).toBe(priest.id);
    ok(g, 'p1', { card: 'handmaid' });
    ok(g, 'p2', { card: 'handmaid' });
    expect(g.phase).toBe('roundOver');
  });

  describe('keep validation (every refusal leaves the state untouched)', () => {
    const pending = () => {
      const g = chancellorGame();
      ok(g, 'p0', { card: 'chancellor' });
      const [a, b, c] = g.players.p0.hand.map((x) => x.id);
      return { g, a, b, c };
    };

    it('refuses a keep id not in hand', () => {
      const { g, b, c } = pending();
      refused(g, () => keep(g, 'p0', { keep: 99999, bottom: [b, c], turn: g.turn }), /Keep one card/);
    });
    it('refuses a bottom missing a card', () => {
      const { g, a, b } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b], turn: g.turn }), /Keep one card/);
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [], turn: g.turn }), /Keep one card/);
    });
    it('refuses duplicates in bottom', () => {
      const { g, a, b } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, b], turn: g.turn }), /Keep one card/);
    });
    it('refuses a bottom containing the kept card', () => {
      const { g, a, b } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [a, b], turn: g.turn }), /Keep one card/);
    });
    it('refuses too many bottom cards', () => {
      const { g, a, b, c } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, c, a], turn: g.turn }), /Keep one card/);
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, c, 99999], turn: g.turn }), /Keep one card/);
    });
    it('refuses a foreign id in bottom', () => {
      const { g, a, b } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, 99999], turn: g.turn }), /Keep one card/);
    });
    it('refuses string ids', () => {
      const { g, a, b, c } = pending();
      refused(g, () => keep(g, 'p0', { keep: String(a) as unknown as number, bottom: [b, c], turn: g.turn }), /Keep one card/);
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [String(b), String(c)] as unknown as number[], turn: g.turn }), /Keep one card/);
    });
    it('refuses a non-array bottom and missing args without throwing', () => {
      const { g, a, b } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: `${b}` as unknown as number[], turn: g.turn }), /Keep one card/);
      refused(g, () => keep(g, 'p0', undefined as unknown as KeepArgs), /Keep one card/);
      refused(g, () => keep(g, 'p0', {} as KeepArgs), /Keep one card/);
    });
    it('refuses the wrong player', () => {
      const { g, a, b, c } = pending();
      refused(g, () => keep(g, 'p1', { keep: a, bottom: [b, c], turn: g.turn }), /not your turn/);
      refused(g, () => keep(g, '__proto__', { keep: a, bottom: [b, c], turn: g.turn }), /not your turn/);
    });
    it('refuses a stale or future turn', () => {
      const { g, a, b, c } = pending();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, c], turn: g.turn - 1 }), /passed/);
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, c], turn: g.turn + 1 }), /passed/);
    });
    it('refuses a keep when nothing is pending', () => {
      const g = chancellorGame();
      const [a, b] = g.players.p0.hand.map((x) => x.id);
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b], turn: g.turn }), /nothing to keep/);
    });
    it('refuses a second identical keep', () => {
      const { g, a, b, c } = pending();
      const turn = g.turn;
      expect(keep(g, 'p0', { keep: a, bottom: [b, c], turn })).toBeNull();
      refused(g, () => keep(g, 'p0', { keep: a, bottom: [b, c], turn }), /nothing to keep/);
    });
    it('refuses every play while a keep is pending, by anyone', () => {
      const { g } = pending();
      for (const card of ['guard', 'priest', 'baron'] as const)
        refused(g, () => play(g, 'p0', { card, target: 'p1', guess: 'king', turn: g.turn }), /Chancellor keeps first/);
      refused(g, () => play(g, 'p1', { card: 'handmaid', turn: g.turn }), /not your turn/);
    });
  });

  it('the Countess rule does not apply while keeping: you may keep the Prince over the Countess', () => {
    const g = chancellorGame(['handmaid', 'handmaid', 'handmaid', 'handmaid', 'prince', 'countess']);
    ok(g, 'p0', { card: 'chancellor' });
    const [guard, countess, prince] = g.players.p0.hand;
    expect([countess.card, prince.card]).toEqual(['countess', 'prince']);
    okKeep(g, 'p0', { keep: prince.id, bottom: [guard.id, countess.id] });
    expect(hand(g, 'p0')).toEqual(['prince']);
  });

  it('privateView does not flag the Countess as forced while a keep is pending', () => {
    const g = chancellorGame(['handmaid', 'handmaid', 'handmaid', 'handmaid', 'prince', 'countess']);
    ok(g, 'p0', { card: 'chancellor' });
    expect(privateView(g, 'p0')!.mustPlayCountess).toBe(false);
  });

  it('keeping the Countess and then drawing the King forces the Countess next turn', () => {
    // bottom -> top: king, 4 handmaids for p1..p4, then prince and countess for the Chancellor
    const g = chancellorGame(['king', 'handmaid', 'handmaid', 'handmaid', 'handmaid', 'prince', 'countess']);
    ok(g, 'p0', { card: 'chancellor' });
    const [guard, countess, prince] = g.players.p0.hand;
    okKeep(g, 'p0', { keep: countess.id, bottom: [guard.id, prince.id] });
    for (const id of ['p1', 'p2', 'p3', 'p4']) ok(g, id, { card: 'handmaid' });
    expect(g.current).toBe('p0');
    expect(hand(g, 'p0')).toEqual(['countess', 'king']);
    expect(privateView(g, 'p0')!.mustPlayCountess).toBe(true);
    refused(g, () => play(g, 'p0', { card: 'king', turn: g.turn }), /Countess must be played/);
    ok(g, 'p0', { card: 'countess' });
  });

  it('hides the drawn cards from everyone else and exposes only ids and deckCount', () => {
    const g = chancellorGame();
    ok(g, 'p0', { card: 'chancellor' });
    const drawn = g.players.p0.hand.slice(1);
    const pub = publicView(g);
    expect(pub).not.toHaveProperty('deck');
    expect(pub.deckCount).toBe(4);
    expect(pub.players.p0.hand).toEqual(g.players.p0.hand.map((c) => c.id));
    const leaks = [JSON.stringify(pub), ...g.seats.slice(1).map((id) => JSON.stringify(privateView(g, id)))];
    for (const text of leaks) for (const c of [g.players.p0.hand[0], ...drawn]) expect(text).not.toContain(faceOf(c));
    expect(privateView(g, 'p0')!.hand).toEqual(g.players.p0.hand);

    const [a, b, c] = g.players.p0.hand;
    okKeep(g, 'p0', { keep: a.id, bottom: [b.id, c.id] });
    const after = JSON.stringify(publicView(g));
    for (const x of [a, b, c]) expect(after).not.toContain(faceOf(x));
  });

});

// ---------- 4. Spy ----------

/** 5 players; p0 plays a Handmaid into an empty deck, so the round ends at a showdown. */
function spyShowdown(held: CardName[], setup: (g: Game) => void = () => {}) {
  const g = rig(5, [['handmaid', held[0]], [held[1]], [held[2]], [held[3]], [held[4]]], []);
  setup(g);
  ok(g, 'p0', { card: 'handmaid' });
  expect(g.result!.reason).toBe('deck');
  return g;
}
const SHOW: CardName[] = ['guard', 'princess', 'priest', 'baron', 'guard']; // p1 wins

describe('Spy', () => {
  it('a lone Spy still in gains a token on top of the winner', () => {
    const g = spyShowdown(SHOW, (g) => (g.players.p2.discards = [inst('spy')]));
    expect(g.result).toMatchObject({ winners: ['p1'], spy: 'p2' });
    expect(tokens(g)).toEqual([0, 1, 1, 0, 0]);
    expect(g.log.at(-1)).toMatchObject({ kind: 'end', spy: 'p2' });
  });

  it('the round winner with the lone Spy gains two', () => {
    const g = spyShowdown(SHOW, (g) => (g.players.p1.discards = [inst('spy')]));
    expect(g.result).toMatchObject({ winners: ['p1'], spy: 'p1' });
    expect(tokens(g)).toEqual([0, 2, 0, 0, 0]);
  });

  it('a Spy played by the current player counts', () => {
    const g = rig(5, [['spy', 'guard'], ['princess'], ['priest'], ['baron'], ['guard']], []);
    ok(g, 'p0', { card: 'spy' });
    expect(g.result).toMatchObject({ reason: 'deck', winners: ['p1'], spy: 'p0' });
    expect(tokens(g)).toEqual([1, 1, 0, 0, 0]);
  });

  it('two players with Spies: nobody gains the Spy token', () => {
    const g = spyShowdown(SHOW, (g) => { g.players.p2.discards = [inst('spy')]; g.players.p3.discards = [inst('spy')]; });
    expect(g.result!.spy).toBeNull();
    expect(tokens(g)).toEqual([0, 1, 0, 0, 0]);
  });

  it('two Spies from one player earn one token', () => {
    const g = spyShowdown(SHOW, (g) => (g.players.p2.discards = [inst('spy'), inst('spy')]));
    expect(g.result!.spy).toBe('p2');
    expect(g.players.p2.tokens).toBe(1);
  });

  it('a knocked-out player\'s Spy does not count and does not block the other', () => {
    const g = spyShowdown(SHOW, (g) => { g.players.p2.discards = [inst('spy')]; knockOut(g, 'p3', ['spy', 'baron']); });
    expect(g.result!.spy).toBe('p2');
    expect(tokens(g)).toEqual([0, 1, 1, 0, 0]);
  });

  it('only a knocked-out Spy: nobody gains it', () => {
    const g = spyShowdown(SHOW, (g) => knockOut(g, 'p3', ['spy']));
    expect(g.result!.spy).toBeNull();
    expect(tokens(g)).toEqual([0, 1, 0, 0, 0]);
  });

  it('a Spy knocked out by a Guard this turn does not count', () => {
    const g = rig(5, [['guard', 'priest'], ['princess'], ['spy'], ['baron'], ['guard']], []);
    g.players.p2.discards = [inst('spy')];
    ok(g, 'p0', { card: 'guard', target: 'p2', guess: 'spy' });
    expect(g.players.p2.out).toBe(true);
    expect(g.result!.spy).toBeNull();
  });

  it('a Spy discarded by a Prince counts', () => {
    const g = rig(5, [['prince', 'guard'], ['spy'], ['priest'], ['baron'], ['guard']], [], 'princess');
    ok(g, 'p0', { card: 'prince', target: 'p1' });
    expect(discards(g, 'p1')).toEqual(['spy']);
    expect(g.result).toMatchObject({ winners: ['p1'], spy: 'p1' });
    expect(g.players.p1.tokens).toBe(2);
  });

  it('counts at a last-player-standing end too', () => {
    const g = rig(5, [['guard', 'priest'], ['baron']]);
    g.players.p0.discards = [inst('spy')];
    for (const id of ['p2', 'p3', 'p4']) knockOut(g, id);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.result).toMatchObject({ reason: 'last', winners: ['p0'], spy: 'p0', hands: null });
    expect(g.players.p0.tokens).toBe(2);
  });

  it('the Spy token alone can win the match', () => {
    const g = spyShowdown(SHOW, (g) => { g.players.p2.discards = [inst('spy')]; g.players.p2.tokens = 2; });
    expect(g.phase).toBe('matchOver');
    expect(g.matchWinners).toEqual(['p2']);
  });

  it('Spy and round win reaching the target together give two match winners', () => {
    const g = spyShowdown(SHOW, (g) => { g.players.p2.discards = [inst('spy')]; g.players.p1.tokens = 2; g.players.p2.tokens = 2; });
    expect(g.phase).toBe('matchOver');
    expect(g.matchWinners).toEqual(['p1', 'p2']);
  });

});

// ---------- 5. end of round and scoring ----------

describe('end of round and match', () => {
  it('last player standing takes a token and no hands are shown', () => {
    const g = rig(3, [['guard', 'priest'], ['baron']]);
    knockOut(g, 'p2');
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.phase).toBe('roundOver');
    expect(g.result).toMatchObject({ reason: 'last', winners: ['p0'], hands: null });
    expect(tokens(g)).toEqual([1, 0, 0]);
  });

  it('the Princess played by the second-last player ends the round for the other', () => {
    const g = rig(2, [['princess', 'guard'], ['baron']]);
    ok(g, 'p0', { card: 'princess' });
    expect(g.result).toMatchObject({ reason: 'last', winners: ['p1'] });
  });

  it('deck-out shows only the hands still in, and reports the set-aside card', () => {
    const g = rig(3, [['handmaid', 'guard'], ['king'], ['priest']], [], 'baron');
    knockOut(g, 'p2', ['priest']);
    ok(g, 'p0', { card: 'handmaid' });
    expect(Object.keys(g.result!.hands!)).toEqual(['p0', 'p1']);
    expect(g.result!.removed).toMatchObject({ card: 'baron' });
    expect(publicView(g).removedHidden).toBe(false);
  });

  it('deck-out tie: all tied players win, whatever their discards (no tie-break)', () => {
    const g = rig(5, [['handmaid', 'king'], ['king'], ['guard'], ['priest'], ['baron']], []);
    g.players.p1.discards = [inst('prince'), inst('prince')];
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.result!.winners).toEqual(['p0', 'p1']);
    expect(tokens(g)).toEqual([1, 1, 0, 0, 0]);
  });

  it.each([
    ['king', 'chancellor', 'p0'],
    ['countess', 'princess', 'p1'],
    ['spy', 'guard', 'p1'],
  ] as const)('showdown: %s against %s goes to %s', (a, b, w) => {
    const g = rig(5, [['handmaid', a], [b], ['spy'], ['spy'], ['spy']], []);
    for (const id of ['p2', 'p3', 'p4']) knockOut(g, id);
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.result!.winners).toEqual([w]);
  });

  it('the round winner starts the next round, with a fresh deal and tokens kept', () => {
    const g = rig(4, [['baron', 'guard'], ['king'], ['priest'], ['handmaid']]);
    knockOut(g, 'p2');
    knockOut(g, 'p3');
    ok(g, 'p0', { card: 'baron', target: 'p1' });
    expect(g.result!.winners).toEqual(['p1']);
    expect(nextRound(g, mulberry32(3))).toBeNull();
    expect(g.round).toBe(2);
    expect(g.current).toBe('p1');
    expect(tokens(g)).toEqual([0, 1, 0, 0]);
    for (const id of g.seats) {
      const p = g.players[id];
      expect([p.out, p.protected, p.discards.length, p.hand.length]).toEqual([false, false, 0, id === 'p1' ? 2 : 1]);
    }
    expect([g.result, g.notes, g.chancellor, g.phase]).toEqual([null, [], false, 'turn']);
    expect(g.removed).not.toBeNull();
    expect(allCards(g)).toHaveLength(21);
    expect(new Set(allCards(g).map((c) => c.id)).size).toBe(21);
  });

  it('a 2-player next round sets three cards face up again', () => {
    const g = rig(2, [['guard', 'priest'], ['baron']]);
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    nextRound(g, mulberry32(1));
    expect(g.faceUp).toHaveLength(3);
    expect(g.deck).toHaveLength(14);
  });

  it('a shared win starts with one of the tied winners, chosen by lot', () => {
    const starters = new Set<string>();
    for (let s = 1; s <= 40; s++) {
      const g = rig(3, [['handmaid', 'king'], ['king'], ['guard']], []);
      g.players.p1.discards = [inst('handmaid')];
      ok(g, 'p0', { card: 'handmaid' });
      expect(nextRound(g, mulberry32(s))).toBeNull();
      expect(['p0', 'p1']).toContain(g.current);
      starters.add(g.current);
    }
    expect(starters).toEqual(new Set(['p0', 'p1']));
  });

  it.each([2, 3, 4, 5, 6])('the match ends at the token target for %i players', (n) => {
    const g = rig(n, [['guard', 'priest'], ['baron']]);
    for (const id of g.seats.slice(2)) knockOut(g, id);
    g.players.p0.tokens = TOKENS_TO_WIN[n] - 1;
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.phase).toBe('matchOver');
    expect(g.matchWinners).toEqual(['p0']);
  });

  it('one token short of the target only ends the round', () => {
    const g = rig(3, [['guard', 'priest'], ['baron']]);
    knockOut(g, 'p2');
    g.players.p0.tokens = 3;
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.phase).toBe('roundOver');
    expect(g.matchWinners).toEqual([]);
  });

  it('a shared deck-out win can give simultaneous match winners', () => {
    const g = rig(3, [['handmaid', 'king'], ['king'], ['guard']], []);
    g.players.p1.discards = [inst('handmaid')];
    g.players.p0.tokens = g.players.p1.tokens = 4;
    ok(g, 'p0', { card: 'handmaid' });
    expect(g.phase).toBe('matchOver');
    expect(g.matchWinners).toEqual(['p0', 'p1']);
  });

  it('nextRound is refused during a turn and after the match', () => {
    const g = rig(3, [['guard', 'priest'], ['baron']]);
    refused(g, () => nextRound(g, mulberry32(1)), /still being played/);
    knockOut(g, 'p2');
    g.players.p0.tokens = 4;
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    expect(g.phase).toBe('matchOver');
    refused(g, () => nextRound(g, mulberry32(1)), /still being played/);
  });

  it('play and keep are refused once the round is over', () => {
    const g = rig(3, [['guard', 'priest'], ['baron']]);
    knockOut(g, 'p2');
    ok(g, 'p0', { card: 'guard', target: 'p1', guess: 'baron' });
    refused(g, () => play(g, 'p0', { card: 'priest', target: 'p1', turn: g.turn }), /round is over/);
    refused(g, () => play(g, 'p0', { card: 'priest', target: 'p1' }), /round is over/);
    refused(g, () => keep(g, 'p0', { keep: g.players.p0.hand[0].id, bottom: [], turn: g.turn }), /nothing to keep/);
  });
});

// ---------- 6. invalid, duplicate and stale actions ----------

describe('invalid actions never change the state', () => {
  const fresh = () => rig(3, [['guard', 'priest'], ['baron'], ['king']]);

  it('not your turn', () => {
    const g = fresh();
    refused(g, () => play(g, 'p1', { card: 'baron', target: 'p0', turn: g.turn }), /not your turn/);
  });

  it('an out player acting', () => {
    const g = fresh();
    knockOut(g, 'p1', ['baron']);
    refused(g, () => play(g, 'p1', { card: 'baron', target: 'p0', turn: g.turn }), /not your turn/);
    g.current = 'p1'; // defensive: even if it were somehow their turn
    refused(g, () => play(g, 'p1', { card: 'baron', target: 'p0', turn: g.turn }), /out of this round/);
  });

  it('an unknown player', () => {
    const g = fresh();
    for (const by of ['p9', '__proto__', 'constructor', ''])
      refused(g, () => play(g, by, { card: 'guard', target: 'p1', guess: 'baron', turn: g.turn }), /not your turn/);
  });

  it.each(['joker', '__proto__', 'toString', 'constructor', 'valueOf', '', 42, null, undefined])('the unknown card %j', (card) => {
    const g = fresh();
    refused(g, () => play(g, 'p0', { card: card as CardName, target: 'p1', turn: g.turn }), /Unknown card/);
  });

  it('a card not held', () => {
    const g = fresh();
    for (const card of ['king', 'princess', 'countess', 'spy', 'chancellor'] as const)
      refused(g, () => play(g, 'p0', { card, target: 'p1', turn: g.turn }), /do not hold/);
  });

  it('a stale or future turn', () => {
    const g = fresh();
    refused(g, () => play(g, 'p0', { card: 'priest', target: 'p1', turn: g.turn - 1 }), /passed/);
    refused(g, () => play(g, 'p0', { card: 'priest', target: 'p1', turn: g.turn + 1 }), /passed/);
  });

  it('missing args', () => {
    const g = fresh();
    refused(g, () => play(g, 'p0', undefined as unknown as PlayArgs), /Unknown card/);
    refused(g, () => play(g, 'p0', {} as PlayArgs), /Unknown card/);
  });

  it('a targeted card naming a target for a no-target card is ignored, not applied', () => {
    const g = rig(3, [['handmaid', 'guard'], ['baron'], ['king']]);
    ok(g, 'p0', { card: 'handmaid', target: 'p1' });
    expect(lastPlay(g)).toMatchObject({ target: null, outcome: { kind: 'handmaid' } });
  });

  it('the same play applied twice: the second is refused', () => {
    const g = fresh();
    const args = { card: 'priest' as const, target: 'p1', turn: g.turn };
    expect(play(g, 'p0', args)).toBeNull();
    refused(g, () => play(g, 'p0', args), /passed/);
    refused(g, () => play(g, 'p0', { ...args, turn: g.turn }), /not your turn/);
  });
});
