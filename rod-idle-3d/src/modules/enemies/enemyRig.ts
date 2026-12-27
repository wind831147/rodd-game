import type * as THREE from 'three';
import type { EnemyModelId } from '../../shared/types';
import type { EnemyAttackStyle, EnemyRigArchetype, EnemyRigProfile, EnemySkillStyle } from './enemyChoreography';

export type { EnemyAttackStyle, EnemyRigArchetype, EnemyRigProfile, EnemySkillStyle };

export const ENEMY_RIG_PROFILES: Record<EnemyModelId, EnemyRigProfile> = {
  // Forest (1 - 50)
  forest_slime: { archetype: 'slime', attackStyle: 'bounce', skillStyle: 'ranged_spit', meleeLunge: 2.4, skillLunge: 0.44, bobAmp: 0.03, bobSpeed: 3.4 },
  forest_goblin: { archetype: 'biped', attackStyle: 'club_chop', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.4, skillLunge: 2.05, bobAmp: 0.04, bobSpeed: 3.2 },
  forest_wolf: { archetype: 'quadruped', attackStyle: 'pounce_bite', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.3, skillLunge: 2.0, bobAmp: 0.035, bobSpeed: 3.4 },
  forest_wasp: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.35, skillLunge: 2.0, bobAmp: 0.12, bobSpeed: 4.6, wingRate: 30, leanScale: 0.5 },
  forest_boar: { archetype: 'quadruped', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 2.3, skillLunge: 2.05, bobAmp: 0.03, bobSpeed: 2.6, leanScale: 0.45 },
  forest_mushroom: { archetype: 'slime', attackStyle: 'bounce', skillStyle: 'ranged_spit', meleeLunge: 2.2, skillLunge: 0.44, bobAmp: 0.02, bobSpeed: 1.8 },
  boss_horn_bison: { archetype: 'quadruped', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 1.7, skillLunge: 1.5, bobAmp: 0.035, bobSpeed: 1.9, leanScale: 0.3 },
  boss_moss_golem: { archetype: 'biped', attackStyle: 'double_slam', skillStyle: 'melee_heavy_slam', meleeLunge: 1.95, skillLunge: 1.7, bobAmp: 0.04, bobSpeed: 2.1 },
  mega_world_treant: { archetype: 'winged_colossus', attackStyle: 'double_slam', skillStyle: 'melee_heavy_slam', meleeLunge: 1.55, skillLunge: 1.42, bobAmp: 0.03, bobSpeed: 1.7 },

  // Desert (51 - 100)
  desert_scorpion: { archetype: 'crawler', attackStyle: 'pincer_snap', skillStyle: 'ranged_tail', meleeLunge: 2.3, skillLunge: 0.38, bobAmp: 0.025, bobSpeed: 3.5 },
  desert_mummy: { archetype: 'biped', attackStyle: 'mummy_claw', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.4, skillLunge: 2.05, bobAmp: 0.035, bobSpeed: 2.7 },
  desert_beetle: { archetype: 'crawler', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 2.35, skillLunge: 2.05, bobAmp: 0.025, bobSpeed: 3.3 },
  desert_vulture: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.35, skillLunge: 2.0, bobAmp: 0.13, bobSpeed: 4.0, wingRate: 22, leanScale: 0.45 },
  desert_priest: { archetype: 'biped', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 2.25, skillLunge: 0.25, bobAmp: 0.035, bobSpeed: 2.6 },
  desert_worm: { archetype: 'slime', attackStyle: 'bounce', skillStyle: 'melee_heavy_slam', meleeLunge: 2.2, skillLunge: 1.85, bobAmp: 0.025, bobSpeed: 2.2 },
  boss_sand_pharaoh: { archetype: 'biped', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 1.95, skillLunge: 0.22, bobAmp: 0.045, bobSpeed: 2.2 },
  boss_anubis_warden: { archetype: 'biped', attackStyle: 'lance_thrust', skillStyle: 'melee_heavy_slam', meleeLunge: 1.92, skillLunge: 1.68, bobAmp: 0.04, bobSpeed: 2.15 },
  mega_sun_sphinx: { archetype: 'winged_colossus', attackStyle: 'colossus_claw', skillStyle: 'ranged_breath', meleeLunge: 1.55, skillLunge: 0.3, bobAmp: 0.035, bobSpeed: 1.9 },

  // Icefield (101 - 150)
  ice_wisp: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'ranged_shards', meleeLunge: 2.35, skillLunge: 0.48, bobAmp: 0.14, bobSpeed: 2.9 },
  ice_yeti: { archetype: 'biped', attackStyle: 'double_slam', skillStyle: 'melee_heavy_slam', meleeLunge: 2.35, skillLunge: 1.95, bobAmp: 0.04, bobSpeed: 2.9 },
  ice_knight: { archetype: 'biped', attackStyle: 'lance_thrust', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.38, skillLunge: 2.0, bobAmp: 0.035, bobSpeed: 2.8 },
  ice_owl: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.35, skillLunge: 2.0, bobAmp: 0.13, bobSpeed: 4.2, wingRate: 20, leanScale: 0.45 },
  ice_shaman: { archetype: 'biped', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 2.25, skillLunge: 0.25, bobAmp: 0.035, bobSpeed: 2.7 },
  ice_mammoth: { archetype: 'quadruped', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 2.25, skillLunge: 1.95, bobAmp: 0.03, bobSpeed: 2.3, leanScale: 0.4 },
  boss_frost_giant: { archetype: 'biped', attackStyle: 'club_chop', skillStyle: 'melee_heavy_slam', meleeLunge: 1.9, skillLunge: 1.65, bobAmp: 0.04, bobSpeed: 2.0 },
  boss_fenrir_wolf: { archetype: 'quadruped', attackStyle: 'pounce_bite', skillStyle: 'melee_frenzy_slash', meleeLunge: 1.75, skillLunge: 1.55, bobAmp: 0.038, bobSpeed: 2.1, leanScale: 0.3 },
  mega_frost_dragon: { archetype: 'winged_colossus', attackStyle: 'colossus_claw', skillStyle: 'ranged_breath', meleeLunge: 1.48, skillLunge: 0.3, bobAmp: 0.04, bobSpeed: 1.8 },

  // Volcano (151 - 200)
  volcano_slime: { archetype: 'slime', attackStyle: 'bounce', skillStyle: 'ranged_spit', meleeLunge: 2.35, skillLunge: 0.44, bobAmp: 0.03, bobSpeed: 3.4 },
  volcano_goblin: { archetype: 'biped', attackStyle: 'club_chop', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.38, skillLunge: 2.02, bobAmp: 0.04, bobSpeed: 3.2 },
  volcano_hound: { archetype: 'quadruped', attackStyle: 'pounce_bite', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.3, skillLunge: 2.0, bobAmp: 0.035, bobSpeed: 3.4, leanScale: 0.42 },
  volcano_gargoyle: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.35, skillLunge: 2.0, bobAmp: 0.13, bobSpeed: 4.1, wingRate: 22, leanScale: 0.45 },
  volcano_tortoise: { archetype: 'quadruped', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 2.25, skillLunge: 1.95, bobAmp: 0.025, bobSpeed: 2.2, leanScale: 0.38 },
  volcano_shroom: { archetype: 'slime', attackStyle: 'bounce', skillStyle: 'ranged_spit', meleeLunge: 2.2, skillLunge: 0.44, bobAmp: 0.02, bobSpeed: 2.0 },
  boss_obsidian_colossus: { archetype: 'biped', attackStyle: 'double_slam', skillStyle: 'melee_heavy_slam', meleeLunge: 1.92, skillLunge: 1.68, bobAmp: 0.04, bobSpeed: 2.0 },
  boss_inferno_bull: { archetype: 'quadruped', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 1.72, skillLunge: 1.52, bobAmp: 0.035, bobSpeed: 1.95, leanScale: 0.3 },
  mega_balrog_overlord: { archetype: 'winged_colossus', attackStyle: 'double_slam', skillStyle: 'ranged_breath', meleeLunge: 1.52, skillLunge: 0.32, bobAmp: 0.04, bobSpeed: 1.85 },

  // Ruins (201 - 250)
  ruins_wraith: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'ranged_shards', meleeLunge: 2.35, skillLunge: 0.46, bobAmp: 0.14, bobSpeed: 3.1, leanScale: 0.44 },
  ruins_sentinel: { archetype: 'biped', attackStyle: 'lance_thrust', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.36, skillLunge: 2.0, bobAmp: 0.035, bobSpeed: 2.7 },
  ruins_stalker: { archetype: 'quadruped', attackStyle: 'pounce_bite', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.3, skillLunge: 2.0, bobAmp: 0.035, bobSpeed: 3.5, leanScale: 0.42 },
  ruins_eye: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'ranged_shards', meleeLunge: 2.32, skillLunge: 0.46, bobAmp: 0.13, bobSpeed: 3.4, leanScale: 0.44 },
  ruins_gorgon: { archetype: 'biped', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 2.25, skillLunge: 0.26, bobAmp: 0.035, bobSpeed: 2.6 },
  ruins_crystal: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'ranged_shards', meleeLunge: 2.28, skillLunge: 0.48, bobAmp: 0.12, bobSpeed: 2.6, leanScale: 0.42 },
  boss_rune_warden: { archetype: 'biped', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 1.92, skillLunge: 0.24, bobAmp: 0.042, bobSpeed: 2.15 },
  boss_void_scorpion: { archetype: 'crawler', attackStyle: 'pincer_snap', skillStyle: 'ranged_tail', meleeLunge: 1.82, skillLunge: 0.36, bobAmp: 0.03, bobSpeed: 2.4 },
  mega_astral_arbiter: { archetype: 'winged_colossus', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 1.54, skillLunge: 0.28, bobAmp: 0.045, bobSpeed: 1.9 },

  // Sanctum (251 - 300)
  sanctum_seraph: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.35, skillLunge: 2.0, bobAmp: 0.13, bobSpeed: 4.0, wingRate: 20, leanScale: 0.44 },
  sanctum_paladin: { archetype: 'biped', attackStyle: 'lance_thrust', skillStyle: 'melee_frenzy_slash', meleeLunge: 2.38, skillLunge: 2.02, bobAmp: 0.035, bobSpeed: 2.8 },
  sanctum_pegasus: { archetype: 'quadruped', attackStyle: 'horn_gore', skillStyle: 'melee_horn_charge', meleeLunge: 2.28, skillLunge: 1.98, bobAmp: 0.035, bobSpeed: 3.1, wingRate: 16, leanScale: 0.4 },
  sanctum_wheel: { archetype: 'floating', attackStyle: 'wisp_dash', skillStyle: 'ranged_shards', meleeLunge: 2.3, skillLunge: 0.48, bobAmp: 0.14, bobSpeed: 3.0, leanScale: 0.42 },
  sanctum_griffin: { archetype: 'quadruped', attackStyle: 'pounce_bite', skillStyle: 'melee_heavy_slam', meleeLunge: 2.25, skillLunge: 1.95, bobAmp: 0.035, bobSpeed: 2.6, wingRate: 16, leanScale: 0.38 },
  sanctum_mage: { archetype: 'biped', attackStyle: 'staff_wave', skillStyle: 'ranged_staff', meleeLunge: 2.25, skillLunge: 0.26, bobAmp: 0.035, bobSpeed: 2.7 },
  boss_sky_templar: { archetype: 'biped', attackStyle: 'lance_thrust', skillStyle: 'melee_heavy_slam', meleeLunge: 1.92, skillLunge: 1.68, bobAmp: 0.04, bobSpeed: 2.15 },
  boss_celestial_titan: { archetype: 'biped', attackStyle: 'double_slam', skillStyle: 'melee_heavy_slam', meleeLunge: 1.9, skillLunge: 1.65, bobAmp: 0.04, bobSpeed: 2.0 },
  mega_genesis_dragon: { archetype: 'winged_colossus', attackStyle: 'colossus_claw', skillStyle: 'ranged_breath', meleeLunge: 1.48, skillLunge: 0.3, bobAmp: 0.04, bobSpeed: 1.8 },
};

