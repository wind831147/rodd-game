import type * as THREE from 'three';
import type { EnemyModelId } from '../../shared/types';

export type EnemyRigArchetype =
  | 'slime'
  | 'biped'
  | 'quadruped'
  | 'crawler'
  | 'floating'
  | 'winged_colossus';

export interface EnemyRigProfile {
  archetype: EnemyRigArchetype;
  meleeLunge: number;
  skillLunge: number;
  bobAmp: number;
  bobSpeed: number;
}

export const ENEMY_RIG_PROFILES: Record<EnemyModelId, EnemyRigProfile> = {
  // Forest (1 - 50)
  forest_slime: { archetype: 'slime', meleeLunge: 2.45, skillLunge: 1.75, bobAmp: 0.03, bobSpeed: 3.4 },
  forest_goblin: { archetype: 'biped', meleeLunge: 2.45, skillLunge: 1.8, bobAmp: 0.04, bobSpeed: 3.2 },
  forest_wolf: { archetype: 'quadruped', meleeLunge: 2.3, skillLunge: 1.7, bobAmp: 0.035, bobSpeed: 3.4 },
  boss_moss_golem: { archetype: 'biped', meleeLunge: 1.95, skillLunge: 1.5, bobAmp: 0.04, bobSpeed: 2.1 },
  mega_world_treant: { archetype: 'winged_colossus', meleeLunge: 1.55, skillLunge: 1.3, bobAmp: 0.03, bobSpeed: 1.7 },

  // Desert (51 - 100)
  desert_scorpion: { archetype: 'crawler', meleeLunge: 2.3, skillLunge: 1.7, bobAmp: 0.025, bobSpeed: 3.5 },
  desert_mummy: { archetype: 'biped', meleeLunge: 2.45, skillLunge: 1.8, bobAmp: 0.035, bobSpeed: 2.7 },
  desert_beetle: { archetype: 'crawler', meleeLunge: 2.35, skillLunge: 1.75, bobAmp: 0.025, bobSpeed: 3.3 },
  boss_sand_pharaoh: { archetype: 'biped', meleeLunge: 1.95, skillLunge: 1.45, bobAmp: 0.045, bobSpeed: 2.2 },
  mega_sun_sphinx: { archetype: 'winged_colossus', meleeLunge: 1.55, skillLunge: 1.3, bobAmp: 0.035, bobSpeed: 1.9 },

  // Icefield (101 - 150)
  ice_wisp: { archetype: 'floating', meleeLunge: 2.35, skillLunge: 1.75, bobAmp: 0.14, bobSpeed: 2.9 },
  ice_yeti: { archetype: 'biped', meleeLunge: 2.35, skillLunge: 1.75, bobAmp: 0.04, bobSpeed: 2.9 },
  ice_knight: { archetype: 'biped', meleeLunge: 2.4, skillLunge: 1.8, bobAmp: 0.035, bobSpeed: 2.8 },
  boss_frost_giant: { archetype: 'biped', meleeLunge: 1.9, skillLunge: 1.45, bobAmp: 0.04, bobSpeed: 2.0 },
  mega_frost_dragon: { archetype: 'winged_colossus', meleeLunge: 1.45, skillLunge: 1.25, bobAmp: 0.04, bobSpeed: 1.8 },
};

export interface RigJoint {
  obj: THREE.Object3D;
  rx: number;
  ry: number;
  rz: number;
  px: number;
  py: number;
  pz: number;
  sx: number;
  sy: number;
  sz: number;
}

export interface CapturedRig {
  body?: RigJoint;
  head?: RigJoint;
  jaw?: RigJoint;
  leftLeg?: RigJoint;
  rightLeg?: RigJoint;
  frontLeftLeg?: RigJoint;
  frontRightLeg?: RigJoint;
  backLeftLeg?: RigJoint;
  backRightLeg?: RigJoint;
  crawlLeft?: RigJoint;
  crawlRight?: RigJoint;
  leftArm?: RigJoint;
  rightArm?: RigJoint;
  leftWing?: RigJoint;
  rightWing?: RigJoint;
  tail?: RigJoint;
  tailTip?: RigJoint;
  core?: RigJoint;
  orbitA?: RigJoint;
  orbitB?: RigJoint;
}

const RIG_NAME_MAP: Record<string, keyof CapturedRig> = {
  rig_body: 'body',
  rig_head: 'head',
  rig_jaw: 'jaw',
  rig_leftLeg: 'leftLeg',
  rig_rightLeg: 'rightLeg',
  rig_frontLeftLeg: 'frontLeftLeg',
  rig_frontRightLeg: 'frontRightLeg',
  rig_backLeftLeg: 'backLeftLeg',
  rig_backRightLeg: 'backRightLeg',
  rig_crawlLeft: 'crawlLeft',
  rig_crawlRight: 'crawlRight',
  rig_leftArm: 'leftArm',
  rig_rightArm: 'rightArm',
  rig_leftWing: 'leftWing',
  rig_rightWing: 'rightWing',
  rig_tail: 'tail',
  rig_tailTip: 'tailTip',
  rig_core: 'core',
  rig_orbitA: 'orbitA',
  rig_orbitB: 'orbitB',
};

