import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SEATS, type GameState, type SeatColor } from '@business-ludo/game-rules';
import { getTokenWorldPos, SEAT_HEX } from './boardLayout';

interface Tokens3DProps {
  gameState: GameState;
  mySeat?: SeatColor | undefined;
  onSelectToken: (tokenId: number) => void;
  castShadows: boolean;
}

interface TokenMeshProps {
  seat: SeatColor;
  tokenId: number;
  step: number;
  stackOffset: [number, number];
  isMovable: boolean;
  onSelect: () => void;
  castShadows: boolean;
}

function TokenMesh({
  seat,
  step,
  stackOffset,
  isMovable,
  onSelect,
  castShadows,
}: TokenMeshProps & { tokenId: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const target = getTokenWorldPos(seat, 0, step);
  const targetX = target.x + stackOffset[0];
  const targetZ = target.z + stackOffset[1];

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;

    const dx = targetX - g.position.x;
    const dz = targetZ - g.position.z;
    const dist = Math.hypot(dx, dz);

    g.position.x = THREE.MathUtils.lerp(g.position.x, targetX, Math.min(1, delta * 10));
    g.position.z = THREE.MathUtils.lerp(g.position.z, targetZ, Math.min(1, delta * 10));

    // Hop arc while moving
    const hopHeight = Math.min(0.9, dist * 0.45);
    const baseY = step < 0 ? 0.36 : 0.24;
    const pulse = isMovable ? Math.abs(Math.sin(state.clock.elapsedTime * 6)) * 0.18 : 0;
    g.position.y = THREE.MathUtils.lerp(g.position.y, baseY + hopHeight + pulse, Math.min(1, delta * 14));

    if (ringRef.current) {
      ringRef.current.visible = isMovable;
      if (isMovable) {
        const s = 1 + Math.sin(state.clock.elapsedTime * 7) * 0.15;
        ringRef.current.scale.set(s, s, 1);
      }
    }
  });

  return (
    <group
      ref={groupRef}
      position={[targetX, step < 0 ? 0.36 : 0.24, targetZ]}
      onClick={(e) => {
        e.stopPropagation();
        if (isMovable) onSelect();
      }}
    >
      {/* Token Base */}
      <mesh castShadow={castShadows} position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.28, 0.34, 0.24, 18]} />
        <meshStandardMaterial
          color={SEAT_HEX[seat]}
          roughness={0.22}
          metalness={0.15}
          emissive={isMovable ? SEAT_HEX[seat] : '#000000'}
          emissiveIntensity={isMovable ? 0.45 : 0}
        />
      </mesh>
      {/* Token Head */}
      <mesh castShadow={castShadows} position={[0, 0.38, 0]}>
        <sphereGeometry args={[0.21, 16, 16]} />
        <meshStandardMaterial
          color={SEAT_HEX[seat]}
          roughness={0.18}
          metalness={0.2}
          emissive={isMovable ? '#ffffff' : '#000000'}
          emissiveIntensity={isMovable ? 0.25 : 0}
        />
      </mesh>
      {/* Movable Glow Ring */}
      <mesh
        ref={ringRef}
        position={[0, 0.02, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={isMovable}
      >
        <ringGeometry args={[0.36, 0.48, 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

export function Tokens3D({
  gameState,
  mySeat,
  onSelectToken,
  castShadows,
}: Tokens3DProps) {
  // Compute slight offsets for tokens sharing the same square
  const occupancy = new Map<string, number>();

  const tokenItems: {
    seat: SeatColor;
    tokenId: number;
    step: number;
    offset: [number, number];
  }[] = [];

  for (const seat of SEATS) {
    for (const token of gameState.players[seat].tokens) {
      let offset: [number, number] = [0, 0];
      if (token.step >= 0) {
        const pos = getTokenWorldPos(seat, token.id, token.step);
        const key = `${pos.x.toFixed(1)},${pos.z.toFixed(1)}`;
        const count = occupancy.get(key) ?? 0;
        occupancy.set(key, count + 1);
        if (count > 0) {
          const angle = (count * Math.PI) / 2;
          offset = [Math.cos(angle) * 0.2, Math.sin(angle) * 0.2];
        }
      } else {
        // In yard, each token has its own dedicated slot
        const yardPos = getTokenWorldPos(seat, token.id, -1);
        const basePos = getTokenWorldPos(seat, 0, -1);
        offset = [yardPos.x - basePos.x, yardPos.z - basePos.z];
      }
      tokenItems.push({ seat, tokenId: token.id, step: token.step, offset });
    }
  }

  return (
    <group>
      {tokenItems.map((item) => {
        const isMovable =
          gameState.status === 'playing' &&
          gameState.phase === 'MOVE' &&
          gameState.currentTurn === item.seat &&
          item.seat === mySeat &&
          gameState.legalMoves.includes(item.tokenId);

        return (
          <TokenMesh
            key={`${item.seat}-${item.tokenId}`}
            seat={item.seat}
            tokenId={item.tokenId}
            step={item.step}
            stackOffset={item.offset}
            isMovable={isMovable}
            onSelect={() => onSelectToken(item.tokenId)}
            castShadows={castShadows}
          />
        );
      })}
    </group>
  );
}
