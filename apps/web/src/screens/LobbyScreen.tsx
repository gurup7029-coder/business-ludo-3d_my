import { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Check, Share2, Play, LogOut } from 'lucide-react';
import { SEATS, type SeatColor } from '@business-ludo/game-rules';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { soundManager } from '../lib/audio';

const SEAT_BADGE: Record<SeatColor, string> = {
  red: 'border-red-400 bg-red-500/20',
  blue: 'border-blue-400 bg-blue-500/20',
  green: 'border-green-400 bg-green-500/20',
  yellow: 'border-yellow-400 bg-yellow-400/20',
};

const AVATAR_EMOJI: Record<string, string> = {
  lion: '🦁',
  robot: '🤖',
  dino: '🦖',
  panda: '🐼',
};

export function LobbyScreen() {
  const {
    language,
    room,
    profile,
    toggleReady,
    startMatch,
    leaveRoom,
    actionInFlight,
    errorMsg,
  } = useGameStore();
  const t = TRANSLATIONS[language];
  const [copied, setCopied] = useState(false);

  if (!room || !profile) return null;

  const isHost = room.host_id === profile.id;
  const me = room.players.find((p) => p.player_id === profile.id);
  const allFourReady =
    room.players.length === 4 && room.players.every((p) => p.is_ready);

  const joinUrl = `${window.location.origin}?room=${room.code}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `Join my Business Ludo 3D match! Room Code: ${room.code}\n${joinUrl}`,
  )}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between bg-gradient-to-b from-slate-900 to-slate-950 p-5 safe-top safe-bottom">
      <div className="flex items-center justify-between">
        <button
          onClick={() => void leaveRoom()}
          className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-slate-200"
        >
          <LogOut className="h-4 w-4" />
          {t.leaveRoom}
        </button>
        <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3.5 py-2 backdrop-blur-md">
          <span className="text-xs text-slate-300">ROOM</span>
          <span className="text-lg font-black tracking-widest text-amber-300">
            {room.code}
          </span>
          <button onClick={() => void handleCopy()} className="text-slate-200">
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <div className="my-auto flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          {SEATS.map((seat) => {
            const p = room.players.find((pl) => pl.seat === seat);
            return (
              <div
                key={seat}
                className={`flex flex-col justify-between rounded-2xl border-2 p-4 min-h-[120px] backdrop-blur-md ${
                  p ? SEAT_BADGE[seat] : 'border-white/10 bg-white/5 border-dashed'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-white/80">
                    {t.seats[seat]}
                  </span>
                  {p && (
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        p.is_online ? 'bg-emerald-400' : 'bg-slate-400'
                      }`}
                    />
                  )}
                </div>

                {p ? (
                  <>
                    <div className="my-2 flex items-center gap-2">
                      <span className="text-2xl">{AVATAR_EMOJI[p.avatar_id] ?? '🎲'}</span>
                      <span className="truncate font-bold text-white">
                        {p.display_name}
                      </span>
                    </div>
                    <span
                      className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        p.is_ready
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-white/15 text-slate-200'
                      }`}
                    >
                      {p.is_ready ? t.ready : '...'}
                    </span>
                  </>
                ) : (
                  <p className="my-auto text-center text-xs text-slate-400">
                    Waiting...
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 py-3 text-sm font-bold text-emerald-200"
        >
          <Share2 className="h-4 w-4" />
          {t.shareWhatsApp}
        </a>

        {errorMsg && (
          <div className="rounded-xl bg-red-500/20 px-4 py-2 text-center text-xs text-red-200">
            {errorMsg}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <motion.button
          whileTap={{ scale: 0.96 }}
          disabled={actionInFlight}
          onClick={() => {
            soundManager.play('click');
            void toggleReady();
          }}
          className={`w-full rounded-2xl py-4 text-base font-black shadow-lg ${
            me?.is_ready
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-white/15 text-white border border-white/20'
          }`}
        >
          {me?.is_ready ? t.ready : t.notReady}
        </motion.button>

        {isHost ? (
          <motion.button
            whileTap={{ scale: 0.96 }}
            disabled={!allFourReady || actionInFlight}
            onClick={() => {
              soundManager.play('click');
              void startMatch();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-4 text-lg font-black text-slate-950 shadow-xl disabled:opacity-40"
          >
            <Play className="h-5 w-5" />
            {t.startMatch}
          </motion.button>
        ) : (
          <p className="text-center text-xs text-slate-400">{t.onlyHostStarts}</p>
        )}
      </div>
    </div>
  );
}
