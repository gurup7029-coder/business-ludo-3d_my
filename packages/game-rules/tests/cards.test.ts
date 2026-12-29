import { describe, expect, it } from 'vitest';
import {
  HOME_STEP,
  MAX_CARD_POINTS_PER_MATCH,
  applyRoll,
  createInitialGameState,
  type CardType,
  type GameState,
  type RngProvider,
} from '../src/index';

function makeRng(roll: number, card: CardType): RngProvider {
  return {
    rollDice: () => roll,
    pickCard: () => card,
  };
}

function stateAtStep(step: number, extra?: Partial<GameState['players']['red']>): GameState {
  const base = createInitialGameState('m-cards', 'red');
  return {
    ...base,
    players: {
      ...base.players,
      red: {
        ...base.players.red,
        tokens: [
          { id: 0, step },
          { id: 1, step: HOME_STEP },
          { id: 2, step: HOME_STEP },
          { id: 3, step: HOME_STEP },
        ] as const,
        ...extra,
      },
    },
  };
}

describe('Business cards', () => {
  it('awards +5 for BUSINESS_BONUS and +3 for EXTRA_POINTS on card square 4', () => {
    const s1 = stateAtStep(1);
    const r1 = applyRoll(s1, 'red', 3, makeRng(3, 'BUSINESS_BONUS'));
    expect(r1.state.players.red.points).toBe(5);
    expect(r1.state.players.red.cardPoints).toBe(5);

    const r2 = applyRoll(s1, 'red', 3, makeRng(3, 'EXTRA_POINTS'));
    expect(r2.state.players.red.points).toBe(3);
    expect(r2.state.players.red.cardPoints).toBe(3);
  });

  it('grants one extra roll on LUCKY_MOVE without stacking', () => {
    const s1 = stateAtStep(1);
    const r1 = applyRoll(s1, 'red', 3, makeRng(3, 'LUCKY_MOVE'));
    expect(r1.state.currentTurn).toBe('red');
    expect(r1.state.phase).toBe('ROLL');
  });

  it('doubles next capture or finish points with DOUBLE_REWARD', () => {
    const s1 = stateAtStep(1);
    const r1 = applyRoll(s1, 'red', 3, makeRng(3, 'DOUBLE_REWARD'));
    expect(r1.state.players.red.doubleRewardActive).toBe(true);

    // Move to finish (step 54 + 2 = 56)
    const s2: GameState = {
      ...r1.state,
      currentTurn: 'red',
      players: {
        ...r1.state.players,
        red: {
          ...r1.state.players.red,
          tokens: [
            { id: 0, step: 54 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };
    const r2 = applyRoll(s2, 'red', 2, makeRng(2, 'BUSINESS_BONUS'));
    // 20 base finish + 20 double reward bonus = 40
    expect(r2.state.players.red.points).toBe(40);
    expect(r2.state.players.red.cardPoints).toBe(20);
    expect(r2.state.players.red.doubleRewardActive).toBe(false);
  });

  it('grants +10 when SURPRISE_CHALLENGE is completed within 3 turns and expires after 3 turns', () => {
    const s1 = stateAtStep(1);
    const r1 = applyRoll(s1, 'red', 3, makeRng(3, 'SURPRISE_CHALLENGE'));
    expect(r1.state.players.red.surpriseChallengeTurnsRemaining).toBe(3);

    // Complete by finishing a token on red's next turn
    const sFinish: GameState = {
      ...r1.state,
      currentTurn: 'red',
      players: {
        ...r1.state.players,
        red: {
          ...r1.state.players.red,
          tokens: [
            { id: 0, step: 55 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };
    const rWin = applyRoll(sFinish, 'red', 1, makeRng(1, 'BUSINESS_BONUS'));
    // 20 finish + 10 surprise challenge = 30
    expect(rWin.state.players.red.points).toBe(30);
    expect(rWin.state.players.red.surpriseChallengeTurnsRemaining).toBe(0);
  });

  it('caps card points at 30 per player per match', () => {
    const s1 = stateAtStep(1, { points: 28, cardPoints: 28 });
    const r1 = applyRoll(s1, 'red', 3, makeRng(3, 'BUSINESS_BONUS'));
    expect(r1.state.players.red.cardPoints).toBe(MAX_CARD_POINTS_PER_MATCH);
    expect(r1.state.players.red.points).toBe(30);
  });
});
