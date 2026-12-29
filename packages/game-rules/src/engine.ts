import {
  computeRankings,
  getFinishedTokenCount,
  getNextSeat,
  getTrackIndex,
  isCardSquare,
  isSafeSquare,
} from './board';
import {
  FINISH_STEP,
  HOME_STEP,
  MAX_CARD_POINTS_PER_MATCH,
  MAX_CONSECUTIVE_SIXES,
  SCORING,
  SEATS,
  SURPRISE_CHALLENGE_TURNS,
  TOKENS_PER_PLAYER,
} from './constants';
import type {
  GameEvent,
  GameState,
  PlayerState,
  RngProvider,
  ScoreAward,
  ScoreReason,
  SeatColor,
  StepResult,
  TokenState,
} from './types';

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameRuleError';
  }
}

function createInitialPlayer(seat: SeatColor): PlayerState {
  const tokens: [TokenState, TokenState, TokenState, TokenState] = [
    { id: 0, step: HOME_STEP },
    { id: 1, step: HOME_STEP },
    { id: 2, step: HOME_STEP },
    { id: 3, step: HOME_STEP },
  ];
  return {
    seat,
    tokens,
    points: 0,
    cardPoints: 0,
    doubleRewardActive: false,
    surpriseChallengeTurnsRemaining: 0,
    hasLeft: false,
  };
}

export function createInitialGameState(
  matchId: string,
  startingSeat: SeatColor = 'red',
): GameState {
  return {
    matchId,
    version: 1,
    status: 'playing',
    phase: 'ROLL',
    currentTurn: startingSeat,
    consecutiveSixes: 0,
    lastRoll: null,
    legalMoves: [],
    winner: null,
    rankings: [],
    players: {
      red: createInitialPlayer('red'),
      blue: createInitialPlayer('blue'),
      green: createInitialPlayer('green'),
      yellow: createInitialPlayer('yellow'),
    },
    eventSeq: 0,
  };
}

export function getLegalMoves(
  state: GameState,
  seat: SeatColor,
  roll: number,
): number[] {
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) {
    return [];
  }
  const player = state.players[seat];
  const legal: number[] = [];
  for (const token of player.tokens) {
    if (token.step === HOME_STEP) {
      if (roll === 6) {
        legal.push(token.id);
      }
    } else if (token.step < FINISH_STEP) {
      if (token.step + roll <= FINISH_STEP) {
        legal.push(token.id);
      }
    }
  }
  return legal;
}

export function markPlayerLeft(state: GameState, seat: SeatColor): GameState {
  const player = state.players[seat];
  if (player.hasLeft) {
    return state;
  }
  return {
    ...state,
    players: {
      ...state.players,
      [seat]: {
        ...player,
        hasLeft: true,
      },
    },
  };
}

function updateTokenStep(
  tokens: readonly [TokenState, TokenState, TokenState, TokenState],
  tokenId: number,
  newStep: number,
): readonly [TokenState, TokenState, TokenState, TokenState] {
  return [
    tokenId === 0 ? { id: 0, step: newStep } : tokens[0],
    tokenId === 1 ? { id: 1, step: newStep } : tokens[1],
    tokenId === 2 ? { id: 2, step: newStep } : tokens[2],
    tokenId === 3 ? { id: 3, step: newStep } : tokens[3],
  ];
}

function awardPoints(
  state: GameState,
  events: GameEvent[],
  seat: SeatColor,
  points: number,
  reason: ScoreReason,
  isCardPoint: boolean,
): GameState {
  const player = state.players[seat];
  let actualPoints = points;

  if (isCardPoint) {
    const remainingCap = Math.max(0, MAX_CARD_POINTS_PER_MATCH - player.cardPoints);
    actualPoints = Math.min(points, remainingCap);
  }

  if (actualPoints <= 0) {
    return state;
  }

  const nextSeq = state.eventSeq + 1;
  const award: ScoreAward = {
    idempotencyKey: `${state.matchId}:ev:${nextSeq}:${reason}:${seat}`,
    seat,
    points: actualPoints,
    reason,
  };

  events.push({
    type: 'scored',
    seq: nextSeq,
    award,
  });

  return {
    ...state,
    eventSeq: nextSeq,
    players: {
      ...state.players,
      [seat]: {
        ...player,
        points: player.points + actualPoints,
        cardPoints: isCardPoint
          ? player.cardPoints + actualPoints
          : player.cardPoints,
      },
    },
  };
}

