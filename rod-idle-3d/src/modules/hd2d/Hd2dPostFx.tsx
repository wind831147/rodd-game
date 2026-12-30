import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { FULLSCREEN_VERTEX } from './spriteShaders';
import { BRIGHT_FRAGMENT, FINAL_FRAGMENT, FOCUS_FRAGMENT, GLOW_FRAGMENT, LENS_FRAGMENT } from './postShaders';

/** Middle of the arena: always in focus */
const FOCUS_POINT = new THREE.Vector3(0, 1, 0);
/** Blur radius as a share of the picture height */
const LENS_RADIUS = 0.013;

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) {
  return new THREE.ShaderMaterial({
    uniforms,
    defines,
    vertexShader: FULLSCREEN_VERTEX,
    fragmentShader,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
}

function colorTarget(): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
}

/**
 * Scene -> depth of field -> glow -> screen. Hand-made instead of EffectComposer: BokehPass draws
 * the whole scene a second time with one depth material, which turns the sprites into solid squares.
 */
class Hd2dPipeline {
  private readonly scene: THREE.WebGLRenderTarget;
  private readonly focus = colorTarget();
  private readonly lens = colorTarget();
  private readonly glowNear = [colorTarget(), colorTarget()];
  private readonly glowFar = [colorTarget(), colorTarget()];
  private readonly focusPass: THREE.ShaderMaterial;
  private readonly lensPass: THREE.ShaderMaterial;
  private readonly brightPass = pass(BRIGHT_FRAGMENT, { uSource: { value: this.lens.texture } });
  private readonly glowPass = pass(GLOW_FRAGMENT, { uSource: { value: null }, uStep: { value: new THREE.Vector2() } });
  private readonly finalPass: THREE.ShaderMaterial;
  private readonly quad: FullScreenQuad;
  private readonly size = new THREE.Vector2();
  private readonly offset = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();

  constructor(isLowPower: boolean) {
    this.scene = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: isLowPower ? 0 : 4,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.focusPass = pass(FOCUS_FRAGMENT, {
      uScene: { value: this.scene.texture },
      uDepth: { value: this.scene.depthTexture },
      uNear: { value: 0.1 },
      uFar: { value: 100 },
      uFocus: { value: 17 },
    });
    this.lensPass = pass(
      LENS_FRAGMENT,
      { uSource: { value: this.focus.texture }, uRadius: { value: new THREE.Vector2() } },
      { TAPS: isLowPower ? 12 : 26 },
    );
    this.finalPass = pass(FINAL_FRAGMENT, {
      uScene: { value: this.scene.texture },
      uLens: { value: this.lens.texture },
      uGlowNear: { value: this.glowNear[0].texture },
      uGlowFar: { value: this.glowFar[0].texture },
    });
    this.quad = new FullScreenQuad(this.finalPass);
  }

  private resize(width: number, height: number) {
    if (this.scene.width === width && this.scene.height === height) return;
    const part = (divisor: number): [number, number] => [
      Math.max(1, Math.round(width / divisor)),
      Math.max(1, Math.round(height / divisor)),
    ];
    this.scene.setSize(width, height);
    this.focus.setSize(...part(2));
    this.lens.setSize(...part(2));
    for (const target of this.glowNear) target.setSize(...part(4));
    for (const target of this.glowFar) target.setSize(...part(10));
    this.lensPass.uniforms.uRadius.value.set((LENS_RADIUS * height) / width, LENS_RADIUS);
  }

  private draw(gl: THREE.WebGLRenderer, material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    gl.setRenderTarget(target);
    this.quad.material = material;
    this.quad.render(gl);
  }

  /** Two gaussian passes; the result is back in `pair[0]` */
  private glow(gl: THREE.WebGLRenderer, source: THREE.WebGLRenderTarget, pair: THREE.WebGLRenderTarget[]) {
    const { uSource, uStep } = this.glowPass.uniforms;
    uSource.value = source.texture;
    uStep.value.set(1 / pair[0].width, 0);
    this.draw(gl, this.glowPass, pair[1]);
    uSource.value = pair[1].texture;
    uStep.value.set(0, 1 / pair[0].height);
    this.draw(gl, this.glowPass, pair[0]);
  }

  render(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    gl.getDrawingBufferSize(this.size);
    this.resize(this.size.x, this.size.y);

    gl.setRenderTarget(this.scene);
    gl.render(scene, camera);

    if (camera instanceof THREE.PerspectiveCamera) {
      const { uNear, uFar, uFocus } = this.focusPass.uniforms;
      uNear.value = camera.near;
      uFar.value = camera.far;
      uFocus.value = this.offset.copy(FOCUS_POINT).sub(camera.position).dot(camera.getWorldDirection(this.forward));
    }
    this.draw(gl, this.focusPass, this.focus);
    this.draw(gl, this.lensPass, this.lens);
    this.draw(gl, this.brightPass, this.glowNear[0]);
    this.glow(gl, this.glowNear[0], this.glowNear);
    this.glow(gl, this.glowNear[0], this.glowFar);
    this.draw(gl, this.finalPass, null);
  }

  dispose() {
    for (const target of [this.scene, this.focus, this.lens, ...this.glowNear, ...this.glowFar]) target.dispose();
    for (const material of [this.focusPass, this.lensPass, this.brightPass, this.glowPass, this.finalPass]) material.dispose();
    this.quad.dispose();
  }
}

/** Takes over drawing while mounted (positive priority); React Three Fiber draws again afterwards */
export function Hd2dPostFx({ isLowPower }: { isLowPower: boolean }) {
  const pipeline = useMemo(() => new Hd2dPipeline(isLowPower), [isLowPower]);
  useEffect(() => () => pipeline.dispose(), [pipeline]);
  useFrame(({ gl, scene, camera }) => pipeline.render(gl, scene, camera), 2);
  return null;
}
