import { describe, expect, it } from 'vitest';
import {
  FINISH_STEP,
  GameRuleError,
  HOME_STEP,
  applyMove,
  applyRoll,
  applyTimeout,
  createInitialGameState,
  getLegalMoves,
  type CardType,
  type GameState,
  type RngProvider,
} from '../src/index';

function makeRng(roll = 1, card: CardType = 'BUSINESS_BONUS'): RngProvider {
  return {
    rollDice: () => roll,
    pickCard: () => card,
  };
}

describe('core Ludo rules engine', () => {
  it('requires a 6 to leave home and passes turn automatically when no legal move exists', () => {
    const state = createInitialGameState('m1', 'red');
    expect(getLegalMoves(state, 'red', 4)).toEqual([]);

    const res = applyRoll(state, 'red', 4, makeRng());
    expect(res.state.currentTurn).toBe('blue');
    expect(res.state.phase).toBe('ROLL');
    expect(res.state.version).toBe(2);
    expect(res.events.map((e) => e.type)).toEqual(['rolled', 'turn']);
    expect(res.events[1]).toMatchObject({ type: 'turn', reason: 'no_legal_move' });
  });

  it('allows leaving home on a 6 and grants an extra roll', () => {
    const state = createInitialGameState('m1', 'red');
    const res = applyRoll(state, 'red', 6, makeRng());
    expect(res.state.phase).toBe('MOVE');
    expect(res.state.legalMoves).toEqual([0, 1, 2, 3]);

    const moveRes = applyMove(res.state, 'red', 0, makeRng());
    expect(moveRes.state.players.red.tokens[0].step).toBe(0);
    expect(moveRes.state.currentTurn).toBe('red');
    expect(moveRes.state.phase).toBe('ROLL');
    expect(moveRes.state.consecutiveSixes).toBe(1);
  });

  it('auto-plays when there is only one legal move', () => {
    const base = createInitialGameState('m1', 'red');
    const state: GameState = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 5 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };

    const res = applyRoll(state, 'red', 2, makeRng());
    expect(res.state.players.red.tokens[0].step).toBe(7);
    expect(res.state.currentTurn).toBe('blue');
    expect(res.state.phase).toBe('ROLL');
    expect(res.events.some((e) => e.type === 'moved' && e.autoPlayed)).toBe(true);
  });

  it('cancels the third consecutive 6 and passes turn', () => {
    const base = createInitialGameState('m1', 'red');
    const state: GameState = {
      ...base,
      consecutiveSixes: 2,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 10 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };

    const res = applyRoll(state, 'red', 6, makeRng());
    expect(res.state.players.red.tokens[0].step).toBe(10); // unchanged
    expect(res.state.consecutiveSixes).toBe(0);
    expect(res.state.currentTurn).toBe('blue');
    expect(res.events[0]).toMatchObject({
      type: 'rolled',
      roll: 6,
      cancelledThirdSix: true,
    });
    expect(res.events[1]).toMatchObject({
      type: 'turn',
      nextSeat: 'blue',
      reason: 'third_six',
    });
  });

  it('requires exact roll to finish and grants extra roll on finish', () => {
    const base = createInitialGameState('m1', 'red');
    const state: GameState = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 53 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };

    // Roll 4 -> 53 + 4 = 57 > 56 -> illegal
    expect(getLegalMoves(state, 'red', 4)).toEqual([]);
    const tooHigh = applyRoll(state, 'red', 4, makeRng());
    expect(tooHigh.state.currentTurn).toBe('blue');

    // Roll 3 -> 53 + 3 = 56 -> exact finish + extra roll
    const exact = applyRoll(state, 'red', 3, makeRng());
    expect(exact.state.players.red.tokens[0].step).toBe(FINISH_STEP);
    expect(exact.state.currentTurn).toBe('red');
    expect(exact.state.players.red.points).toBe(20);
  });

  it('captures opponent on non-safe squares and does not capture on safe squares', () => {
    const base = createInitialGameState('m1', 'red');
    // Blue token at step 1 -> trackIndex = (13 + 1) % 52 = 14 (not safe)
    // Red token at step 11 -> rolling 3 moves to step 14 -> trackIndex = 14
    const state: GameState = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 11 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
        blue: {
          ...base.players.blue,
          tokens: [
            { id: 0, step: 1 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };

    const res = applyRoll(state, 'red', 3, makeRng());
    expect(res.state.players.blue.tokens[0].step).toBe(HOME_STEP);
    expect(res.state.players.red.points).toBe(10);
    expect(res.state.currentTurn).toBe('red'); // extra roll on capture
    expect(res.events.some((e) => e.type === 'captured')).toBe(true);

    // Now test safe square: Blue at step 0 (track 13, safe), Red at step 10 -> rolls 3 -> track 13
    const safeState: GameState = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 10 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
        blue: {
          ...base.players.blue,
          tokens: [
            { id: 0, step: 0 },
            { id: 1, step: HOME_STEP },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };

    const safeRes = applyRoll(safeState, 'red', 3, makeRng());
    expect(safeRes.state.players.blue.tokens[0].step).toBe(0); // not captured
    expect(safeRes.state.players.red.points).toBe(0);
    expect(safeRes.state.currentTurn).toBe('blue'); // no extra roll
  });

  it('rejects out-of-turn rolls and invalid moves', () => {
    const state = createInitialGameState('m1', 'red');
    expect(() => applyRoll(state, 'blue', 6, makeRng())).toThrow(GameRuleError);
    expect(() => applyRoll(state, 'red', 7, makeRng())).toThrow(GameRuleError);
    expect(() => applyMove(state, 'red', 0, makeRng())).toThrow(GameRuleError);
  });

  it('handles timeout auto-play in both ROLL and MOVE phases', () => {
    const base = createInitialGameState('m1', 'red');
    const state: GameState = {
      ...base,
      players: {
        ...base.players,
        red: {
          ...base.players.red,
          tokens: [
            { id: 0, step: 5 },
            { id: 1, step: 10 },
            { id: 2, step: HOME_STEP },
            { id: 3, step: HOME_STEP },
          ] as const,
        },
      },
    };

    const res = applyTimeout(state, makeRng(3));
    expect(res.state.currentTurn).toBe('blue');
    expect(res.state.phase).toBe('ROLL');
    // Furthest token (step 10 -> 13) should be chosen
    expect(res.state.players.red.tokens[1].step).toBe(13);
  });
});