function decrementSurpriseChallengeIfActive(
  state: GameState,
  seat: SeatColor,
): GameState {
  const player = state.players[seat];
  if (player.surpriseChallengeTurnsRemaining <= 0) {
    return state;
  }
  return {
    ...state,
    players: {
      ...state.players,
      [seat]: {
        ...player,
        surpriseChallengeTurnsRemaining:
          player.surpriseChallengeTurnsRemaining - 1,
      },
    },
  };
}

function executeMove(
  initialState: GameState,
  seat: SeatColor,
  tokenId: number,
  roll: number,
  rng: RngProvider,
  autoPlayed: boolean,
  events: GameEvent[],
): GameState {
  let state = initialState;
  const player = state.players[seat];
  const token = player.tokens[tokenId];
  if (!token) {
    throw new GameRuleError(`Invalid tokenId ${tokenId}`);
  }

  const surpriseWasActiveBeforeTurn =
    player.surpriseChallengeTurnsRemaining > 0;

  const fromStep = token.step;
  const toStep = fromStep === HOME_STEP ? 0 : fromStep + roll;
  const trackIndex = getTrackIndex(seat, toStep);

  // Move the token
  let seq = state.eventSeq + 1;
  events.push({
    type: 'moved',
    seq,
    seat,
    tokenId,
    fromStep,
    toStep,
    trackIndex,
    autoPlayed,
  });

  state = {
    ...state,
    eventSeq: seq,
    players: {
      ...state.players,
      [seat]: {
        ...state.players[seat],
        tokens: updateTokenStep(state.players[seat].tokens, tokenId, toStep),
      },
    },
  };

  // Check captures on non-safe main track squares
  let capturedAny = false;
  if (trackIndex !== null && !isSafeSquare(trackIndex)) {
    for (const otherSeat of SEATS) {
      if (otherSeat === seat) continue;
      const otherPlayer = state.players[otherSeat];
      let updatedTokens = otherPlayer.tokens;
      let changed = false;

      for (const otherToken of otherPlayer.tokens) {
        const otherTrack = getTrackIndex(otherSeat, otherToken.step);
        if (otherTrack === trackIndex) {
          capturedAny = true;
          changed = true;
          updatedTokens = updateTokenStep(updatedTokens, otherToken.id, HOME_STEP);

          seq = state.eventSeq + 1;
          state = { ...state, eventSeq: seq };
          events.push({
            type: 'captured',
            seq,
            bySeat: seat,
            victimSeat: otherSeat,
            victimTokenId: otherToken.id,
            trackIndex,
          });

          state = awardPoints(
            state,
            events,
            seat,
            SCORING.CAPTURE,
            'capture',
            false,
          );

          if (state.players[seat].doubleRewardActive) {
            state = {
              ...state,
              players: {
                ...state.players,
                [seat]: {
                  ...state.players[seat],
                  doubleRewardActive: false,
                },
              },
            };
            state = awardPoints(
              state,
              events,
              seat,
              SCORING.CAPTURE,
              'double_reward_bonus',
              true,
            );
          }
        }
      }

      if (changed) {
        state = {
          ...state,
          players: {
            ...state.players,
            [otherSeat]: {
              ...state.players[otherSeat],
              tokens: updatedTokens,
            },
          },
        };
      }
    }
  }

  // Check token finish
  const tokenFinished = toStep === FINISH_STEP;
  if (tokenFinished) {
    state = awardPoints(
      state,
      events,
      seat,
      SCORING.TOKEN_FINISHED,
      'token_finished',
      false,
    );

    if (state.players[seat].doubleRewardActive) {
      state = {
        ...state,
        players: {
          ...state.players,
          [seat]: {
            ...state.players[seat],
            doubleRewardActive: false,
          },
        },
      };
      state = awardPoints(
        state,
        events,
        seat,
        SCORING.TOKEN_FINISHED,
        'double_reward_bonus',
        true,
      );
    }
  }

  // Check Surprise Challenge completion (from a previous turn)
  if (surpriseWasActiveBeforeTurn && (capturedAny || tokenFinished)) {
    state = {
      ...state,
      players: {
        ...state.players,
        [seat]: {
          ...state.players[seat],
          surpriseChallengeTurnsRemaining: 0,
        },
      },
    };
    state = awardPoints(
      state,
      events,
      seat,
      SCORING.SURPRISE_CHALLENGE,
      'surprise_challenge',
      true,
    );
  }

  // Check Business Card square
  let cardGrantsExtraRoll = false;
  let drewSurpriseThisTurn = false;
  if (trackIndex !== null && isCardSquare(trackIndex)) {
    const card = rng.pickCard();
    let cardPointsAwarded = 0;

    seq = state.eventSeq + 1;
    state = { ...state, eventSeq: seq };

    const beforePoints = state.players[seat].points;

    switch (card) {
      case 'BUSINESS_BONUS': {
        state = awardPoints(
          state,
          events,
          seat,
          SCORING.BUSINESS_BONUS,
          'card_bonus',
          true,
        );
        cardPointsAwarded = state.players[seat].points - beforePoints;
        break;
      }
      case 'EXTRA_POINTS': {
        state = awardPoints(
          state,
          events,
          seat,
          SCORING.EXTRA_POINTS,
          'card_bonus',
          true,
        );
        cardPointsAwarded = state.players[seat].points - beforePoints;
        break;
      }
      case 'LUCKY_MOVE': {
        cardGrantsExtraRoll = true;
        break;
      }
      case 'DOUBLE_REWARD': {
        state = {
          ...state,
          players: {
            ...state.players,
            [seat]: {
              ...state.players[seat],
              doubleRewardActive: true,
            },
          },
        };
        break;
      }
      case 'SURPRISE_CHALLENGE': {
        drewSurpriseThisTurn = true;
        state = {
          ...state,
          players: {
            ...state.players,
            [seat]: {
              ...state.players[seat],
              surpriseChallengeTurnsRemaining: SURPRISE_CHALLENGE_TURNS,
            },
          },
        };
        break;
      }
    }

    // Insert card event right before any scored event from the card, or at seq
    events.push({
      type: 'card',
      seq,
      seat,
      card,
      trackIndex,
      pointsAwarded: cardPointsAwarded,
    });
  }

  // Check Win Condition (all 4 tokens finished)
  if (getFinishedTokenCount(state.players[seat]) === TOKENS_PER_PLAYER) {
    state = awardPoints(state, events, seat, SCORING.WIN, 'win', false);

    for (const s of SEATS) {
      if (!state.players[s].hasLeft) {
        state = awardPoints(
          state,
          events,
          s,
          SCORING.COMPLETE_WITHOUT_LEAVING,
          'match_completed',
          false,
        );
      }
    }

    const rankings = computeRankings(state);
    seq = state.eventSeq + 1;
    events.push({
      type: 'finished',
      seq,
      winner: seat,
      rankings,
    });

    return {
      ...state,
      eventSeq: seq,
      status: 'finished',
      phase: 'FINISHED',
      winner: seat,
      rankings,
      lastRoll: null,
      legalMoves: [],
    };
  }

  // Determine extra roll (extra rolls do not stack)
  const extraRoll =
    roll === 6 || capturedAny || tokenFinished || cardGrantsExtraRoll;

  if (extraRoll) {
    seq = state.eventSeq + 1;
    events.push({
      type: 'turn',
      seq,
      nextSeat: seat,
      reason: 'extra_roll',
    });

    return {
      ...state,
      eventSeq: seq,
      phase: 'ROLL',
      currentTurn: seat,
      consecutiveSixes: roll === 6 ? state.consecutiveSixes : 0,
      lastRoll: null,
      legalMoves: [],
    };
  }

  // End of turn: decrement active surprise challenge if it wasn't just drawn
  if (surpriseWasActiveBeforeTurn && !drewSurpriseThisTurn) {
    state = decrementSurpriseChallengeIfActive(state, seat);
  }

  const nextSeat = getNextSeat(seat);
  seq = state.eventSeq + 1;
  events.push({
    type: 'turn',
    seq,
    nextSeat,
    reason: 'next',
  });

  return {
    ...state,
    eventSeq: seq,
    phase: 'ROLL',
    currentTurn: nextSeat,
    consecutiveSixes: 0,
    lastRoll: null,
    legalMoves: [],
  };
}

