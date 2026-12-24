// Small rules and content fixes of the 2026-12-22 review: LG-23, LG-26, LG-29, M2-M4, M6-M8, M12,
// M14, M16, L7, L9.
import { describe, expect, it } from 'vitest';
import { EVENTS, baseEvent, baseText, burnoutDue, stayChance, type EventEnv } from '../../src/engine/events';
import { moveBond, odGuaranteeFee } from '../../src/engine/government';
import { burn, newClose, payOperating, welfareFund, type Line } from '../../src/engine/finance';
import { offlineClient } from '../../src/engine/offline-clients';
import { readLater } from '../../src/engine/card-hooks';
import { CFG } from '../../src/engine/config';
import type { GameState } from '../../src/engine/state';
import * as SD from '../../src/engine/side';
import { parseGenClient } from '../../src/ai';
import { CARDS } from '../../src/content/cards';
import hooks from '../../src/content/card-hooks.json';
import offline from '../../src/content/offline-clients.json';
import { content } from '../../src/content/side';

const p = (n: string, m = 70, s = 40000, x: object = {}) => ({ id: n, n, r: 'Junior Developer', k: 2, s, m, tr: '', h: 1, as: '', ...x });
const co = (x: object = {}) => ({ month: 5, cash: 1_000_000, bonds: 0, loan: 0, odUsed: 0, equity: 0, profile: { office: 'cowork', name: 'ก' }, team: [p('ต้น'), p('มายด์')], deals: [], recv: [], inv: [], leads: [], cards: [], queue: [], fin: { rev: 0, cost: 0 }, ...x }) as unknown as GameState;
const env = (roll: number, x: Partial<EventEnv> = {}): EventEnv => ({
  rng: () => roll, client: () => ({ type: 'priv', who: 'ลูกค้า' }) as never, projName: (id) => id, money: (n) => String(Math.round(n)),
  rp() {}, repAdj() {}, xcost() {}, learn() {}, addRecv() {}, genClient() {}, addLead() {}, blkSet() {}, invPaid() {}, abandon() {}, repAll: () => 60, ...x,
});

describe('month lines add up to the cash (LG-23)', () => {
  it('bonds and the yearly guarantee fee each have a line', () => {
    const s = co({ od: 1, tcgM: 3, month: 15 }), lines: Line[] = [], c = newClose(s), cash = s.cash;
    c.lines = lines;
    moveBond(s, lines, 50_000, 'วาง'); moveBond(s, lines, -20_000, 'คืน'); moveBond(s, lines, 0, 'ไม่มี'); odGuaranteeFee(s, c);
    expect(s.bonds).toBe(30_000);
    expect(lines).toHaveLength(3);
    expect(lines.reduce((a, [, x]) => a + x, 0)).toBe(s.cash - cash);
    expect(c.cost).toBe(CFG.OD_LIMIT * 0.0175);
  });
});

describe('employee welfare fund (LG-29, M11)', () => {
  const team = (n: number) => Array.from({ length: n }, (_, i) => p('p' + i, 70, 40_000));
  it('starts in January 2027 for 10 employees, and doubles in 2032', () => {
    const f = (n: number, month: number) => welfareFund(co({ team: team(n), month }));
    expect([f(10, 12), f(9, 13), f(10, 13), f(10, 72), f(10, 73)]).toEqual([0, 0, 1000, 1000, 2000]);
  });
  it('is paid with the salaries and counted in the monthly outgoings', () => {
    const s = co({ team: team(10), month: 13 }), c = newClose(s), cash = s.cash;
    payOperating(s, c);
    expect(c.lines).toContainEqual(['กองทุนสงเคราะห์ลูกจ้างส่วนนายจ้าง', -1000]);
    expect(c.learn).toContain('ewf');
    expect(c.lines.reduce((a, [, x]) => a + x, 0)).toBe(s.cash - cash);
    expect(burn(s) - burn(co({ team: team(10), month: 12 }))).toBe(1000);
  });
});

