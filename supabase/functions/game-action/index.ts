import {
  CARD_TYPES,
  GameRuleError,
  TURN_TIMEOUT_SECONDS,
  applyMove,
  applyRoll,
  applyTimeout,
  type GameState,
  type RngProvider,
  type SeatColor,
} from '@business-ludo/game-rules';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUser, getServiceClient } from '../_shared/supabase.ts';

function cryptoRandomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    const val = buf[0]!;
    if (val < limit) {
      return val % maxExclusive;
    }
  }
}

const serverRng: RngProvider = {
  rollDice: () => cryptoRandomInt(6) + 1,
  pickCard: () => CARD_TYPES[cryptoRandomInt(CARD_TYPES.length)]!,
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return jsonResponse({ error: 'UNAUTHORIZED' }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const matchId = typeof body.matchId === 'string' ? body.matchId : '';
    const action = body.action as 'roll' | 'move' | 'timeout';
    const expectedVersion =
      typeof body.expectedVersion === 'number' ? body.expectedVersion : -1;
    const tokenId = typeof body.tokenId === 'number' ? body.tokenId : -1;

    if (!matchId || !['roll', 'move', 'timeout'].includes(action)) {
      return jsonResponse({ error: 'INVALID_REQUEST' }, 400);
    }

    const admin = getServiceClient();

    const { data: match, error: matchErr } = await admin
      .from('matches')
      .select('*')
      .eq('id', matchId)
      .single();

    if (matchErr || !match) {
      return jsonResponse({ error: 'MATCH_NOT_FOUND' }, 404);
    }

    if (match.version !== expectedVersion) {
      return jsonResponse(
        {
          error: 'STALE_VERSION',
          currentVersion: match.version,
          state: match.state,
        },
        409,
      );
    }

    const { data: roomPlayers } = await admin
      .from('room_players')
      .select('player_id, seat')
      .eq('room_id', match.room_id);

    const callerSeat = roomPlayers?.find((p) => p.player_id === user.id)?.seat as
      | SeatColor
      | undefined;

    if (!callerSeat) {
      return jsonResponse({ error: 'NOT_A_ROOM_MEMBER' }, 403);
    }

    const currentState = match.state as GameState;

    let result;
    try {
      if (action === 'roll') {
        const roll = serverRng.rollDice();
        result = applyRoll(currentState, callerSeat, roll, serverRng);
      } else if (action === 'move') {
        result = applyMove(currentState, callerSeat, tokenId, serverRng);
      } else {
        // Timeout can be triggered by any room member once turn_started_at + 20s has elapsed
        const elapsedMs =
          Date.now() - new Date(match.turn_started_at).getTime();
        if (elapsedMs < TURN_TIMEOUT_SECONDS * 1000) {
          return jsonResponse({ error: 'TIMEOUT_NOT_ELAPSED' }, 400);
        }
        result = applyTimeout(currentState, serverRng);
      }
    } catch (err) {
      if (err instanceof GameRuleError) {
        return jsonResponse({ error: err.message }, 400);
      }
      throw err;
    }

    const nextState = result.state;
    const nowIso = new Date().toISOString();

    const { data: updated, error: updateErr } = await admin
      .from('matches')
      .update({
        state: nextState,
        version: nextState.version,
        status: nextState.status,
        winner_seat: nextState.winner,
        turn_started_at: nowIso,
        updated_at: nowIso,
      })
      .eq('id', matchId)
      .eq('version', expectedVersion)
      .select('id')
      .single();

    if (updateErr || !updated) {
      return jsonResponse({ error: 'CONCURRENT_UPDATE' }, 409);
    }

    // Persist match_events
    if (result.events.length > 0) {
      await admin.from('match_events').insert(
        result.events.map((ev) => ({
          match_id: matchId,
          version: nextState.version,
          seq: ev.seq,
          event_type: ev.type,
          payload: ev,
        })),
      );
    }

    // Persist idempotent score_ledger entries
    const seatToPlayerId = new Map<string, string>();
    for (const rp of roomPlayers ?? []) {
      seatToPlayerId.set(rp.seat, rp.player_id);
    }

    const scoreEvents = result.events.filter((e) => e.type === 'scored');
    for (const ev of scoreEvents) {
      const playerId = seatToPlayerId.get(ev.award.seat);
      if (!playerId) continue;

      const { error: ledgerErr } = await admin.from('score_ledger').insert({
        idempotency_key: ev.award.idempotencyKey,
        player_id: playerId,
        match_id: matchId,
        points: ev.award.points,
        reason: ev.award.reason,
      });

      if (!ledgerErr) {
        const { data: prof } = await admin
          .from('profiles')
          .select('total_points, achievements')
          .eq('id', playerId)
          .single();

        if (prof) {
          const achievements = Array.isArray(prof.achievements)
            ? [...prof.achievements]
            : [];
          if (
            ev.award.reason === 'capture' &&
            !achievements.includes('first_capture')
          ) {
            achievements.push('first_capture');
          }

          await admin
            .from('profiles')
            .update({
              total_points: prof.total_points + ev.award.points,
              achievements,
            })
            .eq('id', playerId);
        }
      }
    }

    // Update win streaks & room status if finished
    if (nextState.status === 'finished') {
      await admin
        .from('rooms')
        .update({ status: 'finished', last_activity_at: nowIso })
        .eq('id', match.room_id);

      for (const rp of roomPlayers ?? []) {
        const { data: prof } = await admin
          .from('profiles')
          .select('wins, matches_played, win_streak, best_streak, achievements')
          .eq('id', rp.player_id)
          .single();

        if (!prof) continue;

        const isWinner = rp.seat === nextState.winner;
        const newStreak = isWinner ? prof.win_streak + 1 : 0;
        const newBest = Math.max(prof.best_streak, newStreak);
        const achievements = Array.isArray(prof.achievements)
          ? [...prof.achievements]
          : [];

        if (isWinner && !achievements.includes('first_win')) {
          achievements.push('first_win');
        }
        if (newStreak >= 3 && !achievements.includes('three_win_streak')) {
          achievements.push('three_win_streak');
        }

        await admin
          .from('profiles')
          .update({
            wins: prof.wins + (isWinner ? 1 : 0),
            matches_played: prof.matches_played + 1,
            win_streak: newStreak,
            best_streak: newBest,
            achievements,
          })
          .eq('id', rp.player_id);
      }
    } else {
      await admin
        .from('rooms')
        .update({
          last_activity_at: nowIso,
          expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
        })
        .eq('id', match.room_id);
    }

    return jsonResponse({
      ok: true,
      version: nextState.version,
      state: nextState,
      events: result.events,
    });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
