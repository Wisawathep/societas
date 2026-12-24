// Customer understanding brief: before a proposal the player sorts what the team "knows" about the
// client into fact, inference, assumption and open question. Guesses that are written down as
// guesses do no harm; guesses taken for facts can cost a little extra work later (James,
// 2026-12-24, idea 3 of 8). Content: src/content/brief.json.
import json from '../content/brief.json';
import { DOMAINS, domainOf, homework } from './domain';
import type { Client } from './projects';
import { placeOf } from './rng';
import type { GameState } from './state';

export type Label = 'fact' | 'infer' | 'guess' | 'ask';
export const LABELS = json.labels as Record<Label, { t: string; d: string }>;
export const LABEL_WHY = json.why as Record<Label, string>;
const GUESS = json.guess as Record<string, string>, INFER = json.infer as unknown as Record<string, [string, string]>;

type Facts = Record<string, { k: string; v: string }>;
type BriefClient = Partial<Client> & { facts?: Facts };
/** One statement: `k` client fact it is about ('users' and 'data' are about no fact), `a` right label, `l` the player's. */
export interface BriefRow { k: string; a: Label; t: string; from: string; l?: Label }
/** Kept on the deal as `br`. `c`: month the client confirmed the open points. */
export interface Brief { r: BriefRow[]; c?: number }
export interface BriefDeal { id: string; stage: string; facts: string[]; br?: Brief; [k: string]: unknown }

export const BRIEF = {
  /** Win chance per right label. */
  win: 0.01,
  /** Client facts one follow-up brings out. */
  confirm: 2,
  /** Chance that a hidden guess is wrong, extra work for each wrong one, most that count, and when it shows. */
  wrong: 0.5, extra: 0.02, max: 3, at: 0.5,
} as const;

const unknown = (d: BriefDeal, c: BriefClient) => Object.keys(c.facts ?? {}).filter((k) => !d.facts.includes(k));

/** After the first meeting and before the proposal; government bids work from the TOR instead. */
export const canBrief = (d: BriefDeal, c: BriefClient | undefined): boolean => d.stage === 'met' && !!c?.facts && c.type !== 'gov';

/** The statements to sort: 4-6, the same ones each time until the client tells more. */
export function briefRows(s: GameState, d: BriefDeal, c: BriefClient): BriefRow[] {
  const F = c.facts ?? {}, no = unknown(d, c), yes = Object.keys(F).filter((k) => d.facts.includes(k));
  const at = (x: string) => placeOf(`brief|${s.profile?.name}|${d.id}|${x}`);
  const mix = (l: string[]) => [...l].sort((a, b) => at(a) - at(b));
  const rows: BriefRow[] = mix(yes).slice(0, 2).map((k) => ({ k, a: 'fact', t: `${F[k]!.k}: ${F[k]!.v}`, from: json.from.fact }));
  // the business file gives an inference about this client, until the client says it
  const dom = domainOf(c), D = dom ? DOMAINS[dom] : undefined, left = mix(no);
  if (D && left.includes('pain') && homework(s, c).includes('flow')) {
    left.splice(left.indexOf('pain'), 1);
    rows.push({ k: 'pain', a: 'infer', t: `งานของลูกค้าน่าจะสะดุดที่ขั้น "${D.steps[D.weak]}"`, from: `แฟ้มความรู้ธุรกิจ${D.n}` });
  } else {
    const k = mix(yes).find((x) => INFER[x]);
    if (k) rows.push({ k: 'more', a: 'infer', t: INFER[k]![0], from: INFER[k]![1] });
  }
  const g = left.shift(), q = left.shift();
  if (g) rows.push({ k: g, a: 'guess', t: GUESS[g] ?? json.guessOther.replace('{k}', F[g]!.k), from: json.from.guess });
  rows.push({ k: 'users', a: 'guess', t: GUESS.users!, from: json.from.guess });
  rows.push(q ? { k: q, a: 'ask', t: json.ask.replace('{k}', F[q]!.k), from: json.from.ask } : { k: 'data', a: 'ask', t: json.askData, from: json.from.ask });
  return rows.sort((a, b) => at('row' + a.k) - at('row' + b.k));
}

/** Hand in the labels, once per deal. */
export function sortBrief(s: GameState, d: BriefDeal, c: BriefClient, labels: Readonly<Record<string, Label>>): boolean {
  if (s.over || d.br || !canBrief(d, c)) return false;
  const r = briefRows(s, d, c);
  if (r.some((x) => !labels[x.k])) return false;
  d.br = { r: r.map((x) => ({ ...x, l: labels[x.k]! })) };
  return true;
}

export const briefRight = (d: BriefDeal): number => d.br?.r.filter((x) => x.l === x.a).length ?? 0;
/** Change to the win chance: the client sees that the proposal separates what is known from what is not. */
export const briefWin = (d: BriefDeal | undefined): number => (d ? BRIEF.win * briefRight(d) : 0);

/** Facts a follow-up can bring out: only points the player knows are not settled yet. */
export const toConfirm = (d: BriefDeal, c: BriefClient): string[] => {
  const no = unknown(d, c);
  return (d.br?.r ?? []).filter((x) => x.l !== 'fact' && no.includes(x.k)).map((x) => x.k).slice(0, BRIEF.confirm);
};
/** Ask the client to confirm the open points: 1 time point, once per deal. Returns the facts told. */
export function confirmBrief(s: GameState, d: BriefDeal, c: BriefClient): string[] {
  const l = canBrief(d, c) && !s.over && s.ap >= 1 && !d.br?.c ? toConfirm(d, c) : [];
  if (!l.length) return l;
  s.ap -= 1; d.br!.c = s.month; d.facts.push(...l);
  return l;
}

/** Wrong guesses hidden in the contract. A guess listed as such in the proposal is settled with the client first. */
export function wrongGuesses(s: GameState, d: BriefDeal, c: BriefClient): number {
  if (!c.facts || !d.facts || c.type === 'gov') return 0;
  const no = unknown(d, c), hidden = d.br ? d.br.r.filter((x) => x.a !== 'fact' && x.l === 'fact' && !d.facts.includes(x.k)).map((x) => x.k) : no;
  return Math.min(BRIEF.max, hidden.filter((k) => placeOf(`guess|${s.profile?.name}|${d.id}|${k}`) < BRIEF.wrong).length);
}
