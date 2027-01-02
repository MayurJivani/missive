import { describe, it, expect } from 'vitest';
import { partyResults } from '../src/party.ts';
import type { StateMsg } from '../shared/protocol.ts';

describe('futile party results', () => {
  it('ranks every seat by tokens under its display name', () => {
    const player = (id: string, tokens: number) => ({ id, tokens });
    const state = {
      me: 'a',
      room: {
        code: 'ABCDE', hostId: 'a',
        members: [{ id: 'a', name: 'Iris' }, { id: 'b', name: 'Tom' }],
        game: { seats: ['a', 'b'], players: { a: player('a', 4), b: player('b', 2) }, round: 6, target: 4, matchWinners: ['a'] },
      },
    } as unknown as StateMsg;
    expect(partyResults(state)).toEqual({
      rows: [{ name: 'Iris', score: 4 }, { name: 'Tom', score: 2 }],
      rounds: 6,
      highlights: ['Iris reached 4 tokens in 6 rounds'],
    });
  });
});
