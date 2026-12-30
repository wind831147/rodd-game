import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import {
  BAKE_FRAGMENT,
  BLOB_FRAGMENT,
  BLOB_VERTEX,
  FULLSCREEN_VERTEX,
  SPRITE_ALPHA_TEST,
  SPRITE_FRAGMENT,
  SPRITE_VERTEX,
} from './spriteShaders';

export interface SpriteFrame {
  /** Half the side of the square frame, in world units */
  half: number;
  /** Height of the frame's middle above the feet */
  center: number;
  /** Radius of the contact shadow */
  footprint: number;
}

/** Sizes measured from all 54 enemies and every hero move, elites (1.2x) included */
export const SPRITE_FRAMES = {
  hero: { half: 2.45, center: 1.2, footprint: 0.62 },
  normal: { half: 2.15, center: 1.25, footprint: 0.78 },
  major_boss: { half: 2.7, center: 1.65, footprint: 1.5 },
  mega_boss: { half: 3.95, center: 2.2, footprint: 2.0 },
} satisfies Record<string, SpriteFrame>;

const SPRITE_FPS = 12;
const CAMERA_DISTANCE = 12;
/** Depth covered in front of and behind the feet */
const DEPTH_SPAN = 6;
/** Lines between body parts that lie this far apart */
const CONTOUR_STEP = 0.32;
/** Higher jumps lift the whole sprite, so the frame only needs room for small hops */
const FREE_LIFT = 0.35;
/** The sprite is redrawn from a new side only after the camera moved about 4 degrees */
const TURN_COS = Math.cos((4 * Math.PI) / 180);
const BLOB_STRENGTH = 0.42;

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const EMPTY = new THREE.Color(0, 0, 0);
const savedClear = new THREE.Color();
const toCamera = new THREE.Vector3();

/** Turns the raw render into pixel art. One per scene, shared by all sprites */
export class SpriteBaker {
  readonly material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: null },
      uDepth: { value: null },
      uContourStep: { value: CONTOUR_STEP / (2 * DEPTH_SPAN) },
    },
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader: BAKE_FRAGMENT,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly quad = new FullScreenQuad(this.material);

  bake(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, raw: THREE.WebGLRenderTarget, baked: THREE.WebGLRenderTarget) {
    const target = gl.getRenderTarget();
    const autoClear = gl.autoClear;
    const clearAlpha = gl.getClearAlpha();
    gl.getClearColor(savedClear);

    gl.autoClear = true;
    gl.setClearColor(EMPTY, 0);
    gl.setRenderTarget(raw);
    gl.render(scene, camera);
    this.material.uniforms.uColor.value = raw.texture;
    this.material.uniforms.uDepth.value = raw.depthTexture;
    gl.setRenderTarget(baked);
    this.quad.render(gl);

    gl.setRenderTarget(target);
    gl.setClearColor(savedClear, clearAlpha);
    gl.autoClear = autoClear;
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}

/**
 * One fighter: a private scene that holds the 3D model, and the flat stand-in for the real scene.
 * The sprite camera is locked to the model's root, so the pixel grid travels with the fighter
 * and nothing shimmers while it moves; only the pose changes, 12 times per second.
 */
export class ActorSprite {
  /** Holds the model and its lights. Never part of the real scene */
  readonly scene = new THREE.Scene();
  /** Add this to the real scene */
  readonly object = new THREE.Group();
  /** Lies on the real floor and follows the feet: rings go here */
  readonly ground = new THREE.Group();

  private readonly raw: THREE.WebGLRenderTarget;
  private readonly baked: THREE.WebGLRenderTarget;
  private readonly camera: THREE.OrthographicCamera;
  private readonly quad = new THREE.PlaneGeometry(2, 2);
  private readonly billboard: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly caster: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly blob: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly side = new THREE.Vector3();
  private root: THREE.Object3D | null = null;
  private body: THREE.Object3D | null = null;
  private lastTick = -1;