describe('events (LG-26, M2-M4, M6, M14, M16, L7)', () => {
  it('an empty company cannot burn out', () => {
    expect(burnoutDue(co({ team: [] }))).toBe(false);
    expect(burnoutDue(co({ team: [p('a', 30)] }))).toBe(true);
    expect(burnoutDue(co())).toBe(false);
  });
  it('names the people of this company, and leaves no placeholder', () => {
    const team = [p('สมศรี', 20), p('วิชัย', 60)];
    expect(baseText(co({ team }), 'burnout')!.b).toContain('สมศรี');
    for (const v of ['counter', 'talk', 'let']) for (const roll of [0, 0.99]) {
      const out = baseEvent(co({ team: team.map((x) => ({ ...x })), poachId: 'วิชัย' }), 'poach', v, env(roll));
      expect(out, v).toContain('วิชัย'); expect(out).not.toMatch(/\{/);
    }
    expect(JSON.stringify(EVENTS)).not.toMatch(/พี่ต้น|มายด์/);
  });
  it('a poached employee can leave after either offer, more often with low morale (M16)', () => {
    for (const v of ['counter', 'talk'] as const) {
      expect(stayChance(v, 85)).toBeGreaterThan(stayChance(v, 25));
      expect(stayChance(v, 100)).toBeLessThan(1);
      const s = co({ poachId: 'ต้น' }); baseEvent(s, 'poach', v, env(0.99));
      expect(s.team.map((x) => x.n)).toEqual(['มายด์']);
      const k = co({ poachId: 'ต้น', team: [p('ต้น', 95), p('มายด์')] }); baseEvent(k, 'poach', v, env(0));
      expect(k.team[0]!.m).toBeGreaterThanOrEqual(95);
    }
  });
  it('free extra work shows its real size and why it is smaller (M4)', () => {
    const d = (ko?: object) => ({ id: 'clinic', stage: 'won', price: 5e5, wonM: 1, ko, proj: { done: 1, effort: 30, q: 70 } });
    const free = (x: object) => baseEvent(co(x), 'cr', 'free', env(0));
    expect(free({ deals: [d()] })).toContain('5 แต้มงานโดย');
    expect(free({ deals: [d({ scope: 1 })] })).toMatch(/2 แต้มงาน \(น้อยลงเพราะตกลงขอบเขต/);
    expect(free({ deals: [d({ scope: 1 })], team: [p('บี', 70, 40000, { r: 'Business Analyst (BA)', as: 'clinic' })] })).toMatch(/1 แต้มงาน \(.*BA และ/);
  });
  it('money that moves to next month is always announced (M6)', () => {
    for (const v of ['wait', 'call']) {
      const s = co({ recv: [{ id: 'clinic', l: 'งวด', a: 100_000, v: 7000, m: 5 }] });
      const out = baseEvent(s, 'late', v, env(0.9));
      expect((s.recv as { m: number }[])[0]!.m).toBe(6);
      expect(out).toContain('107000'); expect(out).toContain('เดือน 6');
    }
  });
  it('the investor introduces a client only when there is one (L7)', () => {
    let added = 0; const e = env(0, { addLead: () => { added++; } });
    expect(baseEvent(co(), 'investor', 'honest', e)).not.toContain('แนะนำลูกค้า');
    expect(baseEvent(co({ leads: ['factory'] }), 'investor', 'honest', e)).toContain('แนะนำลูกค้า');
    expect(added).toBe(1);
  });
});

describe('clients without AI (M8)', () => {
  it('every business has facts of its own kind, and passes the check for AI clients', () => {
    const pains = new Map<string, string>();
    for (const [g, G] of Object.entries(offline.groups)) for (const [sector, set] of Object.entries(G.sectors)) {
      const c = parseGenClient(offlineClient(g, sector, 450_000))!;
      expect(c, sector).not.toBeNull();
      expect(Object.keys(c.facts)).toEqual(['process', 'pain', 'impact', 'value', 'dm']);
      expect(c.opening).toContain('450,000'); expect(JSON.stringify(c)).not.toMatch(/\{\w+\}|undefined/);
      pains.set(set, c.facts.pain!.v);
    }
    expect(new Set(pains.values()).size).toBe(Object.keys(offline.sets).length);
    expect(parseGenClient(offlineClient('corp', 'ธุรกิจใหม่', 1e6))).not.toBeNull();
  });
});

describe('cards for actions (L9)', () => {
  it('gives one unknown card per action, only when it fits', () => {
    for (const k of Object.values(hooks).flat()) expect(CARDS[k], k).toBeTruthy();
    const s = co();
    expect(readLater(s, 'meet', { clientType: 'startup' })).toBe('challenger');
    expect(readLater(s, 'meet', { clientType: 'priv' })).toBe('buying');
    s.cards.push('buying'); expect(readLater(s, 'meet', { clientType: 'priv' })).toBe('challenger');
    expect(readLater(s, 'annualdo')).toBeNull(); // no profit yet, two people
    expect(readLater(co({ fin: { rev: 2, cost: 1 } }), 'annualdo')).toBe('dividend');
    expect(readLater(s, 'ev', { event: 'broker' })).toBe('ethics');
    expect(readLater(s, 'close')).toBeNull();
  });
});

describe('ops1: the rollback works only when it was repaired (M12)', () => {
  const C = (content() as unknown as { SSCH: Record<string, SD.Chapter> }).SSCH.ops1!;
  const play = (second: number) => {
    const R = SD.startRun('ops1', C); SD.probe(R, C, 'rb');
    SD.pick(R, C, 0); SD.next(R, C);
    const all = SD.visibleOptions(C.sc[1]!, R); SD.pick(R, C, all.indexOf(C.sc[1]!.o[second]!)); SD.next(R, C);
    SD.pick(R, C, SD.visibleOptions(C.sc[2]!, R).indexOf(C.sc[2]!.o[1]!));
    return R.last!;
  };
  it('knowing about the broken script is not enough', () => {
    expect(play(0).r).toContain('ที่ซ่อมแล้ว');
    expect(play(3).r).not.toContain('ที่ซ่อมแล้ว');
    expect(play(3).kn).toBe(false);
  });
  it('the preparation scene leaves a choice without any probe', () => {
    expect(C.sc[1]!.o.filter((o) => !o.show).length).toBeGreaterThanOrEqual(2);
  });
});

describe('investigating is a choice in every chapter (M13)', () => {
  it('no chapter has time for every probe', () => {
    for (const [id, c] of Object.entries((content() as unknown as { SSCH: Record<string, SD.Chapter> }).SSCH)) expect(c.probes.reduce((a, x) => a + x.c, 0), id).toBeGreaterThan(c.time);
  });
});

describe('one word for "project" (L11)', () => {
  const files = import.meta.glob(['../../src/**/*.{ts,tsx,js,json,html}'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const side = (f: string) => /\/(content|ui)\/side\//.test(f);
  it('is โครงการ in the CEO game and โปรเจค in Side Story', () => {
    const wrong = Object.entries(files).filter(([f, text]) => /โปรเจ(กต์|็|ค์)/.test(text) || text.includes(side(f) ? 'โครงการ' : 'โปรเจค')).map(([f]) => f);
    expect(Object.keys(files).filter(side).length).toBeGreaterThan(5);
    expect(wrong).toEqual([]);
  });
});

describe('card sources (L10)', () => {
  type Card = { t: string; th: string; src?: string };
  const cards: [string, Card][] = Object.entries(CARDS) as [string, Card][];
  const walk = (x: unknown): void => {
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) { if (v && typeof v === 'object' && 't' in v && 'th' in v) cards.push([k, v as Card]); walk(v); }
  };
  walk(content());
  it('every CEO and Side Story card links to a page, not to a site front page', () => {
    // these sites are the document itself
    const whole = new Set(['agilemanifesto.org', 'top10.owasp.org']);
    expect(cards.length).toBeGreaterThan(220);
    for (const [k, c] of cards) {
      const u = new URL(c.src ?? 'none:');
      expect(u.protocol, k).toBe('https:');
      if (!whole.has(u.hostname)) expect(u.pathname + u.search, k).toMatch(/[a-z0-9]{2}|\?p=\d/i);
    }
  });
  it('a Side Story card has the same source in every chapter', () => {
    const seen = new Map<string, string | undefined>();
    for (const [k, c] of cards.slice(Object.keys(CARDS).length)) { if (seen.has(k)) expect(c.src, k).toBe(seen.get(k)); seen.set(k, c.src); }
  });
});