export function captureEnemyRig(root: THREE.Object3D): CapturedRig {
  const rig: CapturedRig = {};
  root.traverse((obj) => {
    const key = RIG_NAME_MAP[obj.name];
    if (!key || rig[key]) return;
    rig[key] = {
      obj,
      rx: obj.rotation.x,
      ry: obj.rotation.y,
      rz: obj.rotation.z,
      px: obj.position.x,
      py: obj.position.y,
      pz: obj.position.z,
      sx: obj.scale.x,
      sy: obj.scale.y,
      sz: obj.scale.z,
    };
  });
  return rig;
}

export interface RigAnimInput {
  t: number;
  isMoving: boolean;
  isTelegraphing: boolean;
  enemyNextIsSkill: boolean;
  isMelee: boolean;
  meleeProgress: number;
  isSkill: boolean;
  skillProgress: number;
  isHit: boolean;
  hitStrength: number;
}

function setRot(j: RigJoint | undefined, dx: number, dy = 0, dz = 0) {
  if (!j) return;
  j.obj.rotation.set(j.rx + dx, j.ry + dy, j.rz + dz);
}

function setScale(j: RigJoint | undefined, mx: number, my: number, mz: number) {
  if (!j) return;
  j.obj.scale.set(j.sx * mx, j.sy * my, j.sz * mz);
}

