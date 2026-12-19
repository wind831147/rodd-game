export type PrototypeWeaponType = 'one_hand_sword' | 'two_hand_sword' | 'great_hammer';

export type PrototypePoseMode = 'idle' | 'attack' | 'heavy' | 'guard';

export type CameraPresetId = 'rear34' | 'front_hands' | 'right_side' | 'left_side' | 'top';

export interface WeaponPreviewOption {
  id: PrototypeWeaponType;
  label: string;
  icon: string;
  gripType: 'one_hand' | 'two_hand';
  summary: string;
  poseNote: string;
}

export const WEAPON_PREVIEW_OPTIONS: WeaponPreviewOption[] = [
  {
    id: 'one_hand_sword',
    label: '單手劍',
    icon: '🗡️',
    gripType: 'one_hand',
    summary: '輕巧銳利、節奏最快',
    poseNote: '右手前持、劍鋒與劍尖直指前方敵人；左手微彎平衡，雙腿前屈重心壓低。',
  },
  {
    id: 'two_hand_sword',
    label: '雙手劍',
    icon: '⚔️',
    gripType: 'two_hand',
    summary: '巨刃高攻、揮幅寬廣',
    poseNote: '參考持劍架式：側身壓低重心，雙手前伸上下握柄，劍鋒明確朝向前方敵人。',
  },
  {
    id: 'great_hammer',
    label: '大鎚',
    icon: '🔨',
    gripType: 'two_hand',
    summary: '厚重爆發、重砸震地',
    poseNote: '雙手穩握長柄前段與尾端，厚重鎚頭前斜警戒，重擊改為過頭下砸。',
  },
];

export const POSE_MODE_OPTIONS: { id: PrototypePoseMode; label: string }[] = [
  { id: 'idle', label: '待機姿勢' },
  { id: 'attack', label: '普攻揮擊' },
  { id: 'heavy', label: '重擊砸劈' },
  { id: 'guard', label: '防禦架式' },
];

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'rear34',
    label: '預設斜後',
    position: [-2.15, 1.95, 3.3],
    target: [0.02, 1.0, -0.25],
  },
  {
    id: 'front_hands',
    label: '參考側前視角',
    position: [-1.85, 1.48, -2.35],
    target: [0.05, 1.02, -0.28],
  },
  {
    id: 'right_side',
    label: '右側看握持',
    position: [2.85, 1.38, -0.35],
    target: [0.04, 0.98, -0.25],
  },
  {
    id: 'left_side',
    label: '左側看關節',
    position: [-2.85, 1.38, -0.35],
    target: [0.04, 0.98, -0.25],
  },
  {
    id: 'top',
    label: '高處俯視',
    position: [-0.8, 3.85, 1.5],
    target: [0.04, 0.95, -0.25],
  },
];
