import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const TARGET_ROTATIONS: Record<number, [number, number, number]> = {
  1: [0, 0, 0],
  2: [Math.PI / 2, 0, 0],
  3: [0, 0, -Math.PI / 2],
  4: [0, 0, Math.PI / 2],
  5: [-Math.PI / 2, 0, 0],
  6: [Math.PI, 0, 0],
};

interface Dice3DProps {
  value: number | null;
  rolling: boolean;
  onClick: () => void;
  canRoll: boolean;
}

export function Dice3D({ value, rolling, onClick, canRoll }: Dice3DProps) {
  const meshRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const g = meshRef.current;
    if (!g) return;

    if (rolling) {
      g.rotation.x += delta * 14;
      g.rotation.y += delta * 11;
      g.rotation.z += delta * 8;
      g.position.y = 1.6 + Math.abs(Math.sin(state.clock.elapsedTime * 12)) * 0.7;
    } else {
      const target = TARGET_ROTATIONS[value ?? 6] ?? [0, 0, 0];
      g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, target[0], delta * 10);
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, target[1], delta * 10);
      g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, target[2], delta * 10);
      const bob = canRoll ? Math.sin(state.clock.elapsedTime * 4) * 0.12 : 0;
      g.position.y = THREE.MathUtils.lerp(g.position.y, 1.05 + bob, delta * 10);
    }
  });

  return (
    <group
      ref={meshRef}
      position={[0, 1.05, 0]}
      onClick={(e) => {
        e.stopPropagation();
        if (canRoll) onClick();
      }}
    >
      <mesh castShadow>
        <boxGeometry args={[1.1, 1.1, 1.1]} />
        <meshStandardMaterial
          color={canRoll ? '#ffffff' : '#e2e8f0'}
          roughness={0.18}
          metalness={0.05}
          emissive={canRoll ? '#f59e0b' : '#000000'}
          emissiveIntensity={canRoll ? 0.18 : 0}
        />
      </mesh>
      {/* Top face (1 pip) */}
      <mesh position={[0, 0.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.13, 16]} />
        <meshBasicMaterial color="#ef4444" />
      </mesh>
      {/* Bottom face (6 pips) */}
      {[-0.25, 0.25].map((x) =>
        [-0.28, 0, 0.28].map((z) => (
          <mesh
            key={`6-${x}-${z}`}
            position={[x, -0.56, z]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <circleGeometry args={[0.09, 12]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
        )),
      )}
    </group>
  );
}
