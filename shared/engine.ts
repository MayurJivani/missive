// Love Letter rules (Z-Man 2019 rulebook) as pure functions over plain JSON state. No I/O, no clock;
// randomness comes in as an argument so tests can replay any deal.
import { CARDS, ORDER, TOKENS_TO_WIN, MIN_PLAYERS, MAX_PLAYERS, isCardName, type CardName } from './cards.ts';

export type Rng = () => number;
export interface CardInst { id: number; card: CardName }

export interface PlayerState {
  id: string;
  hand: CardInst[];
  discards: CardInst[];
  out: boolean;
  protected: boolean;
  tokens: number;
}

export type Outcome =
  | { kind: 'guard'; guess: CardName; hit: boolean }
  | { kind: 'priest' }
  | { kind: 'baron'; loser: string | null }
  | { kind: 'handmaid' }
  | { kind: 'prince'; discarded: CardInst; drewRemoved: boolean }
  | { kind: 'king' }
  | { kind: 'countess' }
  | { kind: 'princess' }
  | { kind: 'spy' }
  /** How many cards the Chancellor drew; 0 when the deck was empty. */
  | { kind: 'chancellor'; drew: number }
  /** A targeted card played when every other player was protected or out. */
  | { kind: 'nothing' };

export type LogEvent =
  | { seq: number; kind: 'round'; round: number; starter: string }
  | { seq: number; kind: 'draw'; player: string; cardId: number }
  | { seq: number; kind: 'play'; player: string; card: CardInst; target: string | null; outcome: Outcome; out: string[] }
  | { seq: number; kind: 'end'; reason: 'last' | 'deck'; winners: string[]; spy: string | null };

/** Secret knowledge one or two players gained during the round. */
export type Note =
  | { seq: number; kind: 'peek'; for: string; target: string; card: CardInst }
  | { seq: number; kind: 'compare'; for: string; target: string; mine: CardInst; theirs: CardInst }
  | { seq: number; kind: 'trade'; for: string; target: string; gave: CardInst; got: CardInst };

export interface RoundResult {
  reason: 'last' | 'deck';
  winners: string[];
  /** Hands still held at a deck-out showdown. Absent when one player was left standing. */
  hands: Record<string, CardInst> | null;
  removed: CardInst | null;
  /** The one player still in who played a Spy, who gains a token on top of the winners'. */
  spy: string | null;
}

export interface Game {
  seats: string[];
  players: Record<string, PlayerState>;
  deck: CardInst[];
  removed: CardInst | null;
  faceUp: CardInst[];
  round: number;
  /** Increments on every play; actions carry it so a stale or doubled click is refused. */
  turn: number;
  current: string;
  phase: 'turn' | 'roundOver' | 'matchOver';
  target: number;
  log: LogEvent[];
  notes: Note[];
  result: RoundResult | null;
  matchWinners: string[];
  seq: number;
  /** Set while the current player, having played the Chancellor, chooses which card to keep. */
  chancellor: boolean;
}

export interface PlayArgs { card: CardName; target?: string | null; guess?: CardName | null; turn?: number }
/** The Chancellor's second step: the card id to keep; `bottom` lists the rest, the first going to the very bottom. */
export interface KeepArgs { keep: number; bottom: number[]; turn?: number }

export function buildDeck(): CardName[] {
  return ORDER.flatMap((c) => Array<CardName>(CARDS[c].count).fill(c));
}

export function shuffle<T>(xs: T[], rng: Rng): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const log = (g: Game, e: Record<string, unknown>) => g.log.push({ seq: ++g.seq, ...e } as LogEvent);
const value = (c: CardInst) => CARDS[c.card].value;
const active = (g: Game) => g.seats.filter((id) => !g.players[id].out);