export function applyRoll(
  state: GameState,
  seat: SeatColor,
  roll: number,
  rng: RngProvider,
): StepResult {
  if (state.status !== 'playing') {
    throw new GameRuleError('Match is already finished');
  }
  if (state.phase !== 'ROLL') {
    throw new GameRuleError(`Cannot roll during phase ${state.phase}`);
  }
  if (state.currentTurn !== seat) {
    throw new GameRuleError(`Not ${seat}'s turn (current: ${state.currentTurn})`);
  }
  if (!Number.isInteger(roll) || roll < 1 || roll > 6) {
    throw new GameRuleError(`Invalid dice roll: ${roll}`);
  }

  const events: GameEvent[] = [];

  // Third 6 in a row: cancel roll and pass turn
  if (roll === 6 && state.consecutiveSixes >= MAX_CONSECUTIVE_SIXES - 1) {
    const rollSeq = state.eventSeq + 1;
    events.push({
      type: 'rolled',
      seq: rollSeq,
      seat,
      roll,
      cancelledThirdSix: true,
    });

    let nextState: GameState = {
      ...state,
      eventSeq: rollSeq,
    };
    nextState = decrementSurpriseChallengeIfActive(nextState, seat);

    const nextSeat = getNextSeat(seat);
    const turnSeq = nextState.eventSeq + 1;
    events.push({
      type: 'turn',
      seq: turnSeq,
      nextSeat,
      reason: 'third_six',
    });

    return {
      state: {
        ...nextState,
        version: state.version + 1,
        eventSeq: turnSeq,
        phase: 'ROLL',
        currentTurn: nextSeat,
        consecutiveSixes: 0,
        lastRoll: null,
        legalMoves: [],
      },
      events,
    };
  }

  const rollSeq = state.eventSeq + 1;
  events.push({
    type: 'rolled',
    seq: rollSeq,
    seat,
    roll,
    cancelledThirdSix: false,
  });

  const legalMoves = getLegalMoves(state, seat, roll);

  // No legal move: pass turn automatically
  if (legalMoves.length === 0) {
    let nextState: GameState = {
      ...state,
      eventSeq: rollSeq,
    };
    nextState = decrementSurpriseChallengeIfActive(nextState, seat);

    const nextSeat = getNextSeat(seat);
    const turnSeq = nextState.eventSeq + 1;
    events.push({
      type: 'turn',
      seq: turnSeq,
      nextSeat,
      reason: 'no_legal_move',
    });

    return {
      state: {
        ...nextState,
        version: state.version + 1,
        eventSeq: turnSeq,
        phase: 'ROLL',
        currentTurn: nextSeat,
        consecutiveSixes: 0,
        lastRoll: null,
        legalMoves: [],
      },
      events,
    };
  }

  const nextConsecutiveSixes = roll === 6 ? state.consecutiveSixes + 1 : 0;

  // Only one legal move: play it automatically
  if (legalMoves.length === 1) {
    const intermediateState: GameState = {
      ...state,
      eventSeq: rollSeq,
      phase: 'MOVE',
      consecutiveSixes: nextConsecutiveSixes,
      lastRoll: roll,
      legalMoves,
    };
    const finalState = executeMove(
      intermediateState,
      seat,
      legalMoves[0]!,
      roll,
      rng,
      true,
      events,
    );
    return {
      state: {
        ...finalState,
        version: state.version + 1,
      },
      events,
    };
  }

  // Multiple legal moves: wait for player's move(tokenId)
  return {
    state: {
      ...state,
      version: state.version + 1,
      eventSeq: rollSeq,
      phase: 'MOVE',
      consecutiveSixes: nextConsecutiveSixes,
      lastRoll: roll,
      legalMoves,
    },
    events,
  };
}

