// Clients without AI: the facts fit the business of the client (review 2026-12-22 M8). The same
// shape as the AI's answer, so src/ai parseGenClient checks both.
import json from '../content/offline-clients.json';

type FactSet = { project: string; who: string; persona: string; ask: string; facts: Record<string, string[]>; opt: { over: string; basic: string; fit: string } };
const SETS = json.sets as unknown as Record<string, FactSet>;
const GROUPS = json.groups as Record<string, { fallback: string; sectors: Record<string, string> }>;
const KEYS = json.keys as Record<string, { k: string; s: string }>;

export function offlineClient(group: string, sector: string, budget: number) {
  const g = GROUPS[group] ?? GROUPS.sme!, t = SETS[g.sectors[sector] ?? g.fallback]!;
  const text: Record<string, string> = { sector, ask: t.ask, budget: budget.toLocaleString('th-TH') };
  return {
    name: `${sector}: ${t.project}`, who: t.who, persona: `ลูกค้าจาก${sector} ${t.persona}`,
    opening: json.opening.replace(/\{(\w+)\}/g, (_, k: string) => text[k] ?? ''),
    facts: Object.fromEntries(Object.entries(KEYS).map(([id, f]) => [id, { k: f.k, v: t.facts[id]![0]!, q: t.facts[id]![1]!, s: f.s }])),
    opt: t.opt, realism: '',
  };
}
