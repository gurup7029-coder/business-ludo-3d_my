import { Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { TRANSLATIONS } from '../i18n/translations';

export function MatchResultScreen() {
  const { language, gameState, room, leaveRoom } = useGameStore();
  const t = TRANSLATIONS[language];

  if (!gameState || !room) return null;

  return (
    <div className="flex h-full w-full flex-col justify-between bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-950 p-6 safe-top safe-bottom">
      <div className="mt-4 flex flex-col items-center text-center">
        <div className="mb-3 rounded-full bg-amber-400/20 p-4 border border-amber-400/40">
          <Trophy className="h-12 w-12 text-amber-300" />
        </div>
        <h2 className="text-3xl font-black text-white">
          {gameState.winner ? `${t.seats[gameState.winner]} Wins!` : 'Match Finished'}
        </h2>
      </div>

      <div className="my-auto flex flex-col gap-3">
        {gameState.rankings.map((r) => {
          const rp = room.players.find((p) => p.seat === r.seat);
          return (
            <div
              key={r.seat}
              className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 backdrop-blur-md"
            >
              <div className="flex items-center gap-3">
                <span className="text-lg font-black text-amber-300">#{r.rank}</span>
                <div>
                  <p className="font-bold text-white">
                    {rp?.display_name ?? t.seats[r.seat]}
                  </p>
                  <p className="text-xs text-slate-300">
                    {r.finishedTokens}/4 finished • {r.totalDistance} dist
                  </p>
                </div>
              </div>
              <span className="text-base font-black text-emerald-300">
                +{r.points} pts
              </span>
            </div>
          );
        })}
      </div>

      <button
        onClick={() => void leaveRoom()}
        className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 py-4 text-lg font-black text-slate-950 shadow-xl"
      >
        {t.playAgain}
      </button>
    </div>
  );
}
