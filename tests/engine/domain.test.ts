// Business domain research (src/engine/domain.ts): recognising a client's business, studying it,
// the advantage in the meeting, the proposal and the project, the small cost of skipping it,
// expertise and dependence on one market. Plus the BA's work flow map in Side Story.
import { describe, expect, it } from 'vitest';
import {
  DOMAIN, DOMAINS, SECTIONS, deepAsks, domainBid, domainFile, domainMix, domainMonth, domainOf, domainStart, domainWin, homework, oneMarket, research, sendAnalyst,
  type DomainState,
} from '../../src/engine/domain';
import type { GameState } from '../../src/engine/state';
import { clientPrompt, offlineReply } from '../../src/ai';
import CLIENTS from '../../src/content/legacy/CLIENTS.json';
import offline from '../../src/content/offline-clients.json';
import FIELD from '../../src/content/side/BA-FIELD.json';
import { content } from '../../src/content/side';
import * as SD from '../../src/engine/side';

type C = { name: string; type: string; facts?: Record<string, { v: string; q: string; s: string }> };
const cl = CLIENTS as unknown as Record<string, C>;
const co = (x: object = {}) => ({ month: 3, ap: 10, over: false, profile: { name: 'ก' }, team: [], deals: [], cards: [], queue: [], ...x }) as unknown as GameState;
const lead = { stage: 'qual' };
const env = (learn: string[] = []) => ({ client: (id: string) => cl[id.replace(/\d+$/, '')], projName: (id: string) => id, learn: (k: string) => { learn.push(k); } });
const ba = (x: object = {}) => ({ id: 'b', n: 'บี', r: 'Business Analyst (BA)', k: 3, s: 1, m: 70, as: '', ...x });
const full = (n = 0) => ({ f: Object.fromEntries(Object.keys(DOMAINS).map((k) => [k, { s: [...SECTIONS], n }])), ba: {} });

describe('domain content', () => {
  it('every domain is complete and names its law source', () => {
    for (const [k, D] of Object.entries(DOMAINS)) {
      expect(D.steps[D.weak], k).toBeTruthy();
      expect(D.law[0]![2], k).toMatch(/^https:/);
      expect(D.terms.length, k).toBe(3);
      for (const x of SECTIONS) expect(D.ask[x].length, k).toBeGreaterThan(30);
    }
  });
  it('recognises the fixed clients and every business a new client can have', () => {
    expect(Object.fromEntries(Object.entries(cl).map(([id, c]) => [id, domainOf(c)]))).toEqual({ clinic: 'health', gov: 'gov', startup: 'platform', factory: 'factory', district: 'gov' });
    const got = Object.fromEntries(Object.entries(offline.groups).flatMap(([g, G]) => Object.keys(G.sectors).map((name) => [name, domainOf({ name, type: g === 'govs' ? 'govs' : 'priv' })])));
    expect(Object.values(got)).not.toContain(null);
    expect(got).toMatchObject({ 'โรงเรียนกวดวิชา': 'edu', 'บริษัทนายหน้าประกัน': 'insurance', 'โรงพยาบาลชุมชน': 'health', 'โรงแรมบูทีค': 'hotel', 'สำนักงานจังหวัด': 'gov' });
    expect(domainOf({ name: 'บริษัท ก: ระบบ', type: 'priv' })).toBeNull();
    expect(domainOf({ name: 'บริษัท ก: ระบบ', type: 'priv', dom: 'food' })).toBe('food');
  });
});

describe('research', () => {
  it('costs the CEO a point per section, and the file serves the next client in the business', () => {
    const s = co();
    expect(research(s, lead, cl.clinic!, 'flow')).toBe(true);
    expect(research(s, lead, cl.clinic!, 'flow')).toBe(false);
    expect(s.ap).toBe(9);
    expect(homework(s, { name: 'คลินิกความงาม', type: 'priv' })).toEqual(['flow']);
    expect(research(s, { stage: 'proposed' }, cl.clinic!, 'law')).toBe(false);
    expect(research(co({ ap: 0 }), lead, cl.clinic!, 'law')).toBe(false);
  });
  it('a free analyst studies everything for one point, one client a month', () => {
    const s = co({ team: [ba()] });
    expect(sendAnalyst(s, lead, cl.factory!)?.n).toBe('บี');
    expect([s.ap, homework(s, cl.factory!).length]).toEqual([9, 3]);
    expect(sendAnalyst(s, lead, cl.clinic!)).toBeNull();
    s.month++;
    expect(sendAnalyst(s, lead, cl.clinic!)).not.toBeNull();
    expect(sendAnalyst(co({ team: [ba({ as: 'clinic' })] }), lead, cl.clinic!)).toBeNull();
  });
});

describe('the advantage of homework is large', () => {
  it('three deep questions bring out at least five facts of every client that can be met', () => {
    for (const [id, c] of Object.entries(cl)) {
      if (!c.facts) continue;
      const s = co({ dom: full() }), known: string[] = [];
      for (let a = deepAsks(s, c, known)[0], n = 0; a && n < 3; a = deepAsks(s, c, known)[0], n++) {
        const r = offlineReply(c.facts, a.q, a.keys);
        expect(r.revealed).toEqual(a.keys);
        a.keys.forEach((k) => expect(r.reply).toContain(c.facts![k]!.v));
        known.push(...a.keys);
      }
      expect(new Set(known).size, id).toBeGreaterThanOrEqual(5);
    }
    expect(deepAsks(co(), cl.clinic!, [])).toEqual([]);
  });
  it('raises the chance to win and the bid score', () => {
    expect(domainWin(co(), cl.clinic)).toBe(0);
    expect(domainWin(co({ dom: full() }), cl.clinic)).toBeCloseTo(0.15);
    expect(domainWin(co({ dom: full(4) }), cl.clinic)).toBeCloseTo(0.25);
    expect(domainBid(co({ dom: full() }), cl.gov)).toBe(7.5);
  });
  it('the AI client is told about it, and nothing changes without it', () => {
    const c = { persona: 'ป', facts: cl.clinic!.facts! }, t = [{ r: 'me', t: 'ถาม' }];
    expect(clientPrompt(c, t)).not.toContain('ศึกษาธุรกิจ');
    expect(clientPrompt(c, t, 2, ['pain', 'process'])).toContain('ต้องเล่าข้อมูลลับเหล่านี้ในคำตอบ: pain, process');
    expect(offlineReply(c.facts, 'นอกเรื่อง').revealed).toEqual([]);
  });
});

