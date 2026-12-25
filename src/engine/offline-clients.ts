// Clients without AI: the facts fit the business of the client (review 2026-12-22 M8). The same
// shape as the AI's answer, so src/ai parseGenClient checks both.
import json from '../content/offline-clients.json';

type FactSet = { project: string; who: string; persona: string; ask: string; facts: Record<string, string[]>; opt: { over: string; basic: string; fit: string } };
const SETS = json.sets as unknown as Record<string, FactSet>;
const GROUPS = json.groups as Record<string, { fallback: string; sectors: Record<string, string> }>;
const KEYS = json.keys as Record<string, { k: string; s: string }>;

/**
 * The business of a new client: the drawn one, or the next in the list that has no open deal, so two
 * projects do not carry the same name (audit 2026-12-25 UI2-04). When all are taken it gets a number.
 */
export function freshSector(drawn: string, all: readonly string[], open: readonly string[]): string {
  const taken = (x: string) => open.some((n) => n.startsWith(x)), at = all.indexOf(drawn);
  const free = all.map((_, i) => all[(at + i) % all.length]!).find((x) => !taken(x));
  return free ?? `${drawn} (${open.filter((n) => n.startsWith(drawn)).length + 1})`;
}

export function offlineClient(group: string, sector: string, budget: number) {
  const g = GROUPS[group] ?? GROUPS.sme!, t = SETS[g.sectors[sector.replace(/ \(\d+\)$/, '')] ?? g.fallback]!;
  const text: Record<string, string> = { sector, ask: t.ask, budget: budget.toLocaleString('th-TH') };
  return {
    name: `${sector}: ${t.project}`, who: t.who, persona: `ลูกค้าจาก${sector} ${t.persona}`,
    opening: json.opening.replace(/\{(\w+)\}/g, (_, k: string) => text[k] ?? ''),
    facts: Object.fromEntries(Object.entries(KEYS).map(([id, f]) => [id, { k: f.k, v: t.facts[id]![0]!, q: t.facts[id]![1]!, s: f.s }])),
    opt: t.opt, realism: '',
  };
}
