import { describe, expect, it } from 'vitest';
import {
  HOME_STEP,
  applyRoll,
  createInitialGameState,
  markPlayerLeft,
  type GameState,
  type RngProvider,
} from '../src/index';

const rng: RngProvider = {
  rollDice: () => 1,
  pickCard: () => 'BUSINESS_BONUS',
};

describe('scoring & ledger idempotency', () => {
  it('awards win (+100), token finish (+20), and complete-without-leaving (+15) with unique keys', () => {
    const base = createInitialGameState('match-99', 'red');
    let state: GameState = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 56 },
            { id: 1, step: 56 },
            { id: 2, step: 56 },
            { id: 3, step: 55 },
          ] as const,
        },
      },
    };
    state = markPlayerLeft(state, 'yellow');

    const res = applyRoll(state, 'red', 1, rng);
    expect(res.state.status).toBe('finished');
    expect(res.state.winner).toBe('red');

    // Red: 20 (token finish) + 100 (win) + 15 (complete without leaving) = 135
    expect(res.state.players.red.points).toBe(135);
    expect(res.state.players.blue.points).toBe(15);
    expect(res.state.players.green.points).toBe(15);
    expect(res.state.players.yellow.points).toBe(0); // left early

    const scoredEvents = res.events.filter((e) => e.type === 'scored');
    const keys = scoredEvents.map((e) => e.award.idempotencyKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
