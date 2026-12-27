import type { EnemyModelId, EnemyTraitId } from '../../shared/types';

type Vec3 = [number, number, number];

/** Which moving part a piece hangs on; `body` is the Boss itself */
export type TraitAnchor =
  | 'body'
  | 'rig_core'
  | 'rig_leftArm'
  | 'rig_rightArm'
  | 'rig_frontLeftLeg'
  | 'rig_frontRightLeg';

export interface TraitPiece {
  shape: 'plate' | 'core' | 'stripe' | 'block' | 'mote' | 'spike';
  anchor: TraitAnchor;
  position: Vec3;
  scale: Vec3;
  /** z rotation: slant of a plate or stripe */
  tilt?: number;
}

/** Where the extra parts sit on one body. Measured on the models, so nothing floats or sinks in */
interface BossBody {
  coreRadius: number;
  /** Shoulder top (x of the right one) and the plate behind the neck; the treant's crown hides its back, so it wears that one low on the trunk */
  shoulder: Vec3;
  shoulderSize: Vec3;
  back: Vec3;
  /** Chest surface beside the core */
  chest: Vec3;
  stripeLength: number;
  /** Fists or front paws: right one, in the space of its limb */
  limbs: 'arms' | 'paws';
  fist: Vec3;
  fistSize: Vec3;
  /** Radius and start height of the rising motes */
  motes: [number, number];
}