export function applyMove(
  state: GameState,
  seat: SeatColor,
  tokenId: number,
  rng: RngProvider,
): StepResult {
  if (state.status !== 'playing') {
    throw new GameRuleError('Match is already finished');
  }
  if (state.phase !== 'MOVE') {
    throw new GameRuleError(`Cannot move during phase ${state.phase}`);
  }
  if (state.currentTurn !== seat) {
    throw new GameRuleError(`Not ${seat}'s turn (current: ${state.currentTurn})`);
  }
  if (state.lastRoll === null) {
    throw new GameRuleError('No roll available to move');
  }
  if (!state.legalMoves.includes(tokenId)) {
    throw new GameRuleError(
      `Token ${tokenId} is not a legal move (legal: ${state.legalMoves.join(', ')})`,
    );
  }

  const events: GameEvent[] = [];
  const nextState = executeMove(
    state,
    seat,
    tokenId,
    state.lastRoll,
    rng,
    false,
    events,
  );

  return {
    state: {
      ...nextState,
      version: state.version + 1,
    },
    events,
  };
}

export function pickAutoMove(state: GameState, seat: SeatColor): number {
  if (state.legalMoves.length === 0 || state.lastRoll === null) {
    throw new GameRuleError('No legal moves available for auto-move');
  }
  const roll = state.lastRoll;
  const player = state.players[seat];

  let bestTokenId = state.legalMoves[0]!;
  let bestScore = -Infinity;

  for (const tokenId of state.legalMoves) {
    const token = player.tokens[tokenId]!;
    const toStep = token.step === HOME_STEP ? 0 : token.step + roll;
    const trackIndex = getTrackIndex(seat, toStep);

    let score = toStep;

    if (toStep === FINISH_STEP) {
      score += 1000;
    } else if (trackIndex !== null) {
      if (!isSafeSquare(trackIndex)) {
        // Check if this captures an opponent
        for (const otherSeat of SEATS) {
          if (otherSeat === seat) continue;
          for (const otherToken of state.players[otherSeat].tokens) {
            if (getTrackIndex(otherSeat, otherToken.step) === trackIndex) {
              score += 500;
            }
          }
        }
      }
      if (isCardSquare(trackIndex)) {
        score += 200;
      }
      if (isSafeSquare(trackIndex)) {
        score += 100;
      }
    }

    if (token.step === HOME_STEP) {
      score += 150;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTokenId = tokenId;
    }
  }

  return bestTokenId;
}

export function applyTimeout(state: GameState, rng: RngProvider): StepResult {
  if (state.status !== 'playing') {
    throw new GameRuleError('Match is already finished');
  }

  const seat = state.currentTurn;
  if (state.phase === 'ROLL') {
    const roll = rng.rollDice();
    const rollResult = applyRoll(state, seat, roll, rng);
    if (rollResult.state.phase === 'MOVE') {
      const tokenId = pickAutoMove(rollResult.state, seat);
      const moveResult = applyMove(rollResult.state, seat, tokenId, rng);
      return {
        state: moveResult.state,
        events: [...rollResult.events, ...moveResult.events],
      };
    }
    return rollResult;
  }

  if (state.phase === 'MOVE') {
    const tokenId = pickAutoMove(state, seat);
    return applyMove(state, seat, tokenId, rng);
  }

  throw new GameRuleError(`Cannot apply timeout in phase ${state.phase}`);
}
