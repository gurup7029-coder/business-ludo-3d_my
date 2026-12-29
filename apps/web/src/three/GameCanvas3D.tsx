import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { GameState, SeatColor } from '@business-ludo/game-rules';
import { Board3D } from './Board3D';
import { Dice3D } from './Dice3D';
import { Tokens3D } from './Tokens3D';
import { Character3D, type CharacterMood } from './Characters3D';
import { Effects3D } from './Effects3D';
import { useGameStore } from '../store/useGameStore';

const SEAT_CAMERA_OFFSETS: Readonly<Record<SeatColor, [number, number, number]>> = {
  red: [-3.5, 16.5, 12],
  blue: [3.5, 16.5, 12],
  green: [3.5, 16.5, 14.5],
  yellow: [-3.5, 16.5, 14.5],
};

function CameraRig({
  activeSeat,
  topView,
}: {
  activeSeat: SeatColor;
  topView: boolean;
}) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(0, 18, 12));

  useFrame((_, delta) => {
    if (topView) {
      targetPos.current.set(0, 23, 0.01);
    } else {
      const [x, y, z] = SEAT_CAMERA_OFFSETS[activeSeat];
      targetPos.current.set(x, y, z);
    }
    camera.position.lerp(targetPos.current, Math.min(1, delta * 3.5));
    camera.lookAt(0, 0, 0);
  });

  return null;
}

function FpsAutoTuner() {
  const quality = useGameStore((s) => s.quality);
  const setResolvedQuality = useGameStore((s) => s.setResolvedQuality);
  const frames = useRef(0);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    if (quality !== 'auto') return;
    frames.current += 1;
    elapsed.current += delta;
    if (elapsed.current >= 2.5) {
      const fps = frames.current / elapsed.current;
      if (fps < 28) {
        setResolvedQuality('low');
      } else if (fps < 48) {
        setResolvedQuality('medium');
      } else {
        setResolvedQuality('high');
      }
      frames.current = 0;
      elapsed.current = 0;
    }
  });

  return null;
}

function getCharacterMood(
  seat: SeatColor,
  gameState: GameState,
  diceRolling: boolean,
): CharacterMood {
  if (gameState.status === 'finished') {
    return gameState.winner === seat ? 'victory' : 'lose';
  }
  if (gameState.currentTurn === seat) {
    if (diceRolling) return 'roll';
    if (gameState.phase === 'MOVE') return 'jump';
    return 'cheer';
  }
  return 'idle';
}

interface GameCanvas3DProps {
  gameState: GameState;
  mySeat?: SeatColor | undefined;
  diceRolling: boolean;
  onRoll: () => void;
  onSelectToken: (tokenId: number) => void;
}

export function GameCanvas3D({
  gameState,
  mySeat,
  diceRolling,
  onRoll,
  onSelectToken,
}: GameCanvas3DProps) {
  const topView = useGameStore((s) => s.topView);
  const resolvedQuality = useGameStore((s) => s.resolvedQuality);
  const [contextLost, setContextLost] = useState(false);

  const castShadows = resolvedQuality !== 'low';
  const enableBgMotion = resolvedQuality !== 'low';
  const canRoll =
    gameState.status === 'playing' &&
    gameState.phase === 'ROLL' &&
    gameState.currentTurn === mySeat &&
    !diceRolling;

  useEffect(() => {
    return () => setContextLost(false);
  }, []);

  if (contextLost) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 text-center p-6">
        <p className="text-lg font-semibold text-amber-300 mb-3">
          3D Graphics Context Reset
        </p>
        <button
          onClick={() => setContextLost(false)}
          className="rounded-xl bg-amber-400 px-5 py-2.5 font-bold text-slate-950"
        >
          Restore 3D Board
        </button>
      </div>
    );
  }

  return (
    <Canvas
      shadows={castShadows}
      dpr={[1, 1.5]} // Cap pixel ratio at 1.5 for mobile performance
      camera={{ position: [0, 17, 13], fov: 44, near: 0.5, far: 80 }}
      gl={{ antialias: resolvedQuality !== 'low', powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setContextLost(true);
        });
      }}
    >
      <color attach="background" args={['#0f172a']} />
      <ambientLight intensity={0.75} color="#fff7ed" />
      <directionalLight
        position={[10, 18, 10]}
        intensity={1.35}
        color="#fef3c7"
        castShadow={castShadows}
        shadow-mapSize-width={resolvedQuality === 'high' ? 1024 : 512}
        shadow-mapSize-height={resolvedQuality === 'high' ? 1024 : 512}
      />

      <CameraRig activeSeat={gameState.currentTurn} topView={topView} />
      <FpsAutoTuner />

      <Board3D castShadows={castShadows} />
      <Dice3D
        value={gameState.lastRoll}
        rolling={diceRolling}
        onClick={onRoll}
        canRoll={canRoll}
      />
      <Tokens3D
        gameState={gameState}
        mySeat={mySeat}
        onSelectToken={onSelectToken}
        castShadows={castShadows}
      />

      {/* 4 Corner 3D Characters */}
      <Character3D
        seat="red"
        mood={getCharacterMood('red', gameState, diceRolling)}
        position={[-8.8, 0, -8.8]}
        rotationY={Math.PI / 4}
      />
      <Character3D
        seat="blue"
        mood={getCharacterMood('blue', gameState, diceRolling)}
        position={[8.8, 0, -8.8]}
        rotationY={-Math.PI / 4}
      />
      <Character3D
        seat="green"
        mood={getCharacterMood('green', gameState, diceRolling)}
        position={[8.8, 0, 8.8]}
        rotationY={(-3 * Math.PI) / 4}
      />
      <Character3D
        seat="yellow"
        mood={getCharacterMood('yellow', gameState, diceRolling)}
        position={[-8.8, 0, 8.8]}
        rotationY={(3 * Math.PI) / 4}
      />

      <Effects3D
        celebrating={gameState.status === 'finished'}
        enableBackgroundMotion={enableBgMotion}
      />
    </Canvas>
  );
}
