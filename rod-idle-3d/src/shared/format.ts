import type { BattleLogEntry, EquipmentItem, LogCategory } from './types';

let seqId = 1;

export function nextId(): number {
  return seqId++;
}

export function pushLog(
  logs: BattleLogEntry[],
  category: LogCategory,
  message: string,
): BattleLogEntry[] {
  return [{ id: nextId(), category, message }, ...logs.slice(0, 59)];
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
