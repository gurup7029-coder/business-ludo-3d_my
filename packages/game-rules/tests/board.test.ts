import { describe, expect, it } from 'vitest';
import {
  CARD_SQUARES,
  SAFE_SQUARES,
  computeRankings,
  createInitialGameState,
  getPlayerTotalDistance,
  getTrackIndex,
  isCardSquare,
  isSafeSquare,
} from '../src/index';

describe('board geometry & helpers', () => {
  it('maps seat steps to 52-square track indices', () => {
    expect(getTrackIndex('red', -1)).toBeNull();
    expect(getTrackIndex('red', 0)).toBe(0);
    expect(getTrackIndex('red', 50)).toBe(50);
    expect(getTrackIndex('red', 51)).toBeNull();
    expect(getTrackIndex('red', 56)).toBeNull();

    expect(getTrackIndex('blue', 0)).toBe(13);
    expect(getTrackIndex('blue', 39)).toBe(0);
    expect(getTrackIndex('blue', 50)).toBe(11);

    expect(getTrackIndex('green', 0)).toBe(26);
    expect(getTrackIndex('yellow', 0)).toBe(39);
  });

  it('has 8 safe squares and 4 non-safe card squares', () => {
    expect(SAFE_SQUARES).toHaveLength(8);
    expect(CARD_SQUARES).toHaveLength(4);

    for (const sq of SAFE_SQUARES) {
      expect(isSafeSquare(sq)).toBe(true);
      expect(isCardSquare(sq)).toBe(false);
    }

    for (const sq of CARD_SQUARES) {
      expect(isCardSquare(sq)).toBe(true);
      expect(isSafeSquare(sq)).toBe(false);
    }
  });

  it('ranks players by finished tokens, then total distance', () => {
    const base = createInitialGameState('m1');
    const state = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 56 },
            { id: 1, step: 56 },
            { id: 2, step: 56 },
            { id: 3, step: 56 },
          ] as const,
        },
        blue: {
          ...base.players.blue,
          tokens: [
            { id: 0, step: 56 },
            { id: 1, step: 10 },
            { id: 2, step: -1 },
            { id: 3, step: -1 },
          ] as const,
        },
        green: {
          ...base.players.green,
          tokens: [
            { id: 0, step: 40 },
            { id: 1, step: 30 },
            { id: 2, step: -1 },
            { id: 3, step: -1 },
          ] as const,
        },
        yellow: {
          ...base.players.yellow,
          tokens: [
            { id: 0, step: 56 },
            { id: 1, step: 20 },
            { id: 2, step: -1 },
            { id: 3, step: -1 },
          ] as const,
        },
      },
    };

    expect(getPlayerTotalDistance(state.players.blue)).toBe(57 + 11);
    expect(getPlayerTotalDistance(state.players.yellow)).toBe(57 + 21);

    const rankings = computeRankings(state);
    expect(rankings.map((r) => r.seat)).toEqual(['red', 'yellow', 'blue', 'green']);
    expect(rankings.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });
});
