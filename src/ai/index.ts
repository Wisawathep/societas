// Typed AI calls. The game engine decides every number; the AI only role-plays, advises and
// writes text. Each reply from `sample` is checked here before the game uses it: wrong types,
// unknown keys and over-long text are dropped or cut, and anything unusable gives null so the
// caller falls back to its offline text (as the legacy build did inline).

/** The artifact runtime's sample capability (only the JSON call is used). */
export interface SampleCap { json(prompt: string, opts?: { cache?: boolean; modelTier?: string; signal?: AbortSignal }): Promise<unknown> }

export type AskResult = { ok: true; data: unknown } | { ok: false; revoked: boolean };

/** How long to wait for an answer. The first call also waits for the user's consent, so not too short. */
export const AI_WAIT = 45_000;

/**
 * One JSON request. `revoked` is true when the user withdrew the AI permission (stop asking). No
 * answer in time is a failed request, so callers go on with their offline text (review F7).
 */
export async function askJson(sample: SampleCap | null, prompt: string, ms = AI_WAIT): Promise<AskResult> {
  if (!sample) return { ok: false, revoked: false };
  const stop = new AbortController();
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, no) => { t = setTimeout(() => { no(new Error('timeout')); stop.abort(); }, ms); });
    return { ok: true, data: await Promise.race([sample.json(prompt, { cache: false, modelTier: 'quick', signal: stop.signal }), timeout]) };
  } catch (e) {
    return { ok: false, revoked: !!e && (e as { code?: string }).code === 'not_granted' };
  } finally {
    clearTimeout(t);
  }
}

const obj = (x: unknown): Record<string, unknown> | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : null);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const cut = (x: unknown, n: number): string => String(x ?? '').slice(0, n);

export type Risk = 'ต่ำ' | 'กลาง' | 'สูง';
export interface AiOption { name: string; risk: Risk; why: string }
const risk = (x: unknown): Risk => (x === 'ต่ำ' || x === 'สูง' ? x : 'กลาง');
const options = (x: unknown): AiOption[] =>
  arr(x).slice(0, 3).map((o) => { const r = obj(o) || {}; return { name: cut(r.name, 120), risk: risk(r.risk), why: cut(r.why, 300) }; });

export type QType = 'S' | 'P' | 'I' | 'N' | 'X';
export interface ClientReply { reply: string; revealed: string[]; qtype: QType }
/** Client NPC in a discovery meeting. Only facts the client really has can be revealed. */
export function parseClientReply(raw: unknown, factKeys: readonly string[]): ClientReply | null {
  const r = obj(raw);
  if (!r || typeof r.reply !== 'string') return null;
  const revealed = [...new Set(arr(r.revealed).filter((k): k is string => typeof k === 'string' && factKeys.includes(k)))];
  const qtype = typeof r.qtype === 'string' && /^[SPINX]$/.test(r.qtype) ? (r.qtype as QType) : 'X';
  return { reply: cut(r.reply, 800), revealed, qtype };
}

export interface ExecAnswer { answer: string; numbers: string[]; options: AiOption[] }
/** CFO/COO/Sales/HR/CTO answer in the meeting room. */
export function parseExecAnswer(raw: unknown): ExecAnswer | null {
  const r = obj(raw);
  if (!r || typeof r.answer !== 'string') return null;
  return { answer: cut(r.answer, 1200), numbers: arr(r.numbers).slice(0, 5).map((n) => cut(n, 120)), options: options(r.options) };
}

export interface AdvisorAnswer { answer: string; options: AiOption[]; pick: string; cards: string[] }
/** Mentor (คุณอรุณี) answer. Card ids are kept only if the card exists. */
export function parseAdvisor(raw: unknown, hasCard: (id: string) => boolean): AdvisorAnswer | null {
  const r = obj(raw);
  if (!r || typeof r.answer !== 'string') return null;
  return {
    answer: cut(r.answer, 600), options: options(r.options), pick: r.pick ? cut(r.pick, 300) : '',
    cards: arr(r.cards).filter((k): k is string => typeof k === 'string' && hasCard(k)).slice(0, 3),
  };
}

export interface GenFact { k: string; v: string; q: string; s: 'S' | 'P' | 'I' | 'N' }
export interface GenClient { name: string; who: string; persona: string; opening: string; realism: string; facts: Record<string, GenFact>; opt: { over: string; basic: string; fit: string } }
/**
 * AI-written client from a template. The game fixes budget, rules and effort; the AI writes the
 * story. Needs a name, a pain fact, a decision-maker fact and a fitting scope option, else null.
 */
export function parseGenClient(raw: unknown): GenClient | null {
  const g = obj(raw), F = obj(g?.facts), O = obj(g?.opt);
  if (!g || typeof g.name !== 'string' || !F || !F.pain || !F.dm || !O || !O.fit) return null;
  const facts: Record<string, GenFact> = {};
  Object.entries(F).slice(0, 6).forEach(([k, f0], i) => {
    const f = obj(f0);
    if (!f || !f.v) return;
    const s = typeof f.s === 'string' && /^[SPIN]$/.test(f.s) ? (f.s as GenFact['s']) : 'S';
    // keys like Thai words clean to '': give each its own key instead of all landing on 'x'
    let key = k.replace(/\W/g, '') || 'x' + i;
    while (facts[key]) key += '_';
    facts[key] = { k: cut(f.k, 40), v: cut(f.v, 220), q: cut(f.q || 'เรื่อง' + String(f.k ?? '') + 'เป็นยังไงบ้างครับ', 140), s };
  });
  // the proposal and the hidden "fit" scope need a real pain and decision maker (review bugs #13)
  if (!facts.pain || !facts.dm || Object.keys(facts).length < 3) return null;
  return {
    name: cut(g.name, 80), who: cut(g.who, 60), persona: cut(g.persona, 300), opening: cut(g.opening, 300), realism: cut(g.realism, 240), facts,
    opt: { over: cut(O.over, 90), basic: cut(O.basic, 90), fit: cut(O.fit, 90) },
  };
}
