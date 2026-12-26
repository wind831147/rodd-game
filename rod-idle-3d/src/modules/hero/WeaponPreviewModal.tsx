import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { createPortal } from 'react-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  POSE_MODE_OPTIONS,
  type PrototypePoseMode,
  type PrototypeWeaponType,
  WEAPON_PREVIEW_OPTIONS,
} from './weaponPreviewData';
import { WeaponPreviewHero } from './WeaponPreviewHero';

interface WeaponPreviewModalProps {
  open: boolean;
  onClose: () => void;
}

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

function CameraPresetDriver({
  presetId,
  presetTrigger,
}: {
  presetId: CameraPresetId;
  presetTrigger: number;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const animatingRef = useRef(false);

  useEffect(() => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId) ?? CAMERA_PRESETS[0];
    _camGoalPos.set(...preset.position);
    _camGoalTarget.set(...preset.target);
    animatingRef.current = true;
  }, [presetId, presetTrigger]);

  useFrame((_, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl || !animatingRef.current) return;
    const lerp = Math.min(1, delta * 7.5);
    camera.position.lerp(_camGoalPos, lerp);
    ctrl.target.lerp(_camGoalTarget, lerp);
    ctrl.update();
    if (
      camera.position.distanceToSquared(_camGoalPos) < 0.0008 &&
      ctrl.target.distanceToSquared(_camGoalTarget) < 0.0008
    ) {
      camera.position.copy(_camGoalPos);
      ctrl.target.copy(_camGoalTarget);
      ctrl.update();
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      minDistance={1.5}
      maxDistance={6.5}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI * 0.49}
      target={[0, 1.05, -0.25]}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

function StudioStage() {
  return (
    <group>
      {/* Pedestal base */}
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[1.65, 1.78, 0.08, 24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.35} roughness={0.75} flatShading />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.48, 1.56, 32]} />
        <meshStandardMaterial color="#eab308" emissive="#d97706" emissiveIntensity={0.35} flatShading />
      </mesh>
      {/* Front direction arrow (-Z is forward / facing enemy) */}
      <mesh position={[0, 0.006, -1.28]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.16, 0.34, 3]} />
        <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} flatShading />
      </mesh>
      <gridHelper args={[6, 12, '#334155', '#1e293b']} position={[0, -0.08, 0]} />
    </group>
  );
}

export function WeaponPreviewModal({ open, onClose }: WeaponPreviewModalProps) {
  useEscLayer(open, onClose);
  const [weaponType, setWeaponType] = useState<PrototypeWeaponType>('two_hand_sword');
  const [poseMode, setPoseMode] = useState<PrototypePoseMode>('idle');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('rear34');
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [slowMo, setSlowMo] = useState(false);

  if (!open) return null;

  const activeWeapon =
    WEAPON_PREVIEW_OPTIONS.find((w) => w.id === weaponType) ?? WEAPON_PREVIEW_OPTIONS[0];

  const handleSelectCamera = (id: CameraPresetId) => {
    setCameraPreset(id);
    setPresetTrigger((n) => n + 1);
  };

  return createPortal(
    <div className="wp-backdrop" role="dialog" aria-modal="true" aria-label="武器與雙手姿勢預覽">
      <div className="wp-shell glass-panel-gold">
        <header className="wp-header">
          <div className="wp-header-title-wrap">
            <span className="wp-header-title">🗡️ 武器與雙手姿勢預覽（原型）</span>
            <span className="wp-dev-badge">僅本地預覽・不影響戰鬥</span>
          </div>
          <button type="button" className="hud-btn wp-close-btn" onClick={onClose}>
            ✕ 關閉
          </button>
        </header>

        <div className="wp-weapon-bar" role="tablist" aria-label="切換武器">
          <span className="wp-row-label">切換武器</span>
          <div className="wp-btn-group">
            {WEAPON_PREVIEW_OPTIONS.map((w) => (
              <button
                key={w.id}
                type="button"
                role="tab"
                aria-selected={weaponType === w.id}
                className={`hud-btn wp-chip-btn wp-weapon-btn ${weaponType === w.id ? 'active' : ''}`}
                onClick={() => setWeaponType(w.id)}
              >
                {w.icon} {w.label}
              </button>
            ))}
          </div>
        </div>

        <div className="wp-canvas-wrap">
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [-2.1, 2.05, 3.3], fov: 40, near: 0.1, far: 40 }}
            style={{ width: '100%', height: '100%', display: 'block' }}
          >
            <color attach="background" args={['#0f172a']} />
            <hemisphereLight color="#e0f2fe" groundColor="#1e293b" intensity={0.9} />
            <directionalLight
              position={[4, 7, 4]}
              color="#fff7ed"
              intensity={1.7}
              castShadow
              shadow-mapSize-width={1024}
              shadow-mapSize-height={1024}
              shadow-camera-left={-3}
              shadow-camera-right={3}
              shadow-camera-top={3}
              shadow-camera-bottom={-3}
            />
            <directionalLight position={[-4, 3, -5]} color="#7dd3fc" intensity={0.95} />

            <StudioStage />
            <WeaponPreviewHero
              weaponType={weaponType}
              poseMode={poseMode}
              playbackRate={slowMo ? 0.35 : 1}
            />
            <CameraPresetDriver presetId={cameraPreset} presetTrigger={presetTrigger} />
          </Canvas>

          <div className="wp-canvas-hint">🖱️ 拖曳可 360° 旋轉・滾輪縮放・藍色箭頭為面朝方向</div>
        </div>

        <div className="wp-controls">
          <div className="wp-row">
            <span className="wp-row-label">動作姿勢</span>
            <div className="wp-btn-group">
              {POSE_MODE_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`hud-btn wp-chip-btn ${poseMode === p.id ? 'active' : ''}`}
                  onClick={() => setPoseMode(p.id)}
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                className={`hud-btn wp-chip-btn wp-slow-btn ${slowMo ? 'active' : ''}`}
                onClick={() => setSlowMo((v) => !v)}
              >
                {slowMo ? '🐢 慢動作 0.35x' : '▶ 正常 1x'}
              </button>
            </div>
          </div>

          <div className="wp-row">
            <span className="wp-row-label">觀察視角</span>
            <div className="wp-btn-group">
              {CAMERA_PRESETS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`hud-btn wp-chip-btn ${cameraPreset === c.id ? 'active' : ''}`}
                  onClick={() => handleSelectCamera(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="wp-note-bar">
            <strong>{activeWeapon.icon} {activeWeapon.label}</strong>（{activeWeapon.summary}）：
            {activeWeapon.poseNote}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
