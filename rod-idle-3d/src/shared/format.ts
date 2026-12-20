import type { BattleLogEntry, EquipmentItem, LogCategory } from './types';

let seqId = 1;

export const MAX_BATTLE_LOGS = 200;

export const LOG_FILTER_OPTIONS: { id: 'all' | LogCategory; label: string }[] = [
  { id: 'all', label: '所有' },
  { id: 'combat', label: '戰鬥' },
  { id: 'skill', label: '技能' },
  { id: 'loot', label: '掉寶' },
  { id: 'exp', label: '經驗值' },
  { id: 'system', label: '系統' },
];

export function matchesLogFilter(
  entry: BattleLogEntry,
  filter: 'all' | LogCategory,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'exp') {
    return entry.category === 'exp' || entry.message.includes('經驗');
  }
  return entry.category === filter;
}

export function nextId(): number {
  return seqId++;
}

export function pushLog(
  logs: BattleLogEntry[],
  category: LogCategory,
  message: string,
): BattleLogEntry[] {
  return [{ id: nextId(), category, message }, ...logs.slice(0, MAX_BATTLE_LOGS - 1)];
}

export function formatNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString();
}

export function formatCompactNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.floor(n).toString();
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}小時 ${m}分`;
  if (m > 0) return `${m}分 ${s}秒`;
  return `${s}秒`;
}

export function formatItemStats(item: EquipmentItem): string {
  const parts: string[] = [];
  if (item.atkBonus > 0) parts.push(`ATK +${formatNum(item.atkBonus)}`);
  if ((item.atkPct ?? 0) > 0) parts.push(`ATK +${Math.round(item.atkPct * 100)}%`);
  if (item.hpBonus > 0) parts.push(`HP +${formatNum(item.hpBonus)}`);
  if ((item.hpPct ?? 0) > 0) parts.push(`HP +${Math.round(item.hpPct * 100)}%`);
  if (item.defBonus > 0) parts.push(`DEF +${formatNum(item.defBonus)}`);
  if ((item.defPct ?? 0) > 0) parts.push(`DEF +${Math.round(item.defPct * 100)}%`);
  if (item.critBonus > 0) parts.push(`CRIT +${Math.round(item.critBonus * 100)}%`);
  return parts.join(' / ');
}
