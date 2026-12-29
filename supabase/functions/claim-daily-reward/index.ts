import { corsHeaders, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUser, getServiceClient } from '../_shared/supabase.ts';

function getTodayIST(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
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
    const todayIST = getTodayIST();
    const key = `daily:${user.id}:${todayIST}`;

    const { error: ledgerErr } = await admin.from('score_ledger').insert({
      idempotency_key: key,
      player_id: user.id,
      match_id: null,
      points: 10,
      reason: 'daily_reward',
    });

    if (ledgerErr) {
      return jsonResponse(
        { ok: false, error: 'ALREADY_CLAIMED_TODAY', dateIst: todayIST },
        409,
      );
    }

    const { data: prof } = await admin
      .from('profiles')
      .select('total_points')
      .eq('id', user.id)
      .single();

    if (prof) {
      await admin
        .from('profiles')
        .update({
          total_points: prof.total_points + 10,
          last_daily_reward_ist: todayIST,
        })
        .eq('id', user.id);
    }

    return jsonResponse({ ok: true, points: 10, dateIst: todayIST });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});