export function createGame(seats: string[], rng: Rng): Game {
  if (seats.length < MIN_PLAYERS || seats.length > MAX_PLAYERS) throw new Error(`Love Letter is for ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`);
  const g: Game = {
    chancellor: false,
    seats: seats.slice(),
    players: Object.fromEntries(seats.map((id) => [id, { id, hand: [], discards: [], out: false, protected: false, tokens: 0 }])),
    deck: [], removed: null, faceUp: [], round: 0, turn: 0, current: seats[0], phase: 'turn',
    target: TOKENS_TO_WIN[seats.length], log: [], notes: [], result: null, matchWinners: [], seq: 0,
  };
  startRound(g, seats[Math.floor(rng() * seats.length)], rng);
  return g;
}

/** Shuffle, set aside, deal one each, and let the starter draw. */
export function startRound(g: Game, starter: string, rng: Rng) {
  // Card ids are reshuffled every round, so an id seen on a hidden card says nothing about its face.
  const names = buildDeck();
  const ids = shuffle([...names.keys()].map((k) => g.round * 100 + 100 + k), rng);
  const deck = shuffle(names, rng).map((card, i) => ({ id: ids[i], card }));
  g.round++;
  g.removed = deck.pop()!;
  g.faceUp = g.seats.length === 2 ? [deck.pop()!, deck.pop()!, deck.pop()!] : [];
  for (const id of g.seats) Object.assign(g.players[id], { hand: [], discards: [], out: false, protected: false });
  g.log = [];
  g.notes = [];
  g.result = null;
  g.phase = 'turn';
  g.chancellor = false;
  log(g, { kind: 'round', round: g.round, starter });
  // deal starting with the starter, clockwise
  const from = g.seats.indexOf(starter);
  for (let k = 0; k < g.seats.length; k++) g.players[g.seats[(from + k) % g.seats.length]].hand.push(deck.pop()!);
  g.deck = deck;
  beginTurn(g, starter);
}

function beginTurn(g: Game, id: string) {
  g.current = id;
  const p = g.players[id];
  p.protected = false; // Handmaid lasts until your own next turn
  const c = g.deck.pop()!;
  p.hand.push(c);
  log(g, { kind: 'draw', player: id, cardId: c.id });
}

/** Everyone a targeted card may legally name right now. */
export function validTargets(g: Game, by: string, card: CardName): string[] {
  const t = CARDS[card].targets;
  if (t === 'none') return [];
  const others = g.seats.filter((id) => id !== by && !g.players[id].out && !g.players[id].protected);
  return t === 'any' ? [...others, by] : others;
}

export function mustPlayCountess(hand: CardInst[]) {
  const names = hand.map((c) => c.card);
  return names.includes('countess') && (names.includes('king') || names.includes('prince'));
}

/** Knock a player out: their hand goes face up onto their discards. */
function eliminate(g: Game, id: string) {
  const p = g.players[id];
  p.out = true;
  p.protected = false;
  p.discards.push(...p.hand);
  p.hand = [];
}