const BOSS_BODIES: Partial<Record<EnemyModelId, BossBody>> = {
  boss_moss_golem: {
    coreRadius: 0.28, shoulder: [0.98, 2.24, 0.06], shoulderSize: [0.42, 0.16, 0.4], back: [0, 2.44, -0.5],
    chest: [0.46, 1.52, 0.72], stripeLength: 0.72,
    limbs: 'arms', fist: [0.2, -0.94, 0.18], fistSize: [0.66, 0.5, 0.66], motes: [1.25, 0.9],
  },
  boss_horn_bison: {
    coreRadius: 0.24, shoulder: [0.8, 2.12, 0.16], shoulderSize: [0.46, 0.17, 0.46], back: [0, 2.2, -0.68],
    chest: [0.46, 1.98, 0.86], stripeLength: 0.66,
    limbs: 'paws', fist: [0, -0.86, 0.04], fistSize: [0.66, 0.36, 0.72], motes: [1.4, 0.9],
  },
  mega_world_treant: {
    coreRadius: 0.36, shoulder: [1.16, 1.98, 0.36], shoulderSize: [0.46, 0.17, 0.44], back: [0, 0.62, 1.02],
    chest: [0.5, 1.34, 0.82], stripeLength: 0.86,
    limbs: 'arms', fist: [0.91, -1.24, 0.5], fistSize: [0.6, 0.5, 0.6], motes: [1.45, 0.7],
  },
  boss_sand_pharaoh: {
    coreRadius: 0.24, shoulder: [0.66, 2.06, 0.02], shoulderSize: [0.36, 0.14, 0.36], back: [0, 2.12, -0.42],
    chest: [0.33, 1.56, 0.31], stripeLength: 0.62,
    limbs: 'arms', fist: [0.12, -0.62, 0.24], fistSize: [0.48, 0.42, 0.48], motes: [1.0, 0.8],
  },
  boss_anubis_warden: {
    coreRadius: 0.24, shoulder: [0.68, 2.1, 0.02], shoulderSize: [0.38, 0.15, 0.38], back: [0, 2.12, -0.42],
    chest: [0.35, 1.6, 0.33], stripeLength: 0.66,
    limbs: 'arms', fist: [0.12, -0.66, 0.22], fistSize: [0.46, 0.42, 0.46], motes: [1.05, 0.85],
  },
  mega_sun_sphinx: {
    coreRadius: 0.34, shoulder: [0.66, 2.48, 0.42], shoulderSize: [0.42, 0.16, 0.44], back: [0, 1.82, -0.5],
    chest: [0.5, 1.84, 0.96], stripeLength: 0.82,
    limbs: 'paws', fist: [0, -0.84, 0.14], fistSize: [0.6, 0.42, 0.72], motes: [1.35, 0.9],
  },
  boss_frost_giant: {
    coreRadius: 0.26, shoulder: [0.8, 2.27, 0], shoulderSize: [0.42, 0.16, 0.4], back: [0, 2.24, -0.46],
    chest: [0.4, 1.56, 0.37], stripeLength: 0.72,
    limbs: 'arms', fist: [0.14, -0.82, 0.24], fistSize: [0.54, 0.46, 0.56], motes: [1.15, 0.9],
  },
  boss_fenrir_wolf: {
    coreRadius: 0.25, shoulder: [0.72, 2.02, 0.36], shoulderSize: [0.42, 0.16, 0.44], back: [0, 2.06, -0.62],
    chest: [0.44, 1.66, 0.96], stripeLength: 0.66,
    limbs: 'paws', fist: [0, -0.82, 0.1], fistSize: [0.58, 0.36, 0.68], motes: [1.35, 0.9],
  },
  mega_frost_dragon: {
    coreRadius: 0.32, shoulder: [0.74, 2.1, 0.3], shoulderSize: [0.4, 0.15, 0.42], back: [0, 1.98, -0.3],
    chest: [0.42, 1.5, 1.1], stripeLength: 0.7,
    limbs: 'paws', fist: [0, -0.78, 0.16], fistSize: [0.6, 0.4, 0.7], motes: [1.35, 0.9],
  },
  boss_obsidian_colossus: {
    coreRadius: 0.28, shoulder: [0.82, 2.26, 0.02], shoulderSize: [0.42, 0.16, 0.4], back: [0, 2.24, -0.44],
    chest: [0.42, 1.6, 0.4], stripeLength: 0.72,
    limbs: 'arms', fist: [0.14, -0.86, 0.16], fistSize: [0.56, 0.48, 0.56], motes: [1.18, 0.9],
  },
  boss_inferno_bull: {
    coreRadius: 0.25, shoulder: [0.8, 2.12, 0.18], shoulderSize: [0.46, 0.17, 0.46], back: [0, 2.18, -0.66],
    chest: [0.46, 1.94, 0.86], stripeLength: 0.68,
    limbs: 'paws', fist: [0, -0.84, 0.06], fistSize: [0.64, 0.36, 0.7], motes: [1.38, 0.9],
  },
  mega_balrog_overlord: {
    coreRadius: 0.32, shoulder: [0.88, 2.34, 0.04], shoulderSize: [0.46, 0.18, 0.44], back: [0, 2.26, -0.48],
    chest: [0.48, 1.64, 0.56], stripeLength: 0.84,
    limbs: 'arms', fist: [0.18, -0.92, 0.22], fistSize: [0.6, 0.52, 0.6], motes: [1.42, 0.95],
  },
  boss_rune_warden: {
    coreRadius: 0.26, shoulder: [0.74, 2.22, 0.02], shoulderSize: [0.4, 0.15, 0.4], back: [0, 2.2, -0.42],
    chest: [0.38, 1.6, 0.36], stripeLength: 0.68,
    limbs: 'arms', fist: [0.12, -0.8, 0.18], fistSize: [0.5, 0.44, 0.5], motes: [1.12, 0.9],
  },
  boss_void_scorpion: {
    coreRadius: 0.26, shoulder: [0.68, 1.38, 0.24], shoulderSize: [0.4, 0.16, 0.44], back: [0, 1.42, -0.42],
    chest: [0.38, 1.12, 0.64], stripeLength: 0.58,
    limbs: 'arms', fist: [0.24, 0.02, 0.76], fistSize: [0.56, 0.44, 0.56], motes: [1.32, 0.75],
  },
  mega_astral_arbiter: {
    coreRadius: 0.34, shoulder: [0.84, 2.28, 0.04], shoulderSize: [0.44, 0.17, 0.42], back: [0, 2.22, -0.46],
    chest: [0.46, 1.62, 0.46], stripeLength: 0.8,
    limbs: 'arms', fist: [0.16, -0.88, 0.22], fistSize: [0.56, 0.48, 0.56], motes: [1.4, 0.95],
  },
  boss_sky_templar: {
    coreRadius: 0.26, shoulder: [0.76, 2.24, 0.02], shoulderSize: [0.42, 0.16, 0.4], back: [0, 2.22, -0.42],
    chest: [0.4, 1.6, 0.38], stripeLength: 0.7,
    limbs: 'arms', fist: [0.16, -0.78, 0.22], fistSize: [0.52, 0.44, 0.52], motes: [1.14, 0.9],
  },
  boss_celestial_titan: {
    coreRadius: 0.28, shoulder: [0.84, 2.28, 0.02], shoulderSize: [0.44, 0.16, 0.42], back: [0, 2.26, -0.44],
    chest: [0.44, 1.62, 0.42], stripeLength: 0.74,
    limbs: 'arms', fist: [0.14, -0.86, 0.16], fistSize: [0.58, 0.48, 0.58], motes: [1.2, 0.9],
  },
  mega_genesis_dragon: {
    coreRadius: 0.34, shoulder: [0.74, 2.1, 0.3], shoulderSize: [0.42, 0.16, 0.42], back: [0, 1.98, -0.3],
    chest: [0.42, 1.5, 1.1], stripeLength: 0.72,
    limbs: 'paws', fist: [0, -0.78, 0.16], fistSize: [0.6, 0.4, 0.7], motes: [1.38, 0.9],
  },
};