  constructor(private readonly frame: SpriteFrame, pixelsPerUnit: number) {
    const { half, center, footprint } = frame;
    const size = Math.round(half * 2 * pixelsPerUnit);
    const options = {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    };
    this.raw = new THREE.WebGLRenderTarget(size, size, { ...options, depthTexture: new THREE.DepthTexture(size, size) });
    this.baked = new THREE.WebGLRenderTarget(size, size, { ...options, depthBuffer: false });
    this.camera = new THREE.OrthographicCamera(-half, half, half, -half, CAMERA_DISTANCE - DEPTH_SPAN, CAMERA_DISTANCE + DEPTH_SPAN);

    this.billboard = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: this.baked.texture },
          uRight: { value: new THREE.Vector3(1, 0, 0) },
          uUp: { value: new THREE.Vector3(0, 1, 0) },
          uToCamera: { value: new THREE.Vector3(0, 0, 1) },
          uHalf: { value: half },
          uCenter: { value: center },
          uFoot: { value: center },
          uSpan: { value: DEPTH_SPAN },
        },
        vertexShader: SPRITE_VERTEX,
        fragmentShader: SPRITE_FRAGMENT,
        toneMapped: false,
      }),
    );
    this.billboard.frustumCulled = false;

    // Invisible upright copy along the line of battle: from there the sun sees the full outline
    this.caster = new THREE.Mesh(
      this.quad,
      new THREE.MeshBasicMaterial({
        map: this.baked.texture,
        alphaTest: SPRITE_ALPHA_TEST,
        colorWrite: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.caster.rotation.y = -Math.PI / 2;
    this.caster.castShadow = true;

    this.blob = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: { uStrength: { value: BLOB_STRENGTH } },
        vertexShader: BLOB_VERTEX,
        fragmentShader: BLOB_FRAGMENT,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.scale.setScalar(footprint);

    this.object.add(this.billboard, this.caster, this.blob, this.ground);
    this.object.visible = false;
  }

  /** `model` is the wrapper around HeroModel or EnemyModel; `restX`/`restZ` is where it stands */
  update(
    gl: THREE.WebGLRenderer,
    baker: SpriteBaker,
    view: THREE.Camera,
    model: THREE.Object3D | null,
    restX: number,
    restZ: number,
    elapsed: number,
  ) {
    const root = model?.children[0] ?? null;
    if (root !== this.root) {
      this.root = root;
      this.body = root?.getObjectByName('actor-body') ?? null;
      this.lastTick = -1;
    }
    const wasVisible = this.object.visible;
    this.object.visible = Boolean(root?.visible);
    if (!root || !root.visible) return;

    const lift = Math.max(0, (this.body?.position.y ?? 0) * root.scale.y - FREE_LIFT);
    this.ground.position.copy(root.position);
    this.ground.scale.copy(root.scale);
    this.billboard.position.copy(root.position);
    this.billboard.position.y += lift;
    this.caster.position.copy(this.billboard.position);
    this.caster.position.y += this.frame.center;
    this.blob.position.set(root.position.x, 0.024, root.position.z);
    this.blob.scale.setScalar((this.frame.footprint * root.scale.x) / (1 + lift * 0.35));
    this.blob.material.uniforms.uStrength.value = BLOB_STRENGTH / (1 + lift);

    const tick = Math.floor(elapsed * SPRITE_FPS);
    if (tick === this.lastTick && wasVisible) return;
    this.lastTick = tick;
    this.draw(gl, baker, view, restX, restZ);
  }

  private draw(gl: THREE.WebGLRenderer, baker: SpriteBaker, view: THREE.Camera, restX: number, restZ: number) {
    const { center, half } = this.frame;
    // Seen from where the fighter stands, not from where it lunges: a lunge must not turn it
    toCamera.set(view.position.x - restX, view.position.y - center, view.position.z - restZ).normalize();
    if (this.side.dot(toCamera) < TURN_COS) this.side.copy(toCamera);

    const camera = this.camera;
    camera.position.copy(this.billboard.position).addScaledVector(this.side, CAMERA_DISTANCE);
    camera.position.y += center;
    camera.up.copy(WORLD_UP);
    camera.lookAt(this.billboard.position.x, this.billboard.position.y + center, this.billboard.position.z);
    camera.updateMatrixWorld();

    const uniforms = this.billboard.material.uniforms;
    camera.matrixWorld.extractBasis(uniforms.uRight.value, uniforms.uUp.value, uniforms.uToCamera.value);
    const cosPitch = (uniforms.uUp.value as THREE.Vector3).y;
    uniforms.uFoot.value = center * cosPitch;
    this.caster.scale.set(half, half / cosPitch, 1);

    baker.bake(gl, this.scene, camera, this.raw, this.baked);
  }

  dispose() {
    this.raw.dispose();
    this.baked.dispose();
    this.quad.dispose();
    this.billboard.material.dispose();
    this.caster.material.dispose();
    this.blob.material.dispose();
    // A second mount (StrictMode) draws again from scratch
    this.lastTick = -1;
  }
}
