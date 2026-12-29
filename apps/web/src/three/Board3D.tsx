import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  CARD_SQUARES,
  SAFE_SQUARES,
  SEATS,
  SEAT_START_INDEX,
} from '@business-ludo/game-rules';
import {
  HOME_COLUMN_COORDS,
  MAIN_TRACK_COORDS,
  SEAT_HEX,
  YARD_COORDS,
} from './boardLayout';

const safeSet = new Set<number>(SAFE_SQUARES);
const cardSet = new Set<number>(CARD_SQUARES);

function getTileColor(trackIndex: number): string {
  if (trackIndex === SEAT_START_INDEX.red) return SEAT_HEX.red;
  if (trackIndex === SEAT_START_INDEX.blue) return SEAT_HEX.blue;
  if (trackIndex === SEAT_START_INDEX.green) return SEAT_HEX.green;
  if (trackIndex === SEAT_START_INDEX.yellow) return SEAT_HEX.yellow;
  if (safeSet.has(trackIndex)) return '#fde047'; // star safe square gold
  if (cardSet.has(trackIndex)) return '#a855f7'; // business card purple
  return '#f8fafc';
}

/**
 * Instanced 3D miniature tabletop Ludo board.
 * Keeps draw calls minimal (< 15 for the entire board).
 */
export function Board3D({ castShadows }: { castShadows: boolean }) {
  const trackRef = useRef<THREE.InstancedMesh>(null);
  const homeColRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trackRef.current) {
      MAIN_TRACK_COORDS.forEach((pos, idx) => {
        dummy.position.set(pos.x, 0.08, pos.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        trackRef.current!.setMatrixAt(idx, dummy.matrix);
        color.set(getTileColor(idx));
        trackRef.current!.setColorAt(idx, color);
      });
      trackRef.current.instanceMatrix.needsUpdate = true;
      if (trackRef.current.instanceColor) {
        trackRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (homeColRef.current) {
      let i = 0;
      for (const seat of SEATS) {
        for (const pos of HOME_COLUMN_COORDS[seat]) {
          dummy.position.set(pos.x, 0.09, pos.z);
          dummy.updateMatrix();
          homeColRef.current.setMatrixAt(i, dummy.matrix);
          color.set(SEAT_HEX[seat]);
          homeColRef.current.setColorAt(i, color);
          i += 1;
        }
      }
      homeColRef.current.instanceMatrix.needsUpdate = true;
      if (homeColRef.current.instanceColor) {
        homeColRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, []);

  const homeZones: { seat: (typeof SEATS)[number]; x: number; z: number }[] = [
    { seat: 'red', x: -4.5, z: -4.5 },
    { seat: 'blue', x: 4.5, z: -4.5 },
    { seat: 'green', x: 4.5, z: 4.5 },
    { seat: 'yellow', x: -4.5, z: 4.5 },
  ];

  return (
    <group>
      {/* Wooden Tabletop Base */}
      <mesh position={[0, -0.25, 0]} receiveShadow={castShadows}>
        <boxGeometry args={[16.4, 0.5, 16.4]} />
        <meshStandardMaterial color="#1e293b" roughness={0.65} metalness={0.1} />
      </mesh>

      {/* Glossy Board Surface */}
      <mesh position={[0, -0.02, 0]} receiveShadow={castShadows}>
        <boxGeometry args={[15.2, 0.08, 15.2]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.25} metalness={0.05} />
      </mesh>

      {/* 52 Main Track Instanced Tiles */}
      <instancedMesh
        ref={trackRef}
        args={[undefined, undefined, 52]}
        castShadow={castShadows}
        receiveShadow={castShadows}
      >
        <boxGeometry args={[0.9, 0.14, 0.9]} />
        <meshStandardMaterial roughness={0.22} metalness={0.08} />
      </instancedMesh>

      {/* 20 Home Column Instanced Tiles */}
      <instancedMesh
        ref={homeColRef}
        args={[undefined, undefined, 20]}
        castShadow={castShadows}
        receiveShadow={castShadows}
      >
        <boxGeometry args={[0.88, 0.16, 0.88]} />
        <meshStandardMaterial roughness={0.25} metalness={0.1} />
      </instancedMesh>

      {/* 4 Raised Coloured Home Zones */}
      {homeZones.map(({ seat, x, z }) => (
        <group key={seat} position={[x, 0.12, z]}>
          <mesh castShadow={castShadows} receiveShadow={castShadows}>
            <boxGeometry args={[5.7, 0.24, 5.7]} />
            <meshStandardMaterial
              color={SEAT_HEX[seat]}
              roughness={0.3}
              metalness={0.1}
            />
          </mesh>
          <mesh position={[0, 0.13, 0]} receiveShadow={castShadows}>
            <boxGeometry args={[4.3, 0.04, 4.3]} />
            <meshStandardMaterial color="#ffffff" roughness={0.2} />
          </mesh>
          {YARD_COORDS[seat].map((pos, idx) => (
            <mesh
              key={idx}
              position={[pos.x - x, 0.16, pos.z - z]}
              receiveShadow={castShadows}
            >
              <cylinderGeometry args={[0.48, 0.48, 0.04, 20]} />
              <meshStandardMaterial color={SEAT_HEX[seat]} roughness={0.3} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Center Finish Crown Platform */}
      <mesh position={[0, 0.14, 0]} castShadow={castShadows} receiveShadow={castShadows}>
        <boxGeometry args={[2.8, 0.24, 2.8]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.25} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <octahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#f59e0b"
          emissiveIntensity={0.35}
          roughness={0.2}
          metalness={0.5}
        />
      </mesh>
    </group>
  );
}
