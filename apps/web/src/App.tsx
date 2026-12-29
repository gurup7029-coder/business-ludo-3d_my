import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore, type ScreenName } from './store/useGameStore';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { CreateJoinScreen } from './screens/CreateJoinScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { GameScreen } from './screens/GameScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { LeaderboardScreen } from './screens/LeaderboardScreen';
import { MatchResultScreen } from './screens/MatchResultScreen';
import { HistoryScreen } from './screens/HistoryScreen';

const PUBLIC_SCREENS = new Set<ScreenName>(['welcome', 'login']);

export function App() {
  const screen = useGameStore((s) => s.screen);
  const profile = useGameStore((s) => s.profile);
  const setScreen = useGameStore((s) => s.setScreen);
  const initSession = useGameStore((s) => s.initSession);

  useEffect(() => {
    void initSession();
  }, [initSession]);

  // Protected route guard: redirect unauthenticated users to Guest Login
  const isProtected = !PUBLIC_SCREENS.has(screen);
  useEffect(() => {
    if (isProtected && !profile) {
      setScreen('login');
    }
  }, [isProtected, profile, setScreen]);

  const activeScreen: ScreenName = isProtected && !profile ? 'login' : screen;

  return (
    <div className="mx-auto h-full w-full max-w-md overflow-hidden bg-slate-950 shadow-2xl">
      <AnimatePresence mode="wait">
        <motion.div
          key={activeScreen}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="h-full w-full"
        >
          {activeScreen === 'welcome' && <WelcomeScreen />}
          {activeScreen === 'login' && <LoginScreen />}
          {activeScreen === 'create' && <CreateJoinScreen mode="create" />}
          {activeScreen === 'join' && <CreateJoinScreen mode="join" />}
          {activeScreen === 'lobby' && <LobbyScreen />}
          {activeScreen === 'game' && <GameScreen />}
          {activeScreen === 'profile' && <ProfileScreen />}
          {activeScreen === 'leaderboard' && <LeaderboardScreen />}
          {activeScreen === 'result' && <MatchResultScreen />}
          {activeScreen === 'history' && <HistoryScreen />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default App;
