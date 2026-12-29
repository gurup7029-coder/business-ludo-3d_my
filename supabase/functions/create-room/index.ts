import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUser, getServiceClient } from '../_shared/supabase.ts';

function generateRoomCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const num = 100000 + (bytes[0]! % 900000);
  return String(num);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return jsonResponse({ error: 'UNAUTHORIZED' }, 401);
    }

    const admin = getServiceClient();

    // Ensure profile exists
    await admin.from('profiles').upsert(
      { id: user.id },
      { onConflict: 'id', ignoreDuplicates: true },
    );

    let room: { id: string; code: string } | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateRoomCode();
      const { data, error } = await admin
        .from('rooms')
        .insert({
          code,
          host_id: user.id,
          status: 'lobby',
        })
        .select('id, code')
        .single();

      if (!error && data) {
        room = data;
        break;
      }
    }

    if (!room) {
      return jsonResponse({ error: 'FAILED_TO_CREATE_ROOM' }, 500);
    }

    const { error: playerError } = await admin.from('room_players').insert({
      room_id: room.id,
      player_id: user.id,
      seat: 'red',
      is_ready: false,
      is_online: true,
    });

    if (playerError) {
      return jsonResponse({ error: playerError.message }, 500);
    }

    return jsonResponse({ roomId: room.id, code: room.code, seat: 'red' });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
