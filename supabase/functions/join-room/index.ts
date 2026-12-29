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
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    if (!/^\d{6}$/.test(code)) {
      return jsonResponse({ ok: false, error: 'INVALID_ROOM_CODE' }, 400);
    }

    const admin = getServiceClient();

    await admin.from('profiles').upsert(
      { id: user.id },
      { onConflict: 'id', ignoreDuplicates: true },
    );

    const { data, error } = await admin.rpc('join_room_atomic', {
      p_code: code,
      p_player_id: user.id,
    });

    if (error) {
      return jsonResponse({ ok: false, error: error.message }, 500);
    }

    if (!data?.ok) {
      const status =
        data?.error === 'ROOM_NOT_FOUND'
          ? 404
          : data?.error === 'ROOM_FULL' || data?.error === 'MATCH_ALREADY_STARTED'
            ? 409
            : 400;
      return jsonResponse(data, status);
    }

    return jsonResponse(data, 200);
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
