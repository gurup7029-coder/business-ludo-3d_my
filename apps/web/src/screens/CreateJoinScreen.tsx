import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, PlusCircle, LogIn } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { soundManager } from '../lib/audio';

export function CreateJoinScreen({ mode }: { mode: 'create' | 'join' }) {
  const {
    language,
    setScreen,
    createRoom,
    joinRoom,
    prefillRoomCode,
    actionInFlight,
    errorMsg,
    clearError,
  } = useGameStore();
  const t = TRANSLATIONS[language];

  const [code, setCode] = useState(prefillRoomCode);

  useEffect(() => {
    if (prefillRoomCode) setCode(prefillRoomCode);
  }, [prefillRoomCode]);

  const translatedError = errorMsg
    ? t.errors[errorMsg as keyof typeof t.errors] ?? errorMsg
    : null;

  return (
    <div className="flex h-full w-full flex-col bg-gradient-to-b from-slate-900 to-slate-950 p-6 safe-top safe-bottom">
      <div className="flex items-center justify-between">
        <button
          onClick={() => {
            clearError();
            setScreen('welcome');
          }}
          className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Home
        </button>

        <div className="flex gap-2">
          <button
            onClick={() => {
              clearError();
              setScreen('create');
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
              mode === 'create'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-white'
            }`}
          >
            {t.createRoom}
          </button>
          <button
            onClick={() => {
              clearError();
              setScreen('join');
            }}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold ${
              mode === 'join'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 text-white'
            }`}
          >
            {t.joinRoom}
          </button>
        </div>
      </div>

      <div className="my-auto flex flex-col gap-5 rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-xl">
        {mode === 'create' ? (
          <>
            <h2 className="text-2xl font-black text-white">{t.createRoom}</h2>
            <p className="text-sm text-slate-300">
              Create a private 4-player table and invite 3 friends on WhatsApp.
            </p>
            <motion.button
              whileTap={{ scale: 0.96 }}
              disabled={actionInFlight}
              onClick={() => {
                soundManager.play('click');
                void createRoom();
              }}
              className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 py-4 text-lg font-black text-slate-950 shadow-lg disabled:opacity-50"
            >
              <PlusCircle className="h-5 w-5" />
              {t.createRoom}
            </motion.button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              soundManager.play('click');
              void joinRoom(code);
            }}
            className="flex flex-col gap-4"
          >
            <h2 className="text-2xl font-black text-white">{t.joinRoom}</h2>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="rounded-2xl border border-white/20 bg-slate-900/70 px-4 py-4 text-center text-3xl font-black tracking-[0.35em] text-amber-300 outline-none focus:border-amber-400"
            />
            <motion.button
              whileTap={{ scale: 0.96 }}
              disabled={actionInFlight || code.length !== 6}
              type="submit"
              className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-blue-500 py-4 text-lg font-black text-slate-950 shadow-lg disabled:opacity-50"
            >
              <LogIn className="h-5 w-5" />
              {t.joinRoom}
            </motion.button>
          </form>
        )}

        {translatedError && (
          <div className="rounded-xl border border-red-400/40 bg-red-500/20 px-4 py-3 text-sm font-medium text-red-200">
            {translatedError}
          </div>
        )}
      </div>
    </div>
  );
}
