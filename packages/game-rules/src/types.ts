export type SeatColor = 'red' | 'blue' | 'green' | 'yellow';

export type CardType =
  | 'BUSINESS_BONUS'
  | 'EXTRA_POINTS'
  | 'LUCKY_MOVE'
  | 'DOUBLE_REWARD'
  | 'SURPRISE_CHALLENGE';

export type TurnPhase = 'ROLL' | 'MOVE' | 'FINISHED';

export type MatchStatus = 'playing' | 'finished';

export interface TokenState {
  readonly id: number; // 0..3
  readonly step: number; // -1 = home, 0..50 = main track, 51..55 = home column, 56 = finished
}

export interface PlayerState {
  readonly seat: SeatColor;
  readonly tokens: readonly [TokenState, TokenState, TokenState, TokenState];
  readonly points: number;
  readonly cardPoints: number;
  readonly doubleRewardActive: boolean;
  readonly surpriseChallengeTurnsRemaining: number;
  readonly hasLeft: boolean;
}

export interface PlayerRanking {
  readonly seat: SeatColor;
  readonly rank: number; // 1..4
  readonly finishedTokens: number;
  readonly totalDistance: number;
  readonly points: number;
}

export interface GameState {
  readonly matchId: string;
  readonly version: number;
  readonly status: MatchStatus;
  readonly phase: TurnPhase;
  readonly currentTurn: SeatColor;
  readonly consecutiveSixes: number;
  readonly lastRoll: number | null;
  readonly legalMoves: readonly number[];
  readonly winner: SeatColor | null;
  readonly rankings: readonly PlayerRanking[];
  readonly players: Readonly<Record<SeatColor, PlayerState>>;
  readonly eventSeq: number;
}

export type ScoreReason =
  | 'win'
  | 'token_finished'
  | 'capture'
  | 'card_bonus'
  | 'double_reward_bonus'
  | 'surprise_challenge'
  | 'match_completed';

export interface ScoreAward {
  readonly idempotencyKey: string;
  readonly seat: SeatColor;
  readonly points: number;
  readonly reason: ScoreReason;
}

export type TurnChangeReason =
  | 'next'
  | 'extra_roll'
  | 'no_legal_move'
  | 'third_six';

export type GameEvent =
  | {
      readonly type: 'rolled';
      readonly seq: number;
      readonly seat: SeatColor;
      readonly roll: number;
      readonly cancelledThirdSix: boolean;
    }
  | {
      readonly type: 'moved';
      readonly seq: number;
      readonly seat: SeatColor;
      readonly tokenId: number;
      readonly fromStep: number;
      readonly toStep: number;
      readonly trackIndex: number | null;
      readonly autoPlayed: boolean;
    }
  | {
      readonly type: 'captured';
      readonly seq: number;
      readonly bySeat: SeatColor;
      readonly victimSeat: SeatColor;
      readonly victimTokenId: number;
      readonly trackIndex: number;
    }
  | {
      readonly type: 'card';
      readonly seq: number;
      readonly seat: SeatColor;
      readonly card: CardType;
      readonly trackIndex: number;
      readonly pointsAwarded: number;
    }
  | {
      readonly type: 'scored';
      readonly seq: number;
      readonly award: ScoreAward;
    }
  | {
      readonly type: 'turn';
      readonly seq: number;
      readonly nextSeat: SeatColor;
      readonly reason: TurnChangeReason;
    }
  | {
      readonly type: 'finished';
      readonly seq: number;
      readonly winner: SeatColor;
      readonly rankings: readonly PlayerRanking[];
    };

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export interface RngProvider {
  /** Returns an integer in [1, 6]. */
  rollDice(): number;
  /** Returns one of the CardType values. */
  pickCard(): CardType;
}
