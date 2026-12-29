import type { CardType, SeatColor } from './types';

export const SEATS: readonly SeatColor[] = ['red', 'blue', 'green', 'yellow'] as const;

export const TOKENS_PER_PLAYER = 4;
export const TRACK_LENGTH = 52;
export const MAIN_TRACK_MAX_STEP = 50; // steps 0..50 are on the 52-square main track
export const HOME_COLUMN_LENGTH = 5; // steps 51..55
export const FINISH_STEP = 56; // exact step to finish
export const HOME_STEP = -1;

export const MAX_CONSECUTIVE_SIXES = 3;
export const TURN_TIMEOUT_SECONDS = 20;

export const SEAT_START_INDEX: Readonly<Record<SeatColor, number>> = {
  red: 0,
  blue: 13,
  green: 26,
  yellow: 39,
};

/** 8 safe squares: 4 start squares (0, 13, 26, 39) + 4 star squares (8, 21, 34, 47). */
export const SAFE_SQUARES: readonly number[] = [0, 8, 13, 21, 26, 34, 39, 47] as const;

/** 4 Business Card squares on the main track (none are safe squares). */
export const CARD_SQUARES: readonly number[] = [4, 17, 30, 43] as const;

export const CARD_TYPES: readonly CardType[] = [
  'BUSINESS_BONUS',
  'EXTRA_POINTS',
  'LUCKY_MOVE',
  'DOUBLE_REWARD',
  'SURPRISE_CHALLENGE',
] as const;

export const MAX_CARD_POINTS_PER_MATCH = 30;
export const SURPRISE_CHALLENGE_TURNS = 3;

export const SCORING = {
  WIN: 100,
  TOKEN_FINISHED: 20,
  CAPTURE: 10,
  COMPLETE_WITHOUT_LEAVING: 15,
  BUSINESS_BONUS: 5,
  EXTRA_POINTS: 3,
  SURPRISE_CHALLENGE: 10,
} as const;
