import { createInitialGameState } from '@business-ludo/game-rules';
import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUser, getServiceClient } from '../_shared/supabase.ts';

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
    const roomId = typeof body.roomId === 'string' ? body.roomId : '';
    if (!roomId) {
      return jsonResponse({ error: 'MISSING_ROOM_ID' }, 400);
    }

    const admin = getServiceClient();

    const { data: room, error: roomErr } = await admin
      .from('rooms')
      .select('*')
      .eq('id', roomId)
      .single();

    if (roomErr || !room) {
      return jsonResponse({ error: 'ROOM_NOT_FOUND' }, 404);
    }
    if (room.host_id !== user.id) {
      return jsonResponse({ error: 'ONLY_HOST_CAN_START' }, 403);
    }
    if (room.status !== 'lobby') {
      return jsonResponse({ error: 'MATCH_ALREADY_STARTED' }, 409);
    }

    const { data: players, error: playersErr } = await admin
      .from('room_players')
      .select('*')
      .eq('room_id', roomId);

    if (playersErr || !players || players.length !== 4) {
      return jsonResponse({ error: 'NEED_4_PLAYERS' }, 400);
    }
    if (!players.every((p) => p.is_ready)) {
      return jsonResponse({ error: 'ALL_PLAYERS_MUST_BE_READY' }, 400);
    }

    const matchId = crypto.randomUUID();
    const initialState = createInitialGameState(matchId, 'red');

    const { error: matchErr } = await admin.from('matches').insert({
      id: matchId,
      room_id: roomId,
      state: initialState,
      version: initialState.version,
      status: 'playing',
      turn_started_at: new Date().toISOString(),
    });

    if (matchErr) {
      return jsonResponse({ error: matchErr.message }, 500);
    }

    await admin
      .from('rooms')
      .update({
        status: 'playing',
        last_activity_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      })
      .eq('id', roomId);

    return jsonResponse({ ok: true, matchId, state: initialState });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
