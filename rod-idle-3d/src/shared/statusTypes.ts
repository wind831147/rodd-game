/** What a normal monster is good at (V7.23) */
export type MobRoleId = 'rush' | 'poison' | 'break' | 'heavy';

export type HeroDebuffId = 'weaken' | 'silence' | 'armor_break' | 'poison';

export interface HeroDebuffRuntime {
  id: HeroDebuffId;
  remaining: number;
  duration: number;
  sourceName: string;
  /** Poison: HP lost, and seconds gone, since the last number on screen */
  lostHp?: number;
  unshownSeconds?: number;
}

export interface EnemyDebuffSpec {
  id: HeroDebuffId;
  duration: number;
}
