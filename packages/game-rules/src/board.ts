import {
  CARD_SQUARES,
  FINISH_STEP,
  HOME_STEP,
  MAIN_TRACK_MAX_STEP,
  SAFE_SQUARES,
  SEATS,
  SEAT_START_INDEX,
  TRACK_LENGTH,
} from './constants';
import type { GameState, PlayerRanking, PlayerState, SeatColor } from './types';

const SAFE_SQUARE_SET = new Set<number>(SAFE_SQUARES);
const CARD_SQUARE_SET = new Set<number>(CARD_SQUARES);

/**
 * Converts a player's token step into a 0..51 main track index,
 * or null if the token is in home (-1), home column (51..55), or finished (56).
 */
export function getTrackIndex(seat: SeatColor, step: number): number | null {
  if (step < 0 || step > MAIN_TRACK_MAX_STEP) {
    return null;
  }
  return (SEAT_START_INDEX[seat] + step) % TRACK_LENGTH;
}

export function isSafeSquare(trackIndex: number): boolean {
  return SAFE_SQUARE_SET.has(trackIndex);
}

export function isCardSquare(trackIndex: number): boolean {
  return CARD_SQUARE_SET.has(trackIndex);
}

export function getNextSeat(current: SeatColor): SeatColor {
  const idx = SEATS.indexOf(current);
  const nextIdx = (idx + 1) % SEATS.length;
  return SEATS[nextIdx]!;
}

export function getFinishedTokenCount(player: PlayerState): number {
  let count = 0;
  for (const token of player.tokens) {
    if (token.step === FINISH_STEP) {
      count += 1;
    }
  }
  return count;
}

/**
 * Total progress distance across all 4 tokens.
 * Home (-1) contributes 0; start square (0) contributes 1; finished (56) contributes 57.
 */
export function getPlayerTotalDistance(player: PlayerState): number {
  let total = 0;
  for (const token of player.tokens) {
    if (token.step > HOME_STEP) {
      total += token.step + 1;
    }
  }
  return total;
}

export function computeRankings(state: GameState): readonly PlayerRanking[] {
  const entries = SEATS.map((seat) => {
    const player = state.players[seat];
    return {
      seat,
      finishedTokens: getFinishedTokenCount(player),
      totalDistance: getPlayerTotalDistance(player),
      points: player.points,
    };
  });

  entries.sort((a, b) => {
    if (b.finishedTokens !== a.finishedTokens) {
      return b.finishedTokens - a.finishedTokens;
    }
    if (b.totalDistance !== a.totalDistance) {
      return b.totalDistance - a.totalDistance;
    }
    return SEATS.indexOf(a.seat) - SEATS.indexOf(b.seat);
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