/** Returns an error message, or null when the play happened. */
export function play(g: Game, by: string, args: PlayArgs): string | null {
  if (g.phase !== 'turn') return 'The round is over.';
  if (args?.turn !== undefined && args.turn !== g.turn) return 'That moment has passed.';
  if (g.current !== by) return 'It is not your turn.';
  const me = g.players[by];
  if (!me || me.out) return 'You are out of this round.';
  if (g.chancellor) return 'Choose which card the Chancellor keeps first.';
  if (!isCardName(args?.card)) return 'Unknown card.';
  const idx = me.hand.findIndex((c) => c.card === args.card);
  if (idx < 0) return 'You do not hold that card.';
  if (args.card !== 'countess' && (args.card === 'king' || args.card === 'prince') && mustPlayCountess(me.hand))
    return 'The Countess must be played while you hold the King or Prince.';

  const legal = validTargets(g, by, args.card);
  const def = CARDS[args.card];
  let target: string | null = null;
  if (def.targets !== 'none') {
    if (legal.length) {
      if (typeof args.target !== 'string' || !legal.includes(args.target)) return 'Choose a player who can be targeted.';
      target = args.target;
    } else if (args.target != null) return 'Every other player is protected; this card has no effect.';
  }
  let guess: CardName | null = null;
  if (args.card === 'guard' && target) {
    if (!isCardName(args.guess) || args.guess === 'guard') return 'Name a card other than Guard.';
    guess = args.guess;
  }

  const [card] = me.hand.splice(idx, 1);
  me.discards.push(card);
  const out: string[] = [];
  let outcome: Outcome = { kind: 'nothing' };
  const seq = g.seq + 1; // the play's own log seq, shared by its notes

  if (args.card === 'princess') {
    eliminate(g, by);
    out.push(by);
    outcome = { kind: 'princess' };
  } else if (args.card === 'handmaid') {
    me.protected = true;
    outcome = { kind: 'handmaid' };
  } else if (args.card === 'countess') {
    outcome = { kind: 'countess' };
  } else if (args.card === 'spy') {
    outcome = { kind: 'spy' };
  } else if (args.card === 'chancellor') {
    // draw up to two; the turn waits for keep() unless the deck was already empty
    const drew = Math.min(2, g.deck.length);
    for (let k = 0; k < drew; k++) me.hand.push(g.deck.pop()!);
    log(g, { kind: 'play', player: by, card, target: null, outcome: { kind: 'chancellor', drew }, out });
    if (drew) { g.chancellor = true; return null; }
    g.turn++;
    advance(g);
    return null;
  } else if (target) {
    const them = g.players[target];
    switch (args.card) {
      case 'guard': {
        const hit = them.hand[0].card === guess;
        if (hit) { eliminate(g, target); out.push(target); }
        outcome = { kind: 'guard', guess: guess!, hit };
        break;
      }
      case 'priest':
        g.notes.push({ seq, kind: 'peek', for: by, target, card: them.hand[0] });
        outcome = { kind: 'priest' };
        break;
      case 'baron': {
        const [a, b] = [me.hand[0], them.hand[0]];
        g.notes.push({ seq, kind: 'compare', for: by, target, mine: a, theirs: b });
        g.notes.push({ seq, kind: 'compare', for: target, target: by, mine: b, theirs: a });
        const loser = value(a) === value(b) ? null : value(a) < value(b) ? by : target;
        if (loser) { eliminate(g, loser); out.push(loser); }
        outcome = { kind: 'baron', loser };
        break;
      }
      case 'prince': {
        const discarded = them.hand.pop()!;
        them.discards.push(discarded);
        let drewRemoved = false;
        if (discarded.card === 'princess') {
          eliminate(g, target);
          out.push(target);
        } else if (g.deck.length) {
          them.hand.push(g.deck.pop()!);
        } else {
          // deck is empty: the card set aside at the start is drawn instead
          them.hand.push(g.removed!);
          g.removed = null;
          drewRemoved = true;
        }
        outcome = { kind: 'prince', discarded, drewRemoved };
        break;
      }
      case 'king': {
        const [a, b] = [me.hand[0], them.hand[0]];
        me.hand = [b];
        them.hand = [a];
        g.notes.push({ seq, kind: 'trade', for: by, target, gave: a, got: b });
        g.notes.push({ seq, kind: 'trade', for: target, target: by, gave: b, got: a });
        outcome = { kind: 'king' };
        break;
      }
    }
  }
  log(g, { kind: 'play', player: by, card, target, outcome, out });
  g.turn++;
  advance(g);
  return null;
}

/** The Chancellor's second step: keep one card, the rest go face down under the deck in the chosen order. */
export function keep(g: Game, by: string, args: KeepArgs): string | null {
  if (g.phase !== 'turn' || !g.chancellor) return 'There is nothing to keep right now.';
  if (args?.turn !== undefined && args.turn !== g.turn) return 'That moment has passed.';
  if (g.current !== by) return 'It is not your turn.';
  const me = g.players[by];
  const ids = me.hand.map((c) => c.id);
  const bottom = Array.isArray(args?.bottom) ? args.bottom : [];
  const rest = ids.filter((id) => id !== args?.keep);
  if (rest.length !== ids.length - 1 || bottom.length !== rest.length || !rest.every((id) => bottom.includes(id)))
    return 'Keep one card and return the others.';
  const byId = new Map(me.hand.map((c) => [c.id, c]));
  me.hand = [byId.get(args.keep)!];
  g.deck.unshift(...bottom.map((id) => byId.get(id)!)); // deck draws from the end, so index 0 is the bottom
  g.chancellor = false;
  g.turn++;
  advance(g);
  return null;
}

