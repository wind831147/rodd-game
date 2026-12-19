import type { PrototypeWeaponType } from './weaponPreviewData';

interface WeaponMeshesProps {
  weaponType: PrototypeWeaponType;
}

/**
 * Weapon meshes aligned with local origin (0, 0, 0) at the PRIMARY (right-hand) grip.
 * - Positive +Y points from pommel toward the weapon tip / head.
 * - For swords, the sharp cutting edge (narrow thickness axis) faces -Z / +Z (blade flat faces +/-X),
 *   so when angled forward toward the enemy (-Z), the blade edge directly confronts the foe!
 */
export function WeaponMeshes({ weaponType }: WeaponMeshesProps) {
  if (weaponType === 'one_hand_sword') {
    return (
      <group>
        {/* Pommel */}
        <mesh position={[0, -0.17, 0]} castShadow>
          <dodecahedronGeometry args={[0.048, 0]} />
          <meshStandardMaterial color="#eab308" metalness={0.82} roughness={0.24} flatShading />
        </mesh>
        {/* Compact leather grip */}
        <mesh position={[0, -0.05, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.03, 0.22, 6]} />
          <meshStandardMaterial color="#5c2d0c" roughness={0.85} flatShading />
        </mesh>
        {/* Crossguard aligned with blade plane (width along Z so guard frames cutting edge) */}
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[0.085, 0.065, 0.34]} />
          <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.26} flatShading />
        </mesh>
        {/* Guard gem */}
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[0.1, 0.075, 0.08]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} flatShading />
        </mesh>
        {/* Sleek single-hand blade (wide face on X, cutting edge pointing toward -Z & +Z) */}
        <mesh position={[0, 0.54, 0]} castShadow>
          <boxGeometry args={[0.042, 0.88, 0.13]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.24} flatShading />
        </mesh>
        {/* Front bright cutting bevel edge (-Z toward enemy) */}
        <mesh position={[0, 0.54, -0.072]}>
          <boxGeometry args={[0.018, 0.86, 0.024]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.88} roughness={0.14} flatShading />
        </mesh>
        {/* Center fuller ridge */}
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.052, 0.72, 0.036]} />
          <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.32} flatShading />
        </mesh>
        {/* Tapered tip */}
        <mesh position={[0, 1.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.092, 0.27, 4]} />
          <meshStandardMaterial color="#f1f5f9" metalness={0.8} roughness={0.2} flatShading />
        </mesh>
      </group>
    );
  }

  if (weaponType === 'two_hand_sword') {
    return (
      <group>
        {/* Ornate heavy pommel */}
        <mesh position={[0, -0.45, 0]} castShadow>
          <octahedronGeometry args={[0.068, 0]} />
          <meshStandardMaterial color="#f59e0b" metalness={0.84} roughness={0.2} flatShading />
        </mesh>
        {/* Long two-hand grip (right hand near y=0, left hand near y=-0.27) */}
        <mesh position={[0, -0.16, 0]} castShadow>
          <cylinderGeometry args={[0.039, 0.037, 0.54, 6]} />
          <meshStandardMaterial color="#451a03" roughness={0.85} flatShading />
        </mesh>
        {/* Mid-grip gold ring */}
        <mesh position={[0, -0.135, 0]}>
          <cylinderGeometry args={[0.047, 0.047, 0.045, 6]} />
          <meshStandardMaterial color="#d97706" metalness={0.78} roughness={0.28} flatShading />
        </mesh>
        {/* Winged greatsword crossguard (aligned along Z so cutting edge faces -Z enemy) */}
        <mesh position={[0, 0.13, 0]} castShadow>
          <boxGeometry args={[0.11, 0.09, 0.54]} />
          <meshStandardMaterial color="#eab308" metalness={0.82} roughness={0.22} flatShading />
        </mesh>
        <mesh position={[0, 0.175, -0.29]} rotation={[-0.55, 0, 0]} castShadow>
          <boxGeometry args={[0.09, 0.075, 0.15]} />
          <meshStandardMaterial color="#facc15" metalness={0.82} roughness={0.22} flatShading />
        </mesh>
        <mesh position={[0, 0.175, 0.29]} rotation={[0.55, 0, 0]} castShadow>
          <boxGeometry args={[0.09, 0.075, 0.15]} />
          <meshStandardMaterial color="#facc15" metalness={0.82} roughness={0.22} flatShading />
        </mesh>
        {/* Guard core crest */}
        <mesh position={[0, 0.13, 0]} castShadow>
          <boxGeometry args={[0.13, 0.11, 0.12]} />
          <meshStandardMaterial color="#92400e" metalness={0.78} roughness={0.26} flatShading />
        </mesh>
        {/* Ricasso base collar (echoing reference photo's ornate base section) */}
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.078, 0.26, 0.195]} />
          <meshStandardMaterial color="#d4d4d8" metalness={0.75} roughness={0.28} flatShading />
        </mesh>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[0.088, 0.05, 0.24]} />
          <meshStandardMaterial color="#eab308" metalness={0.82} roughness={0.24} flatShading />
        </mesh>
        {/* Wide imposing greatsword blade (flat faces X, razor edge points straight at -Z enemy!) */}
        <mesh position={[0, 1.0, 0]} castShadow>
          <boxGeometry args={[0.058, 1.24, 0.21]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.74} roughness={0.24} flatShading />
        </mesh>
        {/* Front bright cutting bevel edge (-Z toward enemy) */}
        <mesh position={[0, 1.0, -0.115]}>
          <boxGeometry args={[0.022, 1.22, 0.036]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.9} roughness={0.12} flatShading />
        </mesh>
        {/* Glowing fuller core line */}
        <mesh position={[0, 0.96, 0]}>
          <boxGeometry args={[0.068, 1.02, 0.05]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.42} flatShading />
        </mesh>
        {/* Broad tapered tip */}
        <mesh position={[0, 1.78, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.148, 0.34, 4]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.2} flatShading />
        </mesh>
      </group>
    );
  }

  // great_hammer
  return (
    <group>
      {/* Butt cap */}
      <mesh position={[0, -0.52, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.04, 0.1, 6]} />
        <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.28} flatShading />
      </mesh>
      {/* Long oak shaft (right hand near y=0, left hand near y=-0.30) */}
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.044, 0.042, 1.56, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.88} flatShading />
      </mesh>
      {/* Leather grip wraps */}
      <mesh position={[0, -0.3, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.22, 6]} />
        <meshStandardMaterial color="#451a03" roughness={0.9} flatShading />
      </mesh>
      <mesh position={[0, 0.0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.22, 6]} />
        <meshStandardMaterial color="#451a03" roughness={0.9} flatShading />
      </mesh>
      {/* Steel reinforcement bands */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.062, 0.062, 0.09, 6]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.32} flatShading />
      </mesh>
      <mesh position={[0, 1.12, 0]} castShadow>
        <cylinderGeometry args={[0.088, 0.07, 0.14, 6]} />
        <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.25} flatShading />
      </mesh>
      {/* Massive hammer head (striking faces toward -Z & +Z) */}
      <group position={[0, 1.24, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.38, 0.38, 0.66]} />
          <meshStandardMaterial color="#475569" metalness={0.72} roughness={0.34} flatShading />
        </mesh>
        <mesh position={[0, 0, -0.22]} castShadow>
          <boxGeometry args={[0.42, 0.42, 0.06]} />
          <meshStandardMaterial color="#eab308" metalness={0.82} roughness={0.24} flatShading />
        </mesh>
        <mesh position={[0, 0, 0.22]} castShadow>
          <boxGeometry args={[0.42, 0.42, 0.06]} />
          <meshStandardMaterial color="#eab308" metalness={0.82} roughness={0.24} flatShading />
        </mesh>
        <mesh position={[0, 0, -0.36]} castShadow>
          <boxGeometry args={[0.32, 0.32, 0.08]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.26} flatShading />
        </mesh>
        <mesh position={[0, 0, 0.36]} castShadow>
          <boxGeometry args={[0.32, 0.32, 0.08]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.26} flatShading />
        </mesh>
        <mesh position={[0, 0.27, 0]} castShadow>
          <coneGeometry args={[0.11, 0.2, 4]} />
          <meshStandardMaterial color="#eab308" metalness={0.8} roughness={0.26} flatShading />
        </mesh>
      </group>
    </group>
  );
}
