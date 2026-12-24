import type {
  EnemyDebuffSpec,
  HeroDebuffId,
  HeroDebuffRuntime,
} from '../../shared/types';

export interface DebuffMeta {
  id: HeroDebuffId;
  name: string;
  icon: string;
  color: string;
  summary: string;
}

export const DEBUFF_META: Record<HeroDebuffId, DebuffMeta> = {
  weaken: {
    id: 'weaken',
    name: '虛弱',
    icon: '⬇️',
    color: '#c084fc',
    summary: '攻擊 -30%、攻速 -30%',
  },
  silence: {
    id: 'silence',
    name: '沉默',
    icon: '🔇',
    color: '#f472b6',
    summary: '無法施放主動技能',
  },
  armor_break: {
    id: 'armor_break',
    name: '破甲',
    icon: '💔',
    color: '#fb7185',
    summary: '防禦 -35%',
  },
};

export const WEAKEN_ATK_MULT = 0.7;
export const WEAKEN_ASPD_MULT = 0.7;
export const ARMOR_BREAK_DEF_MULT = 0.65;

export function tickHeroDebuffs(
  debuffs: HeroDebuffRuntime[],
  dt: number,
): HeroDebuffRuntime[] {
  if (debuffs.length === 0) return debuffs;
  const next: HeroDebuffRuntime[] = [];
  for (const d of debuffs) {
    const remaining = d.remaining - dt;
    if (remaining > 0.01) {
      next.push({ ...d, remaining });
    }
  }
  return next;
}

export function applyHeroDebuffs(
  current: HeroDebuffRuntime[],
  incoming: EnemyDebuffSpec[] | undefined,
  sourceName: string,
): { next: HeroDebuffRuntime[]; applied: EnemyDebuffSpec[] } {
  if (!incoming || incoming.length === 0) {
    return { next: current, applied: [] };
  }
  const byId = new Map<HeroDebuffId, HeroDebuffRuntime>();
  for (const d of current) {
    byId.set(d.id, d);
  }
  const applied: EnemyDebuffSpec[] = [];
  for (const spec of incoming) {
    const prev = byId.get(spec.id);
    const nextRemaining = prev ? Math.max(prev.remaining, spec.duration) : spec.duration;
    byId.set(spec.id, {
      id: spec.id,
      remaining: nextRemaining,
      duration: Math.max(prev?.duration ?? 0, spec.duration),
      sourceName,
    });
    applied.push(spec);
  }
  return { next: Array.from(byId.values()), applied };
}

export function isHeroSilenced(debuffs: HeroDebuffRuntime[] | undefined): boolean {
  if (!debuffs || debuffs.length === 0) return false;
  return debuffs.some((d) => d.id === 'silence' && d.remaining > 0);
}

export function getDebuffRemaining(
  debuffs: HeroDebuffRuntime[] | undefined,
  id: HeroDebuffId,
): number {
  if (!debuffs || debuffs.length === 0) return 0;
  const found = debuffs.find((d) => d.id === id);
  return found ? Math.max(0, found.remaining) : 0;
}

export function getDebuffStatModifiers(debuffs: HeroDebuffRuntime[] | undefined): {
  atkMult: number;
  aspdMult: number;
  defMult: number;
} {
  if (!debuffs || debuffs.length === 0) {
    return { atkMult: 1, aspdMult: 1, defMult: 1 };
  }
  let atkMult = 1;
  let aspdMult = 1;
  let defMult = 1;
  for (const d of debuffs) {
    if (d.remaining <= 0) continue;
    if (d.id === 'weaken') {
      atkMult *= WEAKEN_ATK_MULT;
      aspdMult *= WEAKEN_ASPD_MULT;
    } else if (d.id === 'armor_break') {
      defMult *= ARMOR_BREAK_DEF_MULT;
    }
  }
  return { atkMult, aspdMult, defMult };
}

export function formatDebuffLogMessage(
  sourceName: string,
  debuffIds: HeroDebuffId[],
  durations: number[],
): string {
  const parts = debuffIds.map((id, idx) => {
    const meta = DEBUFF_META[id];
    const sec = (durations[idx] ?? 0).toFixed(1);
    return `${meta.icon}【${meta.name}】(${meta.summary}，${sec}s)`;
  });
  return `☠️ ${sourceName} 施加負面狀態：${parts.join('、')}！`;
}