function advance(g: Game) {
  const left = active(g);
  if (left.length <= 1) return endRound(g, 'last', left);
  if (!g.deck.length) return endRound(g, 'deck', showdown(g, left));
  const i = g.seats.indexOf(g.current);
  for (let k = 1; k <= g.seats.length; k++) {
    const next = g.seats[(i + k) % g.seats.length];
    if (!g.players[next].out) return beginTurn(g, next);
  }
}

/** Highest card wins; on a tie every tied player wins the round. */
export function showdown(g: Game, left: string[]): string[] {
  const best = Math.max(...left.map((id) => value(g.players[id].hand[0])));
  return left.filter((id) => value(g.players[id].hand[0]) === best);
}

function endRound(g: Game, reason: 'last' | 'deck', winners: string[]) {
  for (const id of winners) g.players[id].tokens++;
  // only players still in the round count; two Spies from one player still earn one token
  const spies = active(g).filter((id) => g.players[id].discards.some((c) => c.card === 'spy'));
  const spy = spies.length === 1 ? spies[0] : null;
  if (spy) g.players[spy].tokens++;
  g.result = {
    reason,
    winners,
    hands: reason === 'deck' ? Object.fromEntries(active(g).map((id) => [id, g.players[id].hand[0]])) : null,
    removed: g.removed,
    spy,
  };
  log(g, { kind: 'end', reason, winners, spy });
  g.matchWinners = g.seats.filter((id) => g.players[id].tokens >= g.target);
  g.phase = g.matchWinners.length ? 'matchOver' : 'roundOver';
}

/** The winner of the last round goes first; shared wins are settled by lot. */
export function nextRound(g: Game, rng: Rng): string | null {
  if (g.phase !== 'roundOver') return 'The round is still being played.';
  const w = g.result!.winners;
  startRound(g, w[Math.floor(rng() * w.length)], rng);
  return null;
}

// ---------- views: what each client is allowed to know ----------

export interface PublicPlayer {
  id: string;
  out: boolean;
  protected: boolean;
  tokens: number;
  discards: CardInst[];
  /** Ids only: the faces of held cards are never public. */
  hand: number[];
}

export interface PublicGame {
  /** The current player is choosing which card the Chancellor keeps. */
  chancellor: boolean;
  seats: string[];
  players: Record<string, PublicPlayer>;
  deckCount: number;
  faceUp: CardInst[];
  removedHidden: boolean;
  round: number;
  turn: number;
  current: string;
  phase: Game['phase'];
  target: number;
  log: LogEvent[];
  result: RoundResult | null;
  matchWinners: string[];
}

export interface PrivateView {
  hand: CardInst[];
  notes: Note[];
  mustPlayCountess: boolean;
}

export function publicView(g: Game): PublicGame {
  return {
    chancellor: g.chancellor,
    seats: g.seats,
    players: Object.fromEntries(g.seats.map((id) => {
      const p = g.players[id];
      return [id, { id, out: p.out, protected: p.protected, tokens: p.tokens, discards: p.discards, hand: p.hand.map((c) => c.id) }];
    })),
    deckCount: g.deck.length,
    faceUp: g.faceUp,
    removedHidden: !g.result && !!g.removed,
    round: g.round,
    turn: g.turn,
    current: g.current,
    phase: g.phase,
    target: g.target,
    log: g.log,
    result: g.result,
    matchWinners: g.matchWinners,
  };
}

export function privateView(g: Game, id: string): PrivateView | null {
  const p = g.players[id];
  if (!p) return null;
  return { hand: p.hand, notes: g.notes.filter((n) => n.for === id), mustPlayCountess: !(g.chancellor && g.current === id) && mustPlayCountess(p.hand) };
}
