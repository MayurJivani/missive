import { describe, it, expect } from 'vitest';
import { parseRoomCode, CODE } from '../src/knock.ts';

const origin = 'https://missive.futile.studio';

describe('room code from QR or sound', () => {
  it('accepts bare codes and this site\'s join links', () => {
    expect(parseRoomCode(' abcde ', origin)).toBe('ABCDE');
    expect(parseRoomCode(`${origin}/r/qwert`, origin)).toBe('QWERT');
    expect(parseRoomCode(`${origin}/r/QWERT/`, origin)).toBe('QWERT');
  });
  it('ignores other sites, other paths and impossible codes', () => {
    expect(parseRoomCode('https://evil.example/r/ABCDE', origin)).toBeNull();
    expect(parseRoomCode(`${origin}/x/ABCDE`, origin)).toBeNull();
    expect(parseRoomCode(`${origin}/r/ABCDEF`, origin)).toBeNull();
    expect(parseRoomCode('ABCIO', origin)).toBeNull();
    expect(parseRoomCode('WIFI:S:home;;', origin)).toBeNull();
    expect(parseRoomCode('javascript:alert(1)', origin)).toBeNull();
    expect(CODE.test('ABC1E')).toBe(false);
  });
});
