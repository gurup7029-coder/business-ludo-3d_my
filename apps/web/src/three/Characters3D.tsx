import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { SeatColor } from '@business-ludo/game-rules';

export type CharacterMood =
  | 'idle'
  | 'roll'
  | 'jump'
  | 'cheer'
  | 'funny'
  | 'lose'
  | 'victory';

interface CharacterProps {
  seat: SeatColor;
  mood: CharacterMood;
  position: [number, number, number];
  rotationY: number;
}

/**
 * Stylized low-poly original 3D characters built from Three.js primitives:
 * Red Lion, Blue Robot, Green Dinosaur, Yellow Panda.
 * Zero external model licensing issues (100% original procedural geometry).
 */
export function Character3D({ seat, mood, position, rotationY }: CharacterProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;

    g.position.set(position[0], position[1], position[2]);
    g.rotation.set(0, rotationY, 0);

    switch (mood) {
      case 'idle':
        g.position.y += Math.sin(t * 2 + position[0]) * 0.06;
        break;
      case 'roll':
        g.rotation.z = Math.sin(t * 10) * 0.15;
        g.position.y += Math.abs(Math.sin(t * 8)) * 0.18;
        break;
      case 'jump':
        g.position.y += Math.abs(Math.sin(t * 9)) * 0.45;
        break;
      case 'cheer':
        g.position.y += Math.abs(Math.sin(t * 11)) * 0.35;
        g.rotation.y = rotationY + Math.sin(t * 8) * 0.3;
        break;
      case 'funny':
        g.rotation.x = Math.sin(t * 12) * 0.25;
        g.rotation.z = Math.cos(t * 12) * 0.25;
        break;
      case 'lose':
        g.rotation.x = 0.35;
        g.position.y -= 0.12;
        break;
      case 'victory':
        g.position.y += Math.abs(Math.sin(t * 10)) * 0.55;
        g.rotation.y = rotationY + t * 4;
        break;
    }
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, rotationY, 0]}>
      {seat === 'red' && (
        // Red Lion
        <group>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.4, 0.7, 12]} />
            <meshStandardMaterial color="#ef4444" roughness={0.4} />
          </mesh>
          {/* Mane */}
          <mesh position={[0, 1.05, 0]} castShadow>
            <dodecahedronGeometry args={[0.45, 0]} />
            <meshStandardMaterial color="#b45309" roughness={0.6} />
          </mesh>
          {/* Face */}
          <mesh position={[0, 1.05, 0.22]} castShadow>
            <sphereGeometry args={[0.28, 12, 12]} />
            <meshStandardMaterial color="#fca5a5" roughness={0.4} />
          </mesh>
        </group>
      )}

      {seat === 'blue' && (
        // Blue Robot
        <group>
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[0.68, 0.72, 0.52]} />
            <meshStandardMaterial color="#3b82f6" metalness={0.5} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.08, 0]} castShadow>
            <boxGeometry args={[0.52, 0.44, 0.46]} />
            <meshStandardMaterial color="#60a5fa" metalness={0.5} roughness={0.25} />
          </mesh>
          {/* Visor */}
          <mesh position={[0, 1.08, 0.24]}>
            <boxGeometry args={[0.38, 0.14, 0.04]} />
            <meshBasicMaterial color="#22d3ee" />
          </mesh>
          {/* Antenna */}
          <mesh position={[0, 1.42, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.25, 8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.7} />
          </mesh>
        </group>
      )}

      {seat === 'green' && (
        // Green Dinosaur
        <group>
          <mesh position={[0, 0.48, 0]} castShadow>
            <coneGeometry args={[0.42, 0.85, 8]} />
            <meshStandardMaterial color="#22c55e" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.02, 0.14]} castShadow>
            <boxGeometry args={[0.42, 0.38, 0.56]} />
            <meshStandardMaterial color="#4ade80" roughness={0.45} />
          </mesh>
          {/* Spikes */}
          {[0.55, 0.8, 1.05].map((y, idx) => (
            <mesh key={idx} position={[0, y, -0.25]} rotation={[-Math.PI / 4, 0, 0]}>
              <coneGeometry args={[0.1, 0.22, 4]} />
              <meshStandardMaterial color="#facc15" roughness={0.4} />
            </mesh>
          ))}
        </group>
      )}

      {seat === 'yellow' && (
        // Yellow Panda
        <group>
          <mesh position={[0, 0.48, 0]} castShadow>
            <sphereGeometry args={[0.42, 14, 14]} />
            <meshStandardMaterial color="#fef08a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.02, 0]} castShadow>
            <sphereGeometry args={[0.34, 14, 14]} />
            <meshStandardMaterial color="#ffffff" roughness={0.45} />
          </mesh>
          {/* Ears */}
          <mesh position={[-0.25, 1.3, 0]}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <mesh position={[0.25, 1.3, 0]}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
        </group>
      )}
    </group>
  );
}
