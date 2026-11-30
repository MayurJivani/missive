// Love Letter (Z-Man 2019 rulebook): 21 cards valued 0 to 9, for 2 to 6 players.
export type CardName = 'spy' | 'guard' | 'priest' | 'baron' | 'handmaid' | 'prince' | 'chancellor' | 'king' | 'countess' | 'princess';

export interface CardDef {
  name: CardName;
  title: string;
  value: number;
  /** Copies in the 21-card deck. */
  count: number;
  /** The rule as printed on the card. */
  text: string;
  /** A line of flavour for the collection view. */
  lore: string;
  targets: 'other' | 'any' | 'none';
}

export const CARDS: Record<CardName, CardDef> = {
  spy: {
    name: 'spy', title: 'Spy', value: 0, count: 2, targets: 'none',
    text: 'No effect when played. At the end of the round, if you are the only player still in it who played or discarded a Spy, gain a token.',
    lore: 'Nobody remembers inviting the gentleman in the grey cloak, yet he is at every ball.',
  },
  guard: {
    name: 'guard', title: 'Guard', value: 1, count: 6, targets: 'other',
    text: 'Choose another player and name a card other than Guard. If they hold that card, they are out of the round.',
    lore: 'The palace guard knows every face at the rose gate, and asks every one of them the same question.',
  },
  priest: {
    name: 'priest', title: 'Priest', value: 2, count: 2, targets: 'other',
    text: 'Choose another player and secretly look at their hand.',
    lore: 'Brother Tomas hears every confession in the palace, and forgets none of them.',
  },
  baron: {
    name: 'baron', title: 'Baron', value: 3, count: 2, targets: 'other',
    text: 'You and another player secretly compare hands. The lower value is out of the round.',
    lore: 'Baron Talus collects rivals the way other men collect snuff boxes.',
  },
  handmaid: {
    name: 'handmaid', title: 'Handmaid', value: 4, count: 2, targets: 'none',
    text: 'Until the start of your next turn, other players cannot choose you for their card effects.',
    lore: 'Susannah carries the Princess\'s letters in her apron and her secrets in her silence.',
  },
  prince: {
    name: 'prince', title: 'Prince', value: 5, count: 2, targets: 'any',
    text: 'Choose any player, including yourself. They discard their hand and draw a new one.',
    lore: 'Prince Arnaud is charming, careless, and forever rearranging other people\'s plans.',
  },
  chancellor: {
    name: 'chancellor', title: 'Chancellor', value: 6, count: 2, targets: 'none',
    text: 'Draw two cards. Keep one of the three in your hand and put the other two at the bottom of the deck.',
    lore: 'The Chancellor reads every letter twice before it is filed, and files most of them at the bottom.',
  },
  king: {
    name: 'king', title: 'King', value: 7, count: 1, targets: 'other',
    text: 'Choose another player and trade hands with them.',
    lore: 'King Arnaud IV rules by whim, and his whims change hands as easily as his rings.',
  },
  countess: {
    name: 'countess', title: 'Countess', value: 8, count: 1, targets: 'none',
    text: 'If the King or a Prince is the other card in your hand, you must play the Countess.',
    lore: 'The Countess Wilhelmina knows which doors to open and which to keep politely closed.',
  },
  princess: {
    name: 'princess', title: 'Princess', value: 9, count: 1, targets: 'none',
    text: 'If you play or discard this card, you are out of the round.',
    lore: 'Princess Annette has locked herself in the tower until someone writes her a letter worth reading.',
  },
};

export const ORDER: CardName[] = ['spy', 'guard', 'priest', 'baron', 'handmaid', 'prince', 'chancellor', 'king', 'countess', 'princess'];
export const isCardName = (x: unknown): x is CardName => typeof x === 'string' && Object.hasOwn(CARDS, x);

/** Favor tokens needed to win, by number of players. */
export const TOKENS_TO_WIN: Record<number, number> = { 2: 6, 3: 5, 4: 4, 5: 3, 6: 3 };
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
