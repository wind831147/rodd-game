import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnemyModelId, EnemyTraitId } from '../../shared/types';
import { getCombatDelta } from '../../shared/devInspectClock';
import { getTraitPieces, type TraitPiece } from './bossTraitLook';

// One geometry and one material per shape, shared by every Boss and never changed at runtime
const GEOMETRIES: Record<TraitPiece['shape'], THREE.BufferGeometry> = {
  plate: new THREE.DodecahedronGeometry(1, 0),
  core: new THREE.IcosahedronGeometry(1, 0),
  stripe: new THREE.BoxGeometry(1, 1, 1),
  block: new THREE.BoxGeometry(1, 1, 1),
  mote: new THREE.OctahedronGeometry(1, 0),
  spike: new THREE.ConeGeometry(0.62, 1.4, 5),
};
const glow = (color: string, emissive: string, emissiveIntensity: number) =>
  new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity, flatShading: true });
const PLATE_MATERIAL = new THREE.MeshStandardMaterial({ color: '#a38d72', roughness: 0.95, flatShading: true });
const BLOCK_MATERIAL = glow('#f97316', '#c2410c', 0.45);
const RED_MATERIAL = glow('#ef4444', '#dc2626', 1.5);
const GREEN_MATERIAL = glow('#4ade80', '#22c55e', 1.7);
const PURPLE_MATERIAL = glow('#c084fc', '#9333ea', 1.55);
const BERSERK_BLOCK_MATERIAL = glow('#ef4444', '#b91c1c', 1.15);

const MOTE_RISE = 1.9;
const MOTE_SECONDS = 3.2;

function getMaterial(shape: TraitPiece['shape'], trait: EnemyTraitId): THREE.Material {
  if (shape === 'plate') return PLATE_MATERIAL;
  if (shape === 'spike') return PURPLE_MATERIAL;
  if (shape === 'block') return trait === 'berserk' ? BERSERK_BLOCK_MATERIAL : BLOCK_MATERIAL;
  if (trait === 'thorns') return PURPLE_MATERIAL;
  if (trait === 'flurry' || trait === 'berserk') return RED_MATERIAL;
  return GREEN_MATERIAL;
}

/**
 * Shows the trait on the Boss body itself. The parts hang on the rig joints, so they follow every
 * swing, and `isTraitPart` keeps them out of the hit flash: shared materials must stay untouched
 */
export function BossTraitParts({ enemyId, trait }: { enemyId: EnemyModelId; trait: EnemyTraitId }) {
  const groupRef = useRef<THREE.Group>(null);
  const motesRef = useRef<THREE.Object3D[]>([]);
  const timeRef = useRef(0);

  useLayoutEffect(() => {
    const group = groupRef.current;
    const body = group?.parent;
    if (!group || !body) return;
    const meshes = getTraitPieces(enemyId, trait).map((piece) => {
      const mesh = new THREE.Mesh(GEOMETRIES[piece.shape], getMaterial(piece.shape, trait));
      mesh.userData.isTraitPart = true;
      mesh.userData.baseY = piece.position[1];
      mesh.position.set(...piece.position);
      mesh.scale.set(...piece.scale);
      mesh.rotation.z = piece.tilt ?? 0;
      mesh.castShadow = piece.shape === 'plate' || piece.shape === 'block';
      const anchor = piece.anchor === 'body' ? group : body.getObjectByName(piece.anchor);
      (anchor ?? group).add(mesh);
      if (piece.shape === 'mote') motesRef.current.push(mesh);
      return mesh;
    });
    return () => {
      motesRef.current = [];
      for (const mesh of meshes) mesh.removeFromParent();
    };
  }, [enemyId, trait]);

  useFrame((_, delta) => {
    const motes = motesRef.current;
    if (motes.length === 0) return;
    timeRef.current += Math.min(getCombatDelta(delta), 0.05);
    for (let i = 0; i < motes.length; i += 1) {
      const progress = (timeRef.current / MOTE_SECONDS + i / motes.length) % 1;
      const size = 0.17 * Math.sin(progress * Math.PI);
      motes[i].position.y = motes[i].userData.baseY + progress * MOTE_RISE;
      motes[i].scale.setScalar(Math.max(0.001, size));
      motes[i].rotation.y = progress * Math.PI * 2;
    }
  });

  return <group ref={groupRef} />;
}
