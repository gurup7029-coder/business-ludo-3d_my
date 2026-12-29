import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 80;

export function Effects3D({
  celebrating,
  enableBackgroundMotion,
}: {
  celebrating: boolean;
  enableBackgroundMotion: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const bgRef = useRef<THREE.Group>(null);

  const particles = useMemo(() => {
    return Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      x: ((i * 37) % 14) - 7,
      y: ((i * 19) % 8) + 1,
      z: ((i * 53) % 14) - 7,
      speed: 1.5 + (i % 5) * 0.4,
      color: ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#f59e0b'][i % 5]!,
    }));
  }, []);

  useLayoutEffect(() => {
    if (!meshRef.current) return;
    const color = new THREE.Color();
    particles.forEach((p, idx) => {
      color.set(p.color);
      meshRef.current!.setColorAt(idx, color);
    });
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [particles]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    if (bgRef.current && enableBackgroundMotion) {
      bgRef.current.rotation.y += delta * 0.05;
    }

    const inst = meshRef.current;
    if (!inst) return;
    inst.visible = celebrating;
    if (!celebrating) return;

    const t = state.clock.elapsedTime;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i]!;
      const y = 8 - ((t * p.speed + i) % 8);
      dummy.position.set(
        p.x + Math.sin(t * 2 + i) * 0.5,
        y,
        p.z + Math.cos(t * 2 + i) * 0.5,
      );
      dummy.rotation.set(t * 2 + i, t * 3, 0);
      dummy.scale.setScalar(0.18);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Gently animated background orbs */}
      <group ref={bgRef} visible={enableBackgroundMotion}>
        {[
          [-13, -3, -12],
          [13, -2, -13],
          [12, -3, 13],
          [-12, -2, 12],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos as [number, number, number]}>
            <icosahedronGeometry args={[1.6, 0]} />
            <meshStandardMaterial
              color={['#ef4444', '#3b82f6', '#22c55e', '#eab308'][idx]!}
              transparent
              opacity={0.18}
              roughness={0.5}
            />
          </mesh>
        ))}
      </group>

      {/* Pooled Confetti / Victory Fireworks */}
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, PARTICLE_COUNT]}
        visible={celebrating}
      >
        <boxGeometry args={[1, 0.2, 0.6]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}