export function animateEnemyRig(rig: CapturedRig, profile: EnemyRigProfile, inp: RigAnimInput) {
  const { t, isMoving, isTelegraphing, enemyNextIsSkill, isMelee, meleeProgress, isSkill, skillProgress, isHit, hitStrength } = inp;
  const speed = profile.bobSpeed;
  const breath = Math.sin(t * speed);
  const strideFreq = isMoving ? 14 : speed * 1.45;
  const strideAmp = isMoving ? 0.65 : isMelee ? 0.48 : 0.08;
  const stride = Math.sin(t * strideFreq) * strideAmp;

  // Compute unified action weights (0..1)
  let armRaise = 0;
  let armSwing = 0;
  let jawOpen = 0;
  let wingRate = 2.6;
  let wingAmp = 0.24;
  let tailWhip = 0;

  if (isSkill) {
    if (skillProgress < 0.42) {
      const up = skillProgress / 0.42;
      armRaise = up * 1.35;
      jawOpen = up * 0.58;
      wingRate = 9.5;
      wingAmp = 0.48;
      tailWhip = -up * 0.45;
    } else if (skillProgress < 0.72) {
      const slam = (skillProgress - 0.42) / 0.30;
      armRaise = 1.35 * (1 - slam);
      armSwing = slam * 1.55;
      jawOpen = 0.58 * (1 - slam * 0.5);
      wingRate = 11;
      wingAmp = 0.52;
      tailWhip = -0.45 + slam * 1.15;
    } else {
      const rec = 1 - (skillProgress - 0.72) / 0.28;
      armSwing = 1.55 * rec;
      jawOpen = 0.25 * rec;
      tailWhip = 0.7 * rec;
    }
  } else if (isMelee) {
    if (meleeProgress < 0.34) {
      const w = meleeProgress / 0.34;
      armRaise = w * 1.1;
      jawOpen = w * 0.35;
      tailWhip = -w * 0.3;
    } else if (meleeProgress < 0.58) {
      const s = (meleeProgress - 0.34) / 0.24;
      armRaise = 1.1 * (1 - s);
      armSwing = s * 1.35;
      jawOpen = 0.35 * (1 - s * 0.4);
      tailWhip = -0.3 + s * 0.85;
    } else {
      const rec = 1 - (meleeProgress - 0.58) / 0.42;
      armSwing = 1.35 * rec;
      jawOpen = 0.2 * rec;
      tailWhip = 0.55 * rec;
    }
    wingRate = 6.5;
    wingAmp = 0.36;
  } else if (isTelegraphing) {
    armRaise = enemyNextIsSkill ? 0.75 + Math.sin(t * 24) * 0.12 : 0.45;
    jawOpen = enemyNextIsSkill ? 0.45 + Math.sin(t * 22) * 0.08 : 0.24;
    wingRate = enemyNextIsSkill ? 8.5 : 5.2;
    wingAmp = enemyNextIsSkill ? 0.42 : 0.32;
    tailWhip = Math.sin(t * 18) * 0.22;
  }

  // Hit recoil additive push
  const hitRecoil = isHit ? hitStrength : 0;

  // 1. Slime elastic squash/stretch
  if (profile.archetype === 'slime') {
    const jiggle = Math.sin(t * 4.4) * 0.08 + (isMelee ? Math.sin(meleeProgress * Math.PI) * 0.18 : 0);
    setScale(rig.body, 1 + jiggle, 1 - jiggle * 1.15, 1 + jiggle);
    if (rig.core) {
      rig.core.obj.position.y = rig.core.py + Math.sin(t * 5.2) * 0.04;
      rig.core.obj.rotation.y = rig.core.ry + t * 1.1;
    }
  } else if (rig.body) {
    setScale(rig.body, 1 + breath * 0.015, 1 - breath * 0.015, 1 + breath * 0.015);
  }

  // 2. Biped legs
  setRot(rig.leftLeg, stride - armSwing * 0.18, 0, 0);
  setRot(rig.rightLeg, -stride + armSwing * 0.24, 0, 0);

  // 3. Quadruped legs (diagonal gait + front-leg rear-up during skill)
  const rearUp = isSkill && skillProgress < 0.45 ? (skillProgress / 0.45) * 0.55 : 0;
  setRot(rig.frontLeftLeg, stride - rearUp + armSwing * 0.32, 0, 0);
  setRot(rig.frontRightLeg, -stride - rearUp - armRaise * 0.35 + armSwing * 0.42, 0, 0);
  setRot(rig.backLeftLeg, -stride * 0.85, 0, 0);
  setRot(rig.backRightLeg, stride * 0.85, 0, 0);

  // 4. Crawler alternating legs
  const scuttle = Math.sin(t * (isMoving || isMelee ? 19 : 7.5)) * (isMoving || isMelee ? 0.28 : 0.09);
  setRot(rig.crawlLeft, scuttle, 0, Math.abs(scuttle) * 0.35);
  setRot(rig.crawlRight, -scuttle, 0, -Math.abs(scuttle) * 0.35);

  // 5. Arms (Right arm leads weapon strike; Left arm balances / slams together on skill)
  const idleArm = Math.sin(t * speed) * 0.1;
  const rArmX = -armRaise * 1.25 + armSwing * 1.25 + idleArm - hitRecoil * 0.35;
  const lArmX =
    (isSkill ? -armRaise * 1.15 + armSwing * 1.15 : -armRaise * 0.45 + armSwing * 0.5) -
    idleArm -
    hitRecoil * 0.35;
  const rArmZ = -(armRaise * 0.18) + armSwing * 0.14;
  const lArmZ = armRaise * 0.18 - armSwing * 0.14;
  setRot(rig.rightArm, rArmX, 0, rArmZ);
  setRot(rig.leftArm, lArmX, 0, lArmZ);

  // 6. Head & Jaw
  setRot(rig.head, breath * 0.05 - armRaise * 0.18 + armSwing * 0.18 - hitRecoil * 0.28, Math.sin(t * 1.5) * 0.06, 0);
  setRot(rig.jaw, jawOpen + Math.max(0, breath) * 0.05 + hitRecoil * 0.25, 0, 0);

  // 7. Wings
  const wingFlap = Math.sin(t * wingRate) * wingAmp;
  setRot(rig.leftWing, 0, -wingFlap * 0.32, wingFlap);
  setRot(rig.rightWing, 0, wingFlap * 0.32, -wingFlap);

  // 8. Tail & Stinger Tip
  const tailSway = Math.sin(t * (speed * 1.25)) * 0.18;
  setRot(rig.tail, tailWhip * 0.55, tailSway, 0);
  setRot(rig.tailTip, tailWhip * 0.85 + Math.sin(t * speed * 1.8) * 0.12, tailSway * 0.6, 0);

  // 9. Core pulse & Floating Orbits
  if (rig.core && profile.archetype !== 'slime') {
    const corePulse = 1 + Math.sin(t * 4.5) * 0.09 + (isSkill ? 0.2 : 0);
    setScale(rig.core, corePulse, corePulse, corePulse);
    rig.core.obj.rotation.y = rig.core.ry + t * 1.4;
  }
  if (rig.orbitA) {
    rig.orbitA.obj.position.y = rig.orbitA.py + Math.sin(t * 3.8) * 0.09;
    rig.orbitA.obj.rotation.y = rig.orbitA.ry + t * 1.8;
  }
  if (rig.orbitB) {
    rig.orbitB.obj.position.y = rig.orbitB.py + Math.cos(t * 3.8) * 0.09;
    rig.orbitB.obj.rotation.y = rig.orbitB.ry - t * 1.8;
  }
}
