import { getTrackIndex, type SeatColor } from '@business-ludo/game-rules';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

function rc(row: number, col: number, y = 0.2): Vec3 {
  return { x: col - 7, y, z: row - 7 };
}

// 52 main track squares in clockwise order (0..51)
export const MAIN_TRACK_COORDS: readonly Vec3[] = [
  // Red arm top (0..4)
  rc(6, 1), rc(6, 2), rc(6, 3), rc(6, 4), rc(6, 5),
  // Blue arm left (5..10)
  rc(5, 6), rc(4, 6), rc(3, 6), rc(2, 6), rc(1, 6), rc(0, 6),
  // Top edge (11..12)
  rc(0, 7), rc(0, 8),
  // Blue arm right (13..17)
  rc(1, 8), rc(2, 8), rc(3, 8), rc(4, 8), rc(5, 8),
  // Green arm top (18..23)
  rc(6, 9), rc(6, 10), rc(6, 11), rc(6, 12), rc(6, 13), rc(6, 14),
  // Right edge (24..25)
  rc(7, 14), rc(8, 14),
  // Green arm bottom (26..30)
  rc(8, 13), rc(8, 12), rc(8, 11), rc(8, 10), rc(8, 9),
  // Yellow arm right (31..36)
  rc(9, 8), rc(10, 8), rc(11, 8), rc(12, 8), rc(13, 8), rc(14, 8),
  // Bottom edge (37..38)
  rc(14, 7), rc(14, 6),
  // Yellow arm left (39..43)
  rc(13, 6), rc(12, 6), rc(11, 6), rc(10, 6), rc(9, 6),
  // Red arm bottom (44..49)
  rc(8, 5), rc(8, 4), rc(8, 3), rc(8, 2), rc(8, 1), rc(8, 0),
  // Left edge (50..51)
  rc(7, 0), rc(6, 0),
];

export const HOME_COLUMN_COORDS: Readonly<Record<SeatColor, readonly Vec3[]>> = {
  red: [rc(7, 1), rc(7, 2), rc(7, 3), rc(7, 4), rc(7, 5)],
  blue: [rc(1, 7), rc(2, 7), rc(3, 7), rc(4, 7), rc(5, 7)],
  green: [rc(7, 13), rc(7, 12), rc(7, 11), rc(7, 10), rc(7, 9)],
  yellow: [rc(13, 7), rc(12, 7), rc(11, 7), rc(10, 7), rc(9, 7)],
};

export const FINISH_COORDS: Readonly<Record<SeatColor, Vec3>> = {
  red: rc(7, 6.2, 0.25),
  blue: rc(6.2, 7, 0.25),
  green: rc(7, 7.8, 0.25),
  yellow: rc(7.8, 7, 0.25),
};

export const YARD_COORDS: Readonly<Record<SeatColor, readonly Vec3[]>> = {
  red: [rc(1.5, 1.5, 0.36), rc(1.5, 3.5, 0.36), rc(3.5, 1.5, 0.36), rc(3.5, 3.5, 0.36)],
  blue: [rc(1.5, 10.5, 0.36), rc(1.5, 12.5, 0.36), rc(3.5, 10.5, 0.36), rc(3.5, 12.5, 0.36)],
  green: [rc(10.5, 10.5, 0.36), rc(10.5, 12.5, 0.36), rc(12.5, 10.5, 0.36), rc(12.5, 12.5, 0.36)],
  yellow: [rc(10.5, 1.5, 0.36), rc(10.5, 3.5, 0.36), rc(12.5, 1.5, 0.36), rc(12.5, 3.5, 0.36)],
};

export const SEAT_HEX: Readonly<Record<SeatColor, string>> = {
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  yellow: '#eab308',
};

export function getTokenWorldPos(
  seat: SeatColor,
  tokenId: number,
  step: number,
): Vec3 {
  if (step < 0) {
    return YARD_COORDS[seat][tokenId] ?? YARD_COORDS[seat][0]!;
  }
  if (step <= 50) {
    const idx = getTrackIndex(seat, step);
    if (idx !== null) {
      return MAIN_TRACK_COORDS[idx]!;
    }
  }
  if (step <= 55) {
    return HOME_COLUMN_COORDS[seat][step - 51]!;
  }
  return FINISH_COORDS[seat];
}
