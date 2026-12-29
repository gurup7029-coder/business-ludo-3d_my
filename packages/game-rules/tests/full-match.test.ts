import { describe, expect, it } from 'vitest';
import {
  CARD_TYPES,
  FINISH_STEP,
  MAX_CARD_POINTS_PER_MATCH,
  SEATS,
  applyTimeout,
  createInitialGameState,
  type RngProvider,
} from '../src/index';

function createSeededRng(seed: number): RngProvider {
  let s = seed >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  return {
    rollDice: () => Math.floor(next() * 6) + 1,
    pickCard: () => CARD_TYPES[Math.floor(next() * CARD_TYPES.length)]!,
  };
}

describe('full match simulation', () => {
  it('completes a full 4-player match cleanly using timeout/auto-play', () => {
    const rng = createSeededRng(42);
    let state = createInitialGameState('sim-match-1', 'red');

    let steps = 0;
    const maxSteps = 5000;
    while (state.status === 'playing' && steps < maxSteps) {
      const prevVersion = state.version;
      const res = applyTimeout(state, rng);
      state = res.state;
      expect(state.version).toBeGreaterThan(prevVersion);
      expect(state.version).toBeLessThanOrEqual(prevVersion + 2);

      for (const seat of SEATS) {
        expect(state.players[seat].cardPoints).toBeLessThanOrEqual(
          MAX_CARD_POINTS_PER_MATCH,
        );
        expect(state.players[seat].points).toBeGreaterThanOrEqual(0);
      }
      steps += 1;
    }

    expect(state.status).toBe('finished');
    expect(state.winner).not.toBeNull();
    expect(state.rankings).toHaveLength(4);
    expect(state.rankings[0]!.rank).toBe(1);
    expect(state.rankings[0]!.seat).toBe(state.winner);
    expect(state.rankings[0]!.finishedTokens).toBe(4);
    for (const token of state.players[state.winner!].tokens) {
      expect(token.step).toBe(FINISH_STEP);
    }
  });
});
