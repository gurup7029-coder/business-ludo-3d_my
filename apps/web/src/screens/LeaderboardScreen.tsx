import { useEffect, useState } from 'react';
import { ArrowLeft, Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { supabase } from '../lib/supabase';

interface LeaderRow {
  id: string;
  display_name: string;
  total_points: number;
  wins: number;
  win_streak: number;
}

export function LeaderboardScreen() {
  const { language, setScreen } = useGameStore();
  const t = TRANSLATIONS[language];
  const [rows, setRows] = useState<LeaderRow[]>([]);

  useEffect(() => {
    if (!supabase) return;
    void supabase
      .from('profiles')
      .select('id, display_name, total_points, wins, win_streak')
      .order('total_points', { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (data) setRows(data as LeaderRow[]);
      });
  }, []);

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
          <Trophy className="h-5 w-5 text-amber-300" />
          {t.leaderboard}
        </h2>
        <div className="w-16" />
      </div>

      <div className="flex-1 overflow-y-auto flex flex-col gap-2">
        {rows.map((r, idx) => (
          <div
            key={r.id}
            className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur-md"
          >
            <div className="flex items-center gap-3">
              <span className="w-6 text-center text-sm font-black text-amber-300">
                #{idx + 1}
              </span>
              <div>
                <p className="font-bold text-white">{r.display_name}</p>
                <p className="text-xs text-slate-300">
                  {r.wins} wins • 🔥 {r.win_streak}
                </p>
              </div>
            </div>
            <span className="text-base font-black text-amber-300">
              {r.total_points} pts
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
