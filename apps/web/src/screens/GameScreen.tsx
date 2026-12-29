import { Suspense, lazy, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Camera,
  Volume2,
  VolumeX,
  Music,
  Settings,
  WifiOff,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { SEATS, TURN_TIMEOUT_SECONDS, type SeatColor } from '@business-ludo/game-rules';
import { useGameStore, type QualitySetting } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';
import { soundManager } from '../lib/audio';

const GameCanvas3D = lazy(() =>
  import('../three/GameCanvas3D').then((m) => ({ default: m.GameCanvas3D })),
);

const SEAT_PILL: Record<SeatColor, string> = {
  red: 'border-red-400 bg-red-500/25',
  blue: 'border-blue-400 bg-blue-500/25',
  green: 'border-green-400 bg-green-500/25',
  yellow: 'border-yellow-400 bg-yellow-400/25',
};

export function GameScreen() {
  const {
    language,
    room,
    gameState,
    turnStartedAt,
    diceRolling,
    actionInFlight,
    connectionStatus,
    topView,
    setTopView,
    musicMuted,
    sfxMuted,
    toggleMusicMute,
    toggleSfxMute,
    quality,
    resolvedQuality,
    setQuality,
    activeCardPopup,
    dismissCardPopup,
    sendRoll,
    sendMove,
    sendTimeout,
    leaveRoom,
  } = useGameStore();

  const t = TRANSLATIONS[language];
  const [secondsLeft, setSecondsLeft] = useState(TURN_TIMEOUT_SECONDS);
  const [showSettings, setShowSettings] = useState(false);

  // 20-second turn timer countdown + server timeout trigger
  useEffect(() => {
    if (!gameState || gameState.status !== 'playing') return;

    const startMs = turnStartedAt ? new Date(turnStartedAt).getTime() : Date.now();
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startMs) / 1000);
      const rem = Math.max(0, TURN_TIMEOUT_SECONDS - elapsed);
      setSecondsLeft(rem);
      if (rem === 0 && !actionInFlight) {
        void sendTimeout();
      }
    }, 500);

    return () => clearInterval(interval);
  }, [gameState?.version, gameState?.status, turnStartedAt, actionInFlight, sendTimeout]);

  if (!gameState || !room) return null;

  const mySeat = room.mySeat;
  const isMyTurn = gameState.currentTurn === mySeat;
  const canRoll =
    gameState.status === 'playing' &&
    gameState.phase === 'ROLL' &&
    isMyTurn &&
    !actionInFlight;

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-950 select-none">
      {/* Lazy-loaded 3D Tabletop Canvas */}
      <Suspense
        fallback={
          <div className="flex h-full w-full flex-col items-center justify-center bg-slate-950 gap-3">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 1.2, ease: 'linear' }}
              className="h-12 w-12 rounded-2xl border-4 border-amber-400 border-t-transparent"
            />
            <p className="text-sm font-bold text-amber-300">Loading 3D Board...</p>
          </div>
        }
      >
        <GameCanvas3D
          gameState={gameState}
          mySeat={mySeat}
          diceRolling={diceRolling}
          onRoll={() => void sendRoll()}
          onSelectToken={(id) => void sendMove(id)}
        />
      </Suspense>

      {/* Top HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 p-3 safe-top">
        {connectionStatus !== 'connected' && (
          <div className="pointer-events-auto flex items-center justify-center gap-2 rounded-xl bg-amber-500/90 px-3 py-1.5 text-xs font-bold text-slate-950 shadow">
            <WifiOff className="h-4 w-4" />
            {connectionStatus === 'reconnecting' ? t.reconnecting : t.connectionLost}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => setTopView(!topView)}
              className="flex items-center gap-1 rounded-xl bg-slate-900/75 px-3 py-2 text-xs font-bold text-white backdrop-blur-md border border-white/15"
            >
              <Camera className="h-4 w-4 text-sky-300" />
              {topView ? t.followCam : t.topView}
            </button>
            <button
              onClick={toggleSfxMute}
              aria-label="Toggle SFX"
              className="rounded-xl bg-slate-900/75 p-2 text-white backdrop-blur-md border border-white/15"
            >
              {sfxMuted ? <VolumeX className="h-4 w-4 text-red-400" /> : <Volume2 className="h-4 w-4 text-emerald-400" />}
            </button>
            <button
              onClick={toggleMusicMute}
              aria-label="Toggle Music"
              className="rounded-xl bg-slate-900/75 p-2 text-white backdrop-blur-md border border-white/15"
            >
              <Music className={`h-4 w-4 ${musicMuted ? 'text-red-400' : 'text-amber-300'}`} />
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <div className="rounded-xl bg-slate-900/80 px-3 py-1.5 text-xs font-black text-amber-300 border border-white/15">
              ⏱ {secondsLeft}{t.turnTimer}
            </div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="rounded-xl bg-slate-900/75 p-2 text-white backdrop-blur-md border border-white/15"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              onClick={() => void leaveRoom()}
              className="rounded-xl bg-slate-900/75 p-2 text-red-300 backdrop-blur-md border border-white/15"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 4 Player Score Pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {SEATS.map((seat) => {
            const rp = room.players.find((p) => p.seat === seat);
            const ps = gameState.players[seat];
            const isActive = gameState.currentTurn === seat;
            return (
              <div
                key={seat}
                className={`rounded-xl border px-2 py-1.5 backdrop-blur-md transition ${
                  SEAT_PILL[seat]
                } ${isActive ? 'ring-2 ring-white scale-[1.03]' : 'opacity-80'}`}
              >
                <p className="truncate text-[10px] font-bold text-white">
                  {rp?.display_name ?? t.seats[seat]}
                </p>
                <p className="text-xs font-black text-amber-200">{ps.points} pts</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Graphics Quality Popover */}
      {showSettings && (
        <div className="absolute right-3 top-28 z-30 rounded-2xl border border-white/20 bg-slate-900/95 p-3 backdrop-blur-xl shadow-2xl">
          <p className="mb-2 text-xs font-bold text-slate-300">
            {t.quality.label} ({resolvedQuality})
          </p>
          <div className="flex gap-1.5">
            {(['auto', 'low', 'medium', 'high'] as QualitySetting[]).map((q) => (
              <button
                key={q}
                onClick={() => {
                  setQuality(q);
                  setShowSettings(false);
                }}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  quality === q ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                }`}
              >
                {t.quality[q]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Business Card Flip Popup */}
      <AnimatePresence>
        {activeCardPopup && (
          <motion.div
            initial={{ opacity: 0, scale: 0.7, rotateY: 90 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={dismissCardPopup}
            className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-6 backdrop-blur-sm"
          >
            <div className="w-full max-w-xs rounded-3xl border-2 border-purple-400 bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900 p-6 text-center shadow-2xl">
              <Sparkles className="mx-auto mb-2 h-9 w-9 text-amber-300" />
              <p className="text-xs font-bold uppercase tracking-widest text-purple-300">
                {t.seats[activeCardPopup.seat]}
              </p>
              <h3 className="mt-1 text-2xl font-black text-white">
                {t.cards[activeCardPopup.card].title}
              </h3>
              <p className="mt-2 text-sm text-slate-200">
                {t.cards[activeCardPopup.card].desc}
              </p>
              <p className="mt-4 text-xs text-slate-400">Tap to continue</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* One-Thumb Bottom Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-4 safe-bottom">
        {isMyTurn && gameState.phase === 'MOVE' && (
          <div className="rounded-full bg-slate-900/85 px-4 py-2 text-xs font-bold text-amber-300 border border-amber-400/40 backdrop-blur-md">
            {t.selectToken} (🎲 {gameState.lastRoll})
          </div>
        )}

        <motion.button
          whileTap={{ scale: 0.94 }}
          disabled={!canRoll}
          onClick={() => {
            soundManager.unlock();
            void sendRoll();
          }}
          className={`pointer-events-auto w-full max-w-xs rounded-2xl py-4 text-lg font-black shadow-2xl transition ${
            canRoll
              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
              : 'bg-slate-800/85 text-slate-400 border border-white/10'
          }`}
        >
          {diceRolling
            ? t.rolling
            : canRoll
              ? t.tapToRoll
              : `${t.seats[gameState.currentTurn]}...`}
        </motion.button>
      </div>
    </div>
  );
}
