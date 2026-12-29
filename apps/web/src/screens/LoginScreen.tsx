import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { useGameStore, type AvatarId } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { soundManager } from '../lib/audio';

const AVATARS: { id: AvatarId; emoji: string; label: string; bg: string }[] = [
  { id: 'lion', emoji: '🦁', label: 'Lion', bg: 'bg-red-500/25 border-red-400' },
  { id: 'robot', emoji: '🤖', label: 'Robot', bg: 'bg-blue-500/25 border-blue-400' },
  { id: 'dino', emoji: '🦖', label: 'Dino', bg: 'bg-green-500/25 border-green-400' },
  { id: 'panda', emoji: '🐼', label: 'Panda', bg: 'bg-yellow-400/25 border-yellow-400' },
];

export function LoginScreen() {
  const { language, setScreen, signInAsGuest, actionInFlight, errorMsg, profile } =
    useGameStore();
  const t = TRANSLATIONS[language];

  const [name, setName] = useState(profile?.display_name ?? '');
  const [avatar, setAvatar] = useState<AvatarId>(profile?.avatar_id ?? 'lion');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.play('click');
    await signInAsGuest(name, avatar);
  };

  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-slate-900 to-slate-950 p-6 safe-top safe-bottom">
      <button
        onClick={() => setScreen('welcome')}
        className="flex w-fit items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <form onSubmit={handleSubmit} className="my-auto flex flex-col gap-5">
        <h2 className="text-3xl font-black text-white">{t.guestLogin}</h2>

        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-slate-300">{t.enterName}</span>
          <input
            type="text"
            maxLength={18}
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Arjun"
            className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 text-lg font-semibold text-white placeholder-slate-400 outline-none focus:border-amber-400"
          />
        </label>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-slate-300">{t.chooseAvatar}</span>
          <div className="grid grid-cols-4 gap-2.5">
            {AVATARS.map((av) => (
              <button
                type="button"
                key={av.id}
                onClick={() => {
                  soundManager.play('click');
                  setAvatar(av.id);
                }}
                className={`flex flex-col items-center gap-1 rounded-2xl border-2 py-3 transition ${
                  avatar === av.id
                    ? av.bg
                    : 'border-white/10 bg-white/5 opacity-70'
                }`}
              >
                <span className="text-3xl">{av.emoji}</span>
                <span className="text-xs font-bold text-white">{av.label}</span>
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-500/20 border border-red-400/40 px-4 py-2.5 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        <motion.button
          whileTap={{ scale: 0.96 }}
          disabled={actionInFlight}
          type="submit"
          className="mt-2 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-4 text-lg font-black text-slate-950 shadow-lg disabled:opacity-50"
        >
          {t.continue}
        </motion.button>
      </form>
    </div>
  );
}
