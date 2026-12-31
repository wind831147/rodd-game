import type {
  BattleLogEntry,
  EnemyDebuffSpec,
  FloatingDamage,
  HeroDebuffId,
  HeroDebuffRuntime,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computePoisonLoss } from '../enemies/mobRoles';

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
  poison: {
    id: 'poison',
    name: '中毒',
    icon: '🟢',
    color: '#4ade80',
    summary: '持續扣血',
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
  debuffDurationMult = 1,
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
    const duration =
      debuffDurationMult === 1
        ? spec.duration
        : Math.max(0.1, Number((spec.duration * debuffDurationMult).toFixed(2)));
    const prev = byId.get(spec.id);
    const nextRemaining = prev ? Math.max(prev.remaining, duration) : duration;
    byId.set(spec.id, {
      ...prev,
      id: spec.id,
      remaining: nextRemaining,
      duration: Math.max(prev?.duration ?? 0, duration),
      sourceName,
    });
    applied.push({ ...spec, duration });
  }
  return { next: Array.from(byId.values()), applied };
}

/** One number for this many seconds of poison, so it can be read next to the hits */
const POISON_SHOW_SECONDS = 2;

/**
 * Poison of one step. `before` still holds what ran out in this step, `after` is what is left; the
 * time that really passed counts, so steps of any length take the same HP.
 */
export function stepPoison(
  before: HeroDebuffRuntime[],
  after: HeroDebuffRuntime[],
  heroHp: number,
  stage: number,
  dt: number,
): { heroHp: number; heroDebuffs: HeroDebuffRuntime[]; shownLoss: number } {
  const poison = before.find((d) => d.id === 'poison');
  if (!poison) return { heroHp, heroDebuffs: after, shownLoss: 0 };
  const seconds = Math.min(dt, poison.remaining);
  const loss = computePoisonLoss(heroHp, stage, seconds);
  const lostHp = (poison.lostHp ?? 0) + loss;
  const unshownSeconds = (poison.unshownSeconds ?? 0) + seconds;
  const isOver = !after.some((d) => d.id === 'poison');
  const isShown = isOver || unshownSeconds >= POISON_SHOW_SECONDS - 0.001;
  const shownLoss = isShown ? Math.round(lostHp) : 0;
  return {
    heroHp: heroHp - loss,
    heroDebuffs: after.map((d) =>
      d.id === 'poison' ? { ...d, lostHp: lostHp - shownLoss, unshownSeconds: isShown ? 0 : unshownSeconds } : d,
    ),
    shownLoss,
  };
}

/** Two poison numbers closer together than this would cover each other: the younger one is added up instead */
const POISON_MERGE_MS = 400;

/** Green number for this much poison; nothing for less than half a point */
export function showPoisonLoss(floats: FloatingDamage[], loss: number, now: number): FloatingDamage[] {
  const amount = Math.round(loss);
  if (amount <= 0) return floats;
  const last = floats.find((f) => f.isPoison && now - f.createdAt < POISON_MERGE_MS);
  if (last) return floats.map((f) => (f === last ? { ...f, amount: f.amount + amount } : f));
  return [...floats, { id: nextId(), amount, isCrit: false, isSkill: false, isPoison: true, label: '中毒', createdAt: now }];
}

/** For whoever takes the poison away early (wave won, 不動壁壘): what no number has told yet */
export function showRemainingPoison(floats: FloatingDamage[], debuffs: HeroDebuffRuntime[], now: number): FloatingDamage[] {
  return showPoisonLoss(floats, debuffs.find((d) => d.id === 'poison')?.lostHp ?? 0, now);
}

interface DebuffMessages {
  heroDebuffs: HeroDebuffRuntime[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
}

/** Applies what a skill inflicts and says so. Normal monsters renew theirs all the time: only the first one is news */
export function inflictHeroDebuffs(
  state: DebuffMessages,
  incoming: EnemyDebuffSpec[] | undefined,
  source: { name: string; isMob: boolean },
  now: number,
  debuffDurationMult = 1,
): DebuffMessages {
  const { next, applied } = applyHeroDebuffs(state.heroDebuffs, incoming, source.name, debuffDurationMult);
  const news = source.isMob ? applied.filter((spec) => !state.heroDebuffs.some((d) => d.id === spec.id)) : applied;
  if (news.length === 0) return { ...state, heroDebuffs: next };
  return {
    heroDebuffs: next,
    floatingDamages: [
      ...state.floatingDamages,
      {
        id: nextId(),
        amount: 0,
        isCrit: false,
        isSkill: false,
        isDebuffCallout: true,
        label: news.map((d) => `${DEBUFF_META[d.id].icon} ${DEBUFF_META[d.id].name}！`).join(' '),
        createdAt: now,
      },
    ],
    logs: pushLog(
      state.logs,
      'combat',
      formatDebuffLogMessage(source.name, news.map((d) => d.id), news.map((d) => d.duration)),
    ),
  };
}

export function formatEnemySkillLog(enemyName: string, skillName: string, damage: number, bite: number): string {
  const biteNote = bite > 0 ? `（其中 ${bite.toLocaleString()} 點依目前生命）` : '';
  return `⚡ ${enemyName} 施放【${skillName}】對羅德造成 ${damage.toLocaleString()} 點重創${biteNote}！`;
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