/** At most 5 parts per trait; empty for anything that is not a Boss body */
export function getTraitPieces(enemyId: EnemyModelId, trait: EnemyTraitId | null): TraitPiece[] {
  const body = BOSS_BODIES[enemyId];
  if (!body || !trait) return [];
  const core: TraitPiece = {
    shape: 'core', anchor: 'rig_core', position: [0, 0, 0],
    scale: [body.coreRadius * 1.16, body.coreRadius * 1.16, body.coreRadius * 1.16],
  };
  const bothSides = (make: (side: 1 | -1) => TraitPiece) => [make(-1), make(1)];

  if (trait === 'armor') {
    const [x, y, z] = body.shoulder;
    const [w, h, d] = body.shoulderSize;
    return [
      ...bothSides((side) => ({
        shape: 'plate', anchor: 'body', position: [side * x, y, z], scale: [w, h, d], tilt: side * -0.32,
      })),
      { shape: 'plate', anchor: 'body', position: body.back, scale: [w * 1.25, w * 0.85, h * 1.1] },
    ];
  }
  if (trait === 'flurry') {
    const [x, y, z] = body.chest;
    return [
      core,
      ...bothSides((side) => ({
        shape: 'stripe', anchor: 'body', position: [side * x, y, z], scale: [0.11, body.stripeLength, 0.08], tilt: 0.5,
      })),
    ];
  }
  if (trait === 'crush') {
    const [x, y, z] = body.fist;
    const isPaw = body.limbs === 'paws';
    return bothSides((side) => ({
      shape: 'block',
      anchor: isPaw
        ? side < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'
        : side < 0 ? 'rig_leftArm' : 'rig_rightArm',
      position: [side * x, y, z],
      scale: body.fistSize,
    }));
  }
  if (trait === 'thorns') {
    const [x, y, z] = body.shoulder;
    const [w] = body.shoulderSize;
    return [
      core,
      ...bothSides((side) => ({
        shape: 'spike', anchor: 'body', position: [side * x, y + 0.24, z], scale: [w * 0.48, w * 1.25, w * 0.48], tilt: side * -0.38,
      })),
      { shape: 'spike', anchor: 'body', position: [body.back[0], body.back[1] + 0.24, body.back[2]], scale: [w * 0.56, w * 1.45, w * 0.56] },
    ];
  }
  if (trait === 'berserk') {
    const [x, y, z] = body.fist;
    const isPaw = body.limbs === 'paws';
    const [radius, my] = body.motes;
    return [
      core,
      ...bothSides((side) => ({
        shape: 'block',
        anchor: isPaw
          ? side < 0 ? 'rig_frontLeftLeg' : 'rig_frontRightLeg'
          : side < 0 ? 'rig_leftArm' : 'rig_rightArm',
        position: [side * x, y, z],
        scale: [body.fistSize[0] * 0.9, body.fistSize[1] * 0.9, body.fistSize[2] * 0.9],
      })),
      ...[-0.65, 0.65].map((angle): TraitPiece => ({
        shape: 'mote', anchor: 'body', position: [Math.sin(angle) * radius, my, Math.cos(angle) * radius], scale: [0.13, 0.13, 0.13],
      })),
    ];
  }
  const [radius, y] = body.motes;
  return [
    core,
    ...[-0.9, 0.15, 1.05].map((angle): TraitPiece => ({
      shape: 'mote', anchor: 'body', position: [Math.sin(angle) * radius, y, Math.cos(angle) * radius], scale: [0.11, 0.11, 0.11],
    })),
  ];
}