export interface RigJoint {
  obj: THREE.Object3D;
  rx: number; ry: number; rz: number;
  px: number; py: number; pz: number;
  sx: number; sy: number; sz: number;
}

export interface CapturedRig {
  body?: RigJoint; head?: RigJoint; jaw?: RigJoint;
  leftLeg?: RigJoint; rightLeg?: RigJoint;
  frontLeftLeg?: RigJoint; frontRightLeg?: RigJoint; backLeftLeg?: RigJoint; backRightLeg?: RigJoint;
  crawlLeft?: RigJoint; crawlRight?: RigJoint;
  leftArm?: RigJoint; rightArm?: RigJoint;
  leftWing?: RigJoint; rightWing?: RigJoint;
  tail?: RigJoint; tailTip?: RigJoint;
  core?: RigJoint; orbitA?: RigJoint; orbitB?: RigJoint;
}

const RIG_NAME_MAP: Record<string, keyof CapturedRig> = {
  rig_body: 'body', rig_head: 'head', rig_jaw: 'jaw',
  rig_leftLeg: 'leftLeg', rig_rightLeg: 'rightLeg',
  rig_frontLeftLeg: 'frontLeftLeg', rig_frontRightLeg: 'frontRightLeg',
  rig_backLeftLeg: 'backLeftLeg', rig_backRightLeg: 'backRightLeg',
  rig_crawlLeft: 'crawlLeft', rig_crawlRight: 'crawlRight',
  rig_leftArm: 'leftArm', rig_rightArm: 'rightArm',
  rig_leftWing: 'leftWing', rig_rightWing: 'rightWing',
  rig_tail: 'tail', rig_tailTip: 'tailTip',
  rig_core: 'core', rig_orbitA: 'orbitA', rig_orbitB: 'orbitB',
};

