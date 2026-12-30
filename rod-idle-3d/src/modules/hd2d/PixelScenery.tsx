import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { SkyConfig } from '../world';
import { keepFocusAlpha } from './pixelSurface';

// ==================== SKY ====================
const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** The camera looks down, so most of the visible sky is below the horizon: a sea of clouds */
const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uSky;
  uniform vec3 uHaze;
  varying vec3 vDirection;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    vec3 d = normalize(vDirection);
    vec2 cell = floor(vec2(atan(d.x, d.z), asin(d.y)) * 95.0);
    float height = cell.y / 95.0;
    float band = floor(clamp((height + 0.52) / 0.42, 0.0, 1.0) * 9.0) / 9.0;
    vec3 color = mix(uHaze, uSky, band);
    float cloud = noise(cell * vec2(0.045, 0.11)) * 0.65 + noise(cell * vec2(0.11, 0.24) + 19.0) * 0.35;
    float cover = mix(0.5, 0.68, band);
    if (cloud > cover) color = mix(color, uHaze * 1.12 + 0.05, cloud > cover + 0.1 ? 0.85 : 0.45);
    // Alpha 0: not a see-through effect, see keepFocusAlpha. The film curve at the end greys and darkens plain colors; this makes up for it
    float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
    gl_FragColor = vec4(max(vec3(0.0), mix(vec3(grey), color, 1.35)) * 1.05, 0.0);
  }
`;

export function PixelSky({ sky }: { sky: SkyConfig }) {
  const uniforms = useMemo(() => ({ uSky: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() } }), []);
  uniforms.uSky.value.set(sky.bg);
  uniforms.uHaze.value.set(sky.fog);
  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[60, 24, 16]} />
      <shaderMaterial uniforms={uniforms} vertexShader={SKY_VERTEX} fragmentShader={SKY_FRAGMENT} side={THREE.BackSide} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

// ==================== GRASS ====================
/** 0 empty, 1 shadow, 2 middle, 3 light, 4 blossom; first row is the top */
const TUFT = [
  '....3.......',
  '....3...3...',
  '.3..2...3.3.',
  '.3..2.3.2.3.',
  '.2..2.3.2.2.',
  '.22.2.2.22..',
  '..2.22.222..',
  '..12221221..',
  '...111211...',
  '....1111....',
];
const FLOWER = [
  '.....44.....',
  '....4344....',
  '.....44..4..',
  '.4....2.434.',
  '434...2..4..',
  '.4.2..2..2..',
  '..22..2.22..',
  '..122.222...',
  '...11212....',
  '....1111....',
];
const SHADE = [0, 105, 175, 255];
const TUFT_COUNT = 150;
const FLOWER_COUNT = 26;
const BLOSSOMS = ['#f9a8d4', '#fde047', '#fdba74', '#e9d5ff'];

function makeTexture(rows: string[], blossom: boolean): THREE.DataTexture {
  const width = rows[0].length;
  const data = new Uint8Array(width * rows.length * 4);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x += 1) {
      const kind = row[x] === '.' ? 0 : Number(row[x]);
      if (kind === 0) continue;
      const at = ((rows.length - 1 - y) * width + x) * 4;
      const value = kind === 4 ? 255 : SHADE[kind];
      // Blossoms are tinted per plant, so their stems are kept dark instead of green
      data.set([value, blossom && kind < 4 ? value * 0.75 : value, value, 255], at);
    }
  });
  const texture = new THREE.DataTexture(data, width, rows.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function seeded(index: number): number {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Flat plants that face the default camera; normals point up so they are lit like the ground */
function makePlants(rows: string[], count: number, seed: number, paint: (index: number, color: THREE.Color) => void) {
  const height = 0.42;
  const width = (height * rows[0].length) / rows.length;
  const geometry = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
  const normals = geometry.attributes.normal;
  for (let i = 0; i < normals.count; i += 1) normals.setXYZ(i, 0, 1, 0);
  const texture = makeTexture(rows, rows === FLOWER);
  const material = new THREE.MeshStandardMaterial({ map: texture, alphaTest: 0.5, roughness: 1 });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const angle = seeded(seed + i * 3) * Math.PI * 2;
    // Dense outside the stone ring, only a few inside where the fight is
    const radius = i % 7 === 0 ? 2.9 + seeded(seed + i * 3 + 1) * 1.0 : 4.4 + seeded(seed + i * 3 + 1) * 2.1;
    dummy.position.set(Math.sin(angle) * radius, -0.02, Math.cos(angle) * radius);
    dummy.rotation.y = (-42 * Math.PI) / 180;
    dummy.scale.setScalar((i % 7 === 0 ? 0.6 : 0.85) + seeded(seed + i * 3 + 2) * 0.5);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    paint(i, color);
    mesh.setColorAt(i, color);
  }
  mesh.receiveShadow = true;
  keepFocusAlpha(mesh);
  return mesh;
}

function disposePlants(mesh: THREE.InstancedMesh) {
  const material = mesh.material as THREE.MeshStandardMaterial;
  mesh.geometry.dispose();
  material.map?.dispose();
  material.dispose();
  mesh.dispose();
}

export function PixelMeadow({ isWet }: { isWet: boolean }) {
  const plants = useMemo(
    () => [
      makePlants(TUFT, TUFT_COUNT, 11, (i, color) => color.set(isWet ? '#2f9e5b' : i % 3 === 0 ? '#a3e635' : '#4ade80')),
      makePlants(FLOWER, FLOWER_COUNT, 907, (i, color) => color.set(BLOSSOMS[i % BLOSSOMS.length])),
    ],
    [isWet],
  );
  useEffect(() => () => plants.forEach(disposePlants), [plants]);
  return (
    <>
      {plants.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}
