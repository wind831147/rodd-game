import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import type * as THREE from 'three';
import type { BiomeId, CombatPhase, WeatherType } from '../../shared/types';
import { EnemyModel, type EnemyModelProps } from '../enemies';
import { HeroModel, type HeroModelProps } from '../hero';
import { FloatingIsland, WeatherSystem, type SkyConfig } from '../world';
import { ActorSprite, SPRITE_FRAMES, SpriteBaker, type SpriteFrame } from './ActorSprite';
import { Hd2dPostFx } from './Hd2dPostFx';
import { PixelMeadow, PixelSky } from './PixelScenery';
import { applyPixelSurface, keepFocusAlpha } from './pixelSurface';

/** Sprite pixels per world unit. Phones show the fighters smaller, so their pixels are larger */
const PIXELS_PER_UNIT = 24;
const PIXELS_PER_UNIT_SMALL = 20;
const SMALL_SCREEN_PX = 500;
const HERO_REST_Z = 2.2;

export interface Hd2dStageProps {
  hero: HeroModelProps;
  enemies: { id: string; props: EnemyModelProps }[];
  biome: BiomeId;
  weather: WeatherType;
  sky: SkyConfig;
  combatPhase: CombatPhase;
  phaseProgress: number;
}

interface SpriteActorProps {
  frame: SpriteFrame;
  pixelsPerUnit: number;
  baker: SpriteBaker;
  sky: SkyConfig;
  restX: number;
  restZ: number;
  children: (ground: THREE.Object3D) => ReactNode;
}

function SpriteActor({ frame, pixelsPerUnit, baker, sky, restX, restZ, children }: SpriteActorProps) {
  const modelRef = useRef<THREE.Group>(null);
  const sprite = useMemo(() => new ActorSprite(frame, pixelsPerUnit), [frame, pixelsPerUnit]);
  useEffect(() => () => sprite.dispose(), [sprite]);

  // After the models (0) have moved, before the picture is drawn (2)
  useFrame(({ gl, camera, clock }) => {
    sprite.update(gl, baker, camera, modelRef.current, restX, restZ, clock.elapsedTime);
  }, 1);

  return (
    <>
      <primitive object={sprite.object} />
      {createPortal(
        <>
          <hemisphereLight color={sky.hemiSky} groundColor={sky.hemiGround} intensity={sky.hemiIntensity * 1.1} />
          <directionalLight position={[9, 14, 7]} color={sky.dirColor} intensity={sky.dirIntensity} />
          {/* The camera stands on the shaded side */}
          <directionalLight position={[-9, 7, 6]} color="#fff1dc" intensity={1.15} />
          <group ref={modelRef}>{children(sprite.ground)}</group>
        </>,
        sprite.scene,
      )}
    </>
  );
}

/** Island and weather, the island in pixel texture. Their fixed meshes change only with biome or weather */
function PixelWorld({ biome, weather, combatPhase, phaseProgress }: Pick<Hd2dStageProps, 'biome' | 'weather' | 'combatPhase' | 'phaseProgress'>) {
  const islandRef = useRef<THREE.Group>(null);
  const weatherRef = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    if (!islandRef.current || !weatherRef.current) return;
    applyPixelSurface(islandRef.current);
    keepFocusAlpha(islandRef.current);
    keepFocusAlpha(weatherRef.current);
  }, [biome, weather]);
  return (
    <>
      <group ref={weatherRef}>
        <WeatherSystem weather={weather} biome={biome} />
      </group>
      <group ref={islandRef}>
        <FloatingIsland biome={biome} weather={weather} combatPhase={combatPhase} phaseProgress={phaseProgress} />
      </group>
    </>
  );
}

/** Everything the HD-2D look puts in the canvas instead of the plain 3D models and island */
export function Hd2dStage({ hero, enemies, biome, weather, sky, combatPhase, phaseProgress }: Hd2dStageProps) {
  const baker = useMemo(() => new SpriteBaker(), []);
  useEffect(() => () => baker.dispose(), [baker]);
  const isSmall = useThree((s) => Math.min(s.size.width, s.size.height) < SMALL_SCREEN_PX);
  const pixelsPerUnit = isSmall ? PIXELS_PER_UNIT_SMALL : PIXELS_PER_UNIT;
  const hasMeadow = biome === 'forest' && (weather === 'sunny' || weather === 'rain');

  return (
    <>
      <PixelSky sky={sky} />
      <PixelWorld biome={biome} weather={weather} combatPhase={combatPhase} phaseProgress={phaseProgress} />
      {hasMeadow && <PixelMeadow isWet={weather === 'rain'} />}

      <SpriteActor frame={SPRITE_FRAMES.hero} pixelsPerUnit={pixelsPerUnit} baker={baker} sky={sky} restX={0} restZ={HERO_REST_Z}>
        {(ground) => <HeroModel {...hero} groundHost={ground} />}
      </SpriteActor>

      {/* Keyed by place, so the next wave draws into the same sprites */}
      {enemies.map(({ id, props }, place) => (
        <SpriteActor
          key={place}
          frame={SPRITE_FRAMES[props.tier]}
          pixelsPerUnit={pixelsPerUnit}
          baker={baker}
          sky={sky}
          restX={props.originX ?? 0}
          restZ={props.originZ ?? -2.2}
        >
          {(ground) => <EnemyModel key={id} {...props} groundHost={ground} />}
        </SpriteActor>
      ))}

      <Hd2dPostFx isLowPower={isSmall} />
    </>
  );
}
