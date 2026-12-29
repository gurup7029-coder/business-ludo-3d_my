import { useState } from 'react';
import { ArrowLeft, Gift, Award, Flame, LogOut } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { soundManager } from '../lib/audio';

export function ProfileScreen() {
  const { language, profile, setScreen, claimDailyReward, signOut } = useGameStore();
  const t = TRANSLATIONS[language];
  const [dailyStatus, setDailyStatus] = useState<string | null>(null);

  if (!profile) return null;

  const handleDaily = async () => {
    soundManager.play('click');
    const res = await claimDailyReward();
    if (res.ok) {
      soundManager.play('card');
      setDailyStatus('+10 pts claimed!');
    } else {
      setDailyStatus(t.dailyClaimed);
    }
  };

  return (
    <div className="flex h-full w-full flex-col gap-5 bg-gradient-to-b from-slate-900 to-slate-950 p-6 safe-top safe-bottom overflow-y-auto">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setScreen('welcome')}
          className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Home
        </button>
        <h2 className="text-lg font-black text-white">{t.profile}</h2>
        <div className="w-16" />
      </div>

      <div className="rounded-3xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur-xl">
        <h3 className="text-2xl font-black text-white">{profile.display_name}</h3>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-slate-900/60 p-3">
            <p className="text-xs text-slate-400">{t.points}</p>
            <p className="text-xl font-black text-amber-300">{profile.total_points}</p>
          </div>
          <div className="rounded-2xl bg-slate-900/60 p-3">
            <p className="text-xs text-slate-400">{t.wins}</p>
            <p className="text-xl font-black text-emerald-300">{profile.wins}</p>
          </div>
          <div className="rounded-2xl bg-slate-900/60 p-3">
            <p className="text-xs text-slate-400">{t.streak}</p>
            <p className="flex items-center justify-center gap-1 text-xl font-black text-orange-300">
              <Flame className="h-4 w-4" /> {profile.win_streak}
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={() => void handleDaily()}
        className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-4 text-base font-black text-slate-950 shadow-lg active:scale-95"
      >
        <Gift className="h-5 w-5" />
        {dailyStatus ?? t.dailyReward}
      </button>

      <div className="rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl">
        <h4 className="mb-3 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-300">
          <Award className="h-4 w-4 text-amber-300" />
          {t.achievements}
        </h4>
        <div className="flex flex-col gap-2">
          {[
            { id: 'first_capture', label: 'First Capture' },
            { id: 'first_win', label: 'First Victory' },
            { id: 'three_win_streak', label: '3-Win Streak' },
          ].map((ach) => {
            const unlocked = profile.achievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm font-bold ${
                  unlocked
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                    : 'bg-white/5 text-slate-400'
                }`}
              >
                <span>{ach.label}</span>
                <span>{unlocked ? '✅' : '🔒'}</span>
              </div>
            );
          })}
        </div>
      </div>

      <button
        onClick={() => void signOut()}
        className="flex items-center justify-center gap-2 rounded-2xl border border-red-400/30 bg-red-500/15 py-3.5 text-sm font-bold text-red-200 active:scale-95"
      >
        <LogOut className="h-4 w-4" />
        Sign Out
      </button>
    </div>
  );
}
