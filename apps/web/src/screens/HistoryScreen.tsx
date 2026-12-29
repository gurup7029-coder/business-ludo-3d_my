import { useEffect, useState } from 'react';
import { ArrowLeft, History } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { supabase } from '../lib/supabase';

interface LedgerRow {
  id: string;
  points: number;
  reason: string;
  created_at: string;
}

export function HistoryScreen() {
  const { language, profile, setScreen } = useGameStore();
  const t = TRANSLATIONS[language];
  const [rows, setRows] = useState<LedgerRow[]>([]);

  useEffect(() => {
    if (!supabase || !profile) return;
    void supabase
      .from('score_ledger')
      .select('id, points, reason, created_at')
      .eq('player_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (data) setRows(data as LedgerRow[]);
      });
  }, [profile]);

  return (
    <div className="flex h-full w-full flex-col gap-4 bg-gradient-to-b from-slate-900 to-slate-950 p-6 safe-top safe-bottom">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setScreen('welcome')}
          className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Home
        </button>
        <h2 className="flex items-center gap-2 text-lg font-black text-white">
          <History className="h-5 w-5 text-emerald-300" />
          {t.history}
        </h2>
        <div className="w-16" />
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col gap-2">
        {rows.length === 0 ? (
          <p className="mt-10 text-center text-sm text-slate-400">
            No score history yet. Play a match!
          </p>
        ) : (
          rows.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-md"
            >
              <div>
                <p className="text-sm font-bold capitalize text-white">
                  {r.reason.replace(/_/g, ' ')}
                </p>
                <p className="text-xs text-slate-400">
                  {new Date(r.created_at).toLocaleString()}
                </p>
              </div>
              <span className="text-base font-black text-emerald-300">
                +{r.points} pts
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
