import { motion } from 'framer-motion';
import { Trophy, User, History, Globe } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { isSupabaseConfigured } from '../lib/supabase';
import { soundManager } from '../lib/audio';

export function WelcomeScreen() {
  const { language, setLanguage, setScreen, profile } = useGameStore();
  const t = TRANSLATIONS[language];

  return (
    <div className="relative flex h-full w-full flex-col justify-between bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 p-6 safe-top safe-bottom">
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur-md">
          4P REAL-TIME 3D
        </span>
        <button
          onClick={() => {
            soundManager.play('click');
            setLanguage(language === 'en' ? 'ta' : 'en');
          }}
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-md active:scale-95"
        >
          <Globe className="h-4 w-4 text-amber-300" />
          {language === 'en' ? 'தமிழ்' : 'English'}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-auto flex flex-col items-center text-center"
      >
        <div className="mb-6 grid grid-cols-2 gap-2.5 rounded-3xl bg-white/10 p-4 shadow-2xl backdrop-blur-xl border border-white/15">
          <div className="h-14 w-14 rounded-2xl bg-red-500 shadow-lg shadow-red-500/40 flex items-center justify-center text-2xl">🦁</div>
          <div className="h-14 w-14 rounded-2xl bg-blue-500 shadow-lg shadow-blue-500/40 flex items-center justify-center text-2xl">🤖</div>
          <div className="h-14 w-14 rounded-2xl bg-yellow-400 shadow-lg shadow-yellow-400/40 flex items-center justify-center text-2xl">🐼</div>
          <div className="h-14 w-14 rounded-2xl bg-green-500 shadow-lg shadow-green-500/40 flex items-center justify-center text-2xl">🦖</div>
        </div>

        <h1 className="text-4xl font-black tracking-tight text-white drop-shadow-md">
          {t.appTitle}
        </h1>
        <p className="mt-2 max-w-xs text-sm text-slate-300">{t.subtitle}</p>

        {!isSupabaseConfigured && (
          <div className="mt-4 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs text-amber-200">
            {t.configMissing}
          </div>
        )}
      </motion.div>

      <div className="flex flex-col gap-3">
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => {
            soundManager.unlock();
            soundManager.play('click');
            setScreen(profile ? 'create' : 'login');
          }}
          className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-4 text-lg font-black text-slate-950 shadow-xl shadow-amber-500/25"
        >
          {t.playNow}
        </motion.button>

        {profile && (
          <div className="grid grid-cols-3 gap-2.5">
            <button
              onClick={() => {
                soundManager.play('click');
                setScreen('profile');
              }}
              className="flex flex-col items-center gap-1 rounded-2xl bg-white/10 py-3 text-xs font-semibold text-white backdrop-blur-md active:scale-95"
            >
              <User className="h-5 w-5 text-sky-300" />
              {t.profile}
            </button>
            <button
              onClick={() => {
                soundManager.play('click');
                setScreen('leaderboard');
              }}
              className="flex flex-col items-center gap-1 rounded-2xl bg-white/10 py-3 text-xs font-semibold text-white backdrop-blur-md active:scale-95"
            >
              <Trophy className="h-5 w-5 text-amber-300" />
              {t.leaderboard}
            </button>
            <button
              onClick={() => {
                soundManager.play('click');
                setScreen('history');
              }}
              className="flex flex-col items-center gap-1 rounded-2xl bg-white/10 py-3 text-xs font-semibold text-white backdrop-blur-md active:scale-95"
            >
              <History className="h-5 w-5 text-emerald-300" />
              {t.history}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