export function captureEnemyRig(root: THREE.Object3D): CapturedRig {
  const rig: CapturedRig = {};
  root.traverse((obj) => {
    const key = RIG_NAME_MAP[obj.name];
    if (!key || rig[key]) return;
    rig[key] = {
      obj,
      rx: obj.rotation.x, ry: obj.rotation.y, rz: obj.rotation.z,
      px: obj.position.x, py: obj.position.y, pz: obj.position.z,
      sx: obj.scale.x, sy: obj.scale.y, sz: obj.scale.z,
    };
  });
  return rig;
}

export interface RigAnimInput {
  t: number;
  orbitAngle: number;
  isMoving: boolean;
  isTelegraphing: boolean;
  enemyNextIsSkill: boolean;
  telegraphRatio: number;
  isMelee: boolean;
  meleeProgress: number;
  isSkill: boolean;
  skillProgress: number;
  isHit: boolean;
  hitStrength: number;
  hitComboDir: 1 | -1;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (v: number) => { const c = clamp01(v); return 1 - (1 - c) * (1 - c); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function setRot(j: RigJoint | undefined, dx: number, dy = 0, dz = 0) {
  if (j) j.obj.rotation.set(j.rx + dx, j.ry + dy, j.rz + dz);
}
function setPos(j: RigJoint | undefined, dx: number, dy: number, dz: number) {
  if (j) j.obj.position.set(j.px + dx, j.py + dy, j.pz + dz);
}
function setScale(j: RigJoint | undefined, mx: number, my: number, mz: number) {
  if (j) j.obj.scale.set(j.sx * mx, j.sy * my, j.sz * mz);
}

/** Smooth 3-stage envelope for 0ms burst release: coil(1->0) -> impact(0->1) -> recover(1->0). */
function burstEnvelope(p: number, snapEnd: number, holdEnd: number): { coil: number; hit: number } {
  if (p < snapEnd) {
    const e = easeOut(p / snapEnd);
    return { coil: 1 - e, hit: e };
  }
  if (p < holdEnd) return { coil: 0, hit: 1 - ((p - snapEnd) / (holdEnd - snapEnd)) * 0.14 };
  return { coil: 0, hit: 0.86 * (1 - clamp01((p - holdEnd) / Math.max(0.01, 1 - holdEnd))) };
}

export function animateEnemyRig(rig: CapturedRig, profile: EnemyRigProfile, inp: RigAnimInput) {
  const { t, orbitAngle, isMoving, isTelegraphing, enemyNextIsSkill, telegraphRatio, isMelee, meleeProgress, isSkill, skillProgress, isHit, hitStrength, hitComboDir } = inp;
  const speed = profile.bobSpeed;
  const breath = Math.sin(t * speed);
  const idleArm = breath * 0.09;
  const teleC = isTelegraphing && !isMelee && !isSkill ? Math.pow(clamp01(telegraphRatio), 0.85) : 0;
  const isNormalTele = teleC > 0 && !enemyNextIsSkill;
  const isSkillTele = teleC > 0 && enemyNextIsSkill;
  const mEnv = isMelee ? burstEnvelope(meleeProgress, 0.25, 0.5) : { coil: 0, hit: 0 };
  const sEnv = isSkill ? burstEnvelope(skillProgress, 0.24, 0.56) : { coil: 0, hit: 0 };
  const hitRecoil = isHit ? hitStrength : 0;

  let lArmX = -idleArm, lArmY = 0, lArmZ = 0;
  let rArmX = idleArm, rArmY = 0, rArmZ = 0, rArmPy = 0, rArmPz = 0;
  let headX = breath * 0.045, headY = Math.sin(t * 1.45) * 0.055, headZ = 0;
  let jawOpen = Math.max(0, breath) * 0.05;
  let wingRate = profile.wingRate ?? 2.4, wingAmp = 0.22, wingLift = 0, wingSweepY = 0;
  let tailX = 0, tailTipX = Math.sin(t * speed * 1.7) * 0.1;
  let frontRear = 0, frontRightStrike = 0;
  let orbitScale = 1, coreScale = 1 + Math.sin(t * 4.2) * 0.08, corePz = 0;

  const aStyle = profile.attackStyle;
  const sStyle = profile.skillStyle;

  if (isSkill || isSkillTele) {
    const c = isSkill ? sEnv.coil : teleC;
    const h = isSkill ? sEnv.hit : 0;
    const crossWave = isSkill && skillProgress > 0.2 && skillProgress < 0.62 ? Math.sin(((skillProgress - 0.2) / 0.42) * Math.PI * 2) : 0;

    if (sStyle === 'melee_heavy_slam') {
      lArmX = -2.3 * c + 0.85 * h; rArmX = -2.3 * c + 0.85 * h;
      lArmZ = 0.26 * c; rArmZ = -0.26 * c;
      headX += -0.24 * c + 0.22 * h; jawOpen = Math.max(jawOpen, 0.78 * c + 0.48 * h);
      coreScale += 0.24 * (c + h * 0.8);
    } else if (sStyle === 'melee_horn_charge') {
      headX = 0.62 * c - 0.98 * h; coreScale += 0.18 * (c + h);
      // Low heads would go through the ground: rear up instead, then come down
      if (profile.archetype === 'quadruped') { frontRear = 0.62 * c - 0.4 * h; headX = 0.4 * c - 0.7 * h; }
    } else if (sStyle === 'melee_frenzy_slash') {
      if (aStyle === 'lance_thrust') {
        lArmX = -0.58 * c - 0.45 * h; lArmY = 0.45 * c + 0.35 * h;
        rArmX = -1.0 * c + 0.42 * h - crossWave * 0.35; rArmY = 0.56 * c - 0.62 * h + crossWave * 0.65;
        rArmPz = -0.07 * c + 0.08 * h;
      } else if (aStyle === 'pounce_bite') {
        frontRear = 0.58 * c - 0.52 * h; frontRightStrike = 0.52 * h + crossWave * 0.35;
        headX += 0.16 * c - 0.12 * h; jawOpen = Math.max(jawOpen, 0.82 * c + 0.76 * h); tailX = -0.35 * c + 0.4 * h;
      } else if (aStyle === 'mummy_claw') {
        lArmX = -0.58 * c + 0.65 * h + crossWave * 0.3; rArmX = -0.58 * c + 0.65 * h - crossWave * 0.3;
        lArmY = -0.68 * c + 0.45 * h + crossWave * 0.4; rArmY = 0.68 * c - 0.45 * h + crossWave * 0.4;
        headZ = 0.34 * c - 0.24 * h;
      } else {
        lArmX = -1.75 * c + 0.85 * h - crossWave * 0.55; rArmX = -2.25 * c + 0.85 * h + crossWave * 0.55;
        rArmY = 0.35 * c - 0.42 * h + crossWave * 0.45;
      }
      jawOpen = Math.max(jawOpen, 0.58 * c + 0.4 * h);
    } else if (sStyle === 'ranged_staff') {
      const quiver = isSkill && skillProgress > 0.18 && skillProgress < 0.64 ? Math.sin(t * 44) * 0.04 : 0;
      lArmX = -1.7 * c - 1.22 * h + quiver; lArmY = 0.36 * c + 0.4 * h;
      rArmX = -0.68 * c + 0.66 * h + quiver; rArmY = -0.16 * c - 0.18 * h; rArmPy = 0.07 * c + 0.03 * h;
      headX += -0.2 * c + 0.1 * h; coreScale += 0.32 * (c + h);
    } else if (sStyle === 'ranged_tail') {
      lArmY = -0.46 * c - 0.24 * h; rArmY = 0.46 * c + 0.24 * h; lArmX = -0.16 * c; rArmX = -0.16 * c;
      tailX = -0.56 * c + 0.84 * h; tailTipX = -0.52 * c + 0.98 * h; headX += -0.14 * c + 0.16 * h;
    } else if (sStyle === 'ranged_breath') {
      wingRate = isSkill ? 9.5 : 7.8; wingAmp = 0.56; wingLift = 0.52 * c + 0.42 * h; wingSweepY = 0.3 * c + 0.22 * h;
      frontRear = 0.5 * c - 0.22 * h; headX += -0.24 * c + 0.12 * h;
      jawOpen = Math.max(jawOpen, 0.78 * c + 0.86 * h); tailX = -0.32 * c + 0.26 * h; coreScale += 0.32 * (c + h);
    } else if (sStyle === 'ranged_shards') {
      orbitScale = isSkill ? lerp(0.58, 1.5, h) : 1 - 0.42 * c;
      coreScale += 0.38 * (c + h); headX += -0.18 * c + 0.22 * h;
    } else if (sStyle === 'ranged_spit') {
      coreScale += 0.36 * (c + h); corePz = -0.06 * c + 0.14 * h; headX += -0.28 * c + 0.36 * h;
    }
  } else if (isMelee || isNormalTele) {
    const c = isMelee ? mEnv.coil : teleC;
    const h = isMelee ? mEnv.hit : 0;

    if (aStyle === 'lance_thrust') {
      lArmX = -0.5 * c - 0.54 * h; lArmY = 0.46 * c + 0.42 * h;
      rArmX = 0.28 * c - 0.34 * h; rArmY = 0.34 * c - 0.18 * h; rArmPz = -0.07 * c + 0.09 * h;
      headY += 0.22 * c - 0.14 * h;
    } else if (aStyle === 'staff_wave') {
      lArmX = -0.48 * c + 0.32 * h; rArmX = -0.62 * c + 0.62 * h; rArmY = 0.28 * c - 0.42 * h; rArmPy = 0.05 * c;
    } else if (aStyle === 'pincer_snap') {
      lArmY = -0.58 * c + 0.48 * h; rArmY = 0.58 * c - 0.48 * h; lArmX = -0.18 * c + 0.1 * h; rArmX = -0.18 * c + 0.1 * h;
      tailX = -0.24 * c + 0.34 * h; tailTipX = -0.18 * c + 0.42 * h;
    } else if (aStyle === 'horn_gore') {
      headX = 0.46 * c - 0.78 * h;
      if (profile.archetype === 'quadruped') frontRightStrike = -0.7 * c + 0.4 * h;
    } else if (aStyle === 'wisp_dash') {
      orbitScale = 1 - 0.34 * c - 0.22 * h; headX += 0.18 * c + 0.24 * h; coreScale += 0.22 * (c + h);
    } else if (aStyle === 'pounce_bite') {
      const biteSnap = isMelee && meleeProgress > 0.22 ? Math.max(0, 1 - (meleeProgress - 0.22) * 3.5) : 1;
      frontRear = 0.34 * c - 0.42 * h; headX += 0.18 * c - 0.14 * h;
      jawOpen = Math.max(jawOpen, 0.48 * c + 0.8 * h * biteSnap); tailX = -0.26 * c + 0.34 * h;
    } else if (aStyle === 'colossus_claw') {
      frontRightStrike = -0.82 * c + 0.68 * h; wingRate = 6.2; wingAmp = 0.42; wingLift = 0.44 * c - 0.16 * h;
      jawOpen = Math.max(jawOpen, 0.52 * c + 0.56 * h * (1 - meleeProgress * 0.7));
      headX += -0.18 * c + 0.16 * h; tailX = -0.2 * c + 0.28 * h;
    } else if (aStyle === 'club_chop') {
      rArmX = -2.32 * c + 0.78 * h; rArmY = 0.22 * c - 0.36 * h; rArmZ = -0.24 * c + 0.12 * h;
      lArmX = -0.68 * c + 0.48 * h; lArmY = 0.28 * c - 0.18 * h; headX += -0.18 * c + 0.2 * h;
    } else if (aStyle === 'double_slam') {
      rArmX = -1.65 * c + 0.86 * h; rArmY = 0.4 * c - 0.54 * h; rArmZ = -0.22 * c + 0.14 * h;
      lArmX = -0.82 * c + 0.58 * h; lArmY = -0.26 * c + 0.28 * h; jawOpen = Math.max(jawOpen, 0.34 * c + 0.44 * h);
    } else if (aStyle === 'mummy_claw') {
      lArmX = -0.52 * c + 0.62 * h; rArmX = -0.52 * c + 0.62 * h;
      lArmY = -0.62 * c + 0.4 * h; rArmY = 0.62 * c - 0.4 * h; headZ = 0.34 * c - 0.22 * h; headX += -0.16 * c + 0.18 * h;
    } else if (aStyle === 'bounce') {
      headX += -0.24 * c + 0.34 * h; coreScale += 0.16 * (c + h);
    }
  }

  // Apply transforms to captured joints (grounded feet at y = 0 during idle)
  if (profile.archetype === 'slime') {
    const jiggle = Math.sin(t * 4.4) * 0.07;
    setScale(rig.body, 1 + jiggle, 1 - jiggle * 1.1, 1 + jiggle);
    if (rig.core) {
      setPos(rig.core, 0, Math.sin(t * 5.2) * 0.04, corePz);
      setScale(rig.core, coreScale, coreScale, coreScale);
      rig.core.obj.rotation.y = rig.core.ry + t * 1.3;
    }
  } else if (rig.body) {
    setScale(rig.body, 1 + breath * 0.015, 1 - breath * 0.015, 1 + breath * 0.015);
  }

  const strideAmp = isMoving ? 0.62 : isMelee ? 0.4 : 0;
  const stride = strideAmp > 0 ? Math.sin(t * (isMoving ? 14 : 11)) * strideAmp : 0;
  setRot(rig.leftLeg, stride, 0, 0);
  setRot(rig.rightLeg, -stride, 0, 0);

  const qStride = isMoving ? Math.sin(t * 14) * 0.56 : isMelee && aStyle === 'pounce_bite' ? Math.sin(t * 16) * 0.36 : 0;
  setRot(rig.frontLeftLeg, qStride - frontRear, 0, 0);
  setRot(rig.frontRightLeg, -qStride - frontRear + frontRightStrike, 0, 0);
  setRot(rig.backLeftLeg, -qStride * 0.85, 0, 0);
  setRot(rig.backRightLeg, qStride * 0.85, 0, 0);

  const hornScuttle = (aStyle === 'horn_gore' || sStyle === 'melee_horn_charge') && teleC > 0;
  const scuttleAmp = isMoving ? 0.28 : hornScuttle ? 0.28 * teleC : isMelee || isSkill ? 0.22 : 0;
  const scuttle = scuttleAmp > 0 ? Math.sin(t * (hornScuttle ? 30 : 20)) * scuttleAmp : 0;
  setRot(rig.crawlLeft, scuttle, 0, Math.abs(scuttle) * 0.32);
  setRot(rig.crawlRight, -scuttle, 0, -Math.abs(scuttle) * 0.32);

  setRot(rig.leftArm, lArmX - hitRecoil * 0.3, lArmY, lArmZ);
  setRot(rig.rightArm, rArmX - hitRecoil * 0.3, rArmY, rArmZ);
  setPos(rig.rightArm, 0, rArmPy, rArmPz);

  setRot(rig.head, headX - hitRecoil * 0.28, headY + hitComboDir * hitRecoil * 0.3, headZ - hitComboDir * hitRecoil * 0.14);
  setRot(rig.jaw, jawOpen + hitRecoil * 0.24, 0, 0);

  // Right-hand Z sign rule: leftWing -Z lifts UP, rightWing +Z lifts UP
  const wingFlap = Math.sin(t * wingRate) * wingAmp;
  setRot(rig.leftWing, 0, -wingSweepY - wingFlap * 0.28, -wingLift + wingFlap);
  setRot(rig.rightWing, 0, wingSweepY + wingFlap * 0.28, wingLift - wingFlap);

  const tailSway = Math.sin(t * speed * 1.25) * 0.16;
  setRot(rig.tail, tailX, tailSway, 0);
  setRot(rig.tailTip, tailTipX, tailSway * 0.55, 0);

  if (rig.core && profile.archetype !== 'slime') {
    setScale(rig.core, coreScale, coreScale, coreScale);
    rig.core.obj.rotation.y = rig.core.ry + t * 1.4;
  }
  if (rig.orbitA) {
    setPos(rig.orbitA, 0, Math.sin(t * 3.8) * 0.08, 0);
    rig.orbitA.obj.rotation.y = rig.orbitA.ry + orbitAngle;
    setScale(rig.orbitA, orbitScale, orbitScale, orbitScale);
  }
  if (rig.orbitB) {
    setPos(rig.orbitB, 0, Math.cos(t * 3.8) * 0.08, 0);
    rig.orbitB.obj.rotation.y = rig.orbitB.ry - orbitAngle * 1.15;
    setScale(rig.orbitB, orbitScale, orbitScale, orbitScale);
  }
}
