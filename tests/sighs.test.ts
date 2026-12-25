import { describe, it, expect } from 'vitest';
import { SIGHS } from '../src/ui/sighs.ts';

describe('cover sighs', () => {
  it('are unique, fit one phone line and have no em dashes', () => {
    const norm = SIGHS.map((s) => s.toLowerCase().replace(/[^a-z ]/g, '').trim());
    expect(new Set(norm).size).toBe(SIGHS.length);
    for (const s of SIGHS) {
      expect(s.length).toBeLessThanOrEqual(32);
      expect(s).not.toMatch(/\u2014/);
    }
  });
});
