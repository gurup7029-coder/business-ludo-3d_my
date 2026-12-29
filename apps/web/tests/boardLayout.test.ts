import { describe, expect, it } from 'vitest';
import { SEATS } from '@business-ludo/game-rules';
import {
  MAIN_TRACK_COORDS,
  getTokenWorldPos,
} from '../src/three/boardLayout';

describe('3D board layout', () => {
  it('has 52 unique main track 3D coordinates', () => {
    expect(MAIN_TRACK_COORDS).toHaveLength(52);
    const keys = MAIN_TRACK_COORDS.map((c) => `${c.x},${c.z}`);
    expect(new Set(keys).size).toBe(52);
  });

  it('returns valid 3D coordinates for every seat and step (-1..56)', () => {
    for (const seat of SEATS) {
      for (let tokenId = 0; tokenId < 4; tokenId++) {
        for (let step = -1; step <= 56; step++) {
          const pos = getTokenWorldPos(seat, tokenId, step);
          expect(Number.isFinite(pos.x)).toBe(true);
          expect(Number.isFinite(pos.y)).toBe(true);
          expect(Number.isFinite(pos.z)).toBe(true);
        }
      }
    }
  });
});