describe('month end', () => {
  const won = (id: string, x: object = {}, p: object = {}) => ({ id, stage: 'won', price: 500_000, wonM: 3, proj: { done: 0, effort: 40, q: 80, ...p }, ...x });
  it('skipping research costs a little work, once, and nothing else', () => {
    const s = co({ deals: [won('clinic', {}, { done: 20 })], cash: 5 }), lines: [string, number][] = [];
    domainMonth(s, lines, env()); domainMonth(s, lines, env());
    const p = (s.deals[0] as any).proj;
    expect(p.effort).toBe(42);
    expect(p.q).toBe(80); expect(s.cash).toBe(5);
    expect(lines).toHaveLength(1); expect(lines[0]![1]).toBe(0);
  });
  it('no extra work after research, nor in projects signed before this feature', () => {
    for (const s of [co({ dom: full(), deals: [won('clinic', {}, { done: 20 })] }), co({ deals: [won('clinic', { wonM: 1 }, { done: 20 })] })]) {
      domainMonth(s, [], env());
      expect((s.deals[0] as any).proj.effort).toBe(40);
    }
  });
  it('delivered projects become expertise once; ended contracts do not count', () => {
    const s = co({ deals: [won('clinic', {}, { done: 40 }), won('clinic2', { termd: 1 }, { done: 40 })] });
    domainMonth(s, [], env()); domainMonth(s, [], env());
    expect(domainFile(s, 'health')).toEqual({ s: [...SECTIONS], n: 1 });
    const p = { effort: 40, q: 80 }; domainStart(s, cl.clinic!, p);
    expect(p).toEqual({ effort: 38.8, q: 86 });
  });
  it('one market for most of the work: a warning first, later a slow market that ends', () => {
    const s = co({ month: 5, deals: ['clinic', 'clinic2', 'clinic3'].map((id) => won(id, { wonM: 5, dk: 0 })) }), learnt: string[] = [];
    expect(oneMarket(domainMix(s, env().client))?.k).toBe('health');
    const lines: [string, number][] = [];
    domainMonth(s, lines, env(learnt));
    expect(lines[0]![0]).toContain('100%'); expect(learnt).toContain('vertical');
    let slow = 0;
    for (let i = 0; i < 40; i++) {
      s.month++; s.deals.forEach((d) => { d.wonM = s.month; }); (s.dom as DomainState).warn = s.month;
      domainMonth(s, [], env());
      if ((s.dom as DomainState).slump) { slow++; expect(domainWin(s, cl.clinic)).toBeCloseTo(-DOMAIN.slump); }
    }
    expect(slow).toBeGreaterThan(2); expect(slow).toBeLessThan(30);
    s.deals = []; s.month += 4; domainMonth(s, [], env());
    expect((s.dom as DomainState).slump).toBeUndefined();
  });
});

describe('Side Story: the BA draws the work flow', () => {
  const ch = content().SSCH as unknown as Record<string, SD.Chapter & { mat: Record<string, unknown> }>;
  it('in all four chapters, after reading or watching; a right map helps, a later one half', () => {
    expect(Object.keys(FIELD)).toEqual(['ba1', 'ba2', 'ba3', 'ba4']);
    for (const id of Object.keys(FIELD)) {
      const X = ch[id]!, M = X.map!, right = M.steps.map((_, i) => i), ids = X.probes.map((p) => p.id);
      for (const k of [...M.from, ...Object.keys(X.mat)]) expect(ids, id).toContain(k);
      for (const k of Object.keys(M.m)) expect(X.m.map((m) => m[0]), id).toContain(k);
      for (const k of Object.keys(M.d)) expect(X.dims.map((m) => m[0]), id).toContain(k);
      for (let run = 0; run < 5; run++) expect([...SD.mapPlaces(SD.startRun(id, X), X, run)].sort()).toEqual(right);
      const a = SD.startRun(id, X), m0 = { ...a.m };
      expect(SD.drawMap(a, X, right, M.weak)).toBe('skip');
      SD.probe(a, X, M.from[0]!);
      expect(SD.drawMap(a, X, [...right].reverse(), M.weak)).toBe('order');
      expect(SD.drawMap(a, X, right, (M.weak + 1) % right.length)).toBe('weak');
      expect(a.m).toEqual(m0);
      expect(SD.drawMap(a, X, right, M.weak)).toBe('ok');
      expect(SD.drawMap(a, X, right, M.weak)).toBe('skip');
      const b = SD.startRun(id, X); SD.probe(b, X, M.from[0]!); SD.drawMap(b, X, right, M.weak);
      for (const [k, v] of Object.entries(M.m)) { expect(b.m[k]! - m0[k]!).toBe(v); expect(a.m[k]! - m0[k]!).toBe(Math.ceil(v / 2)); }
      for (const [k, v] of Object.entries(M.d)) expect(b.d[k]).toEqual([v, v]);
      b.ph = 'scene'; b.map = undefined; expect(SD.drawMap(b, X, right, M.weak)).toBe('skip');
    }
  });
});
