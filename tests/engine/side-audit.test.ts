// Fixed Side Story behaviour from the 2026-12-24 audit (findings SS-01 to SS-20).
import { describe, expect, it } from 'vitest';
import { content } from '../../src/content/side';
import * as SD from '../../src/engine/side';
import * as SM from '../../src/engine/sim';

const C = content() as unknown as { SSCH: Record<string, SD.Chapter>; SIMS: Record<string, SM.SimDef>; SACT: Record<string, SM.SimAction> };
const D = C.SIMS.ba_p1!, H: SM.SimHooks = { learn: () => {}, toast: () => {} };
/** Play a chapter with fixed options (content indexes) after some probes. */
const play = (id: string, opts: number[], probes: string[] = []) => {
  const c = C.SSCH[id]!, R = SD.startRun(id, c);
  probes.forEach((p) => expect(SD.probe(R, c, p)).toBe('ok')); R.ph = 'scene';
  opts.forEach((o) => { SD.pick(R, c, SD.visibleOptions(c.sc[R.i]!, R).indexOf(c.sc[R.i]!.o[o]!)); SD.next(R, c); });
  R.sc = SD.score(R);
  return R;
};

describe('chapter endings tell what the player did (SS-01)', () => {
  it('every chapter has three outcomes, and its extra sentences point at options that exist', () => {
    for (const [id, c] of Object.entries(C.SSCH)) {
      expect(c.end, id).toHaveLength(3);
      expect(c.endIf!.length, id).toBeGreaterThan(0);
      for (const e of c.endIf!) for (const [s, opts] of e.after) for (const o of opts) expect(c.sc[s]?.o[o], `${id} ${s} ${o}`).toBeTruthy();
      for (const e of c.endIf!) if (e.known !== undefined) { const [s, opts] = e.after.at(-1)!; for (const o of opts) expect(c.sc[s]!.o[o]!.need, id).toBeTruthy(); }
    }
  });
  it('never tells two different results of the same scene, on any path', () => {
    for (const [id, c] of Object.entries(C.SSCH)) {
      const one = c.endIf!.filter((e) => e.after.length === 1);
      one.forEach((a, i) => one.slice(i + 1).forEach((b) => {
        const [sa, oa] = a.after[0]!, [sb, ob] = b.after[0]!;
        if (sa !== sb || !oa.some((o) => ob.includes(o))) return;
        expect(a.known === undefined || a.known !== b.known || a.t !== b.t, `${id}: ${a.t}`).toBe(true);
      }));
    }
  });
  it('ops3: the waiting room and the bot limit are told only when they were chosen', () => {
    const c = C.SSCH.ops3!, room = play('ops3', [1, 1, 1, 1, 1], ['lock', 'fans']), none = play('ops3', [1, 1, 0, 1, 1], ['lock']), bot = play('ops3', [1, 2, 1, 1, 1], ['bot']);
    expect(SD.endText(c, room)).toContain('ห้องรอจะปล่อยคน'); expect(SD.endText(c, room)).not.toContain('บัญชีที่กดถี่');
    expect(SD.endText(c, none)).toContain('ไม่มีห้องรอ'); expect(SD.endText(c, bot)).toContain('บัญชีที่กดถี่');
  });
  it('an ending can depend on what was known: the ops1 rollback', () => {
    const c = C.SSCH.ops1!;
    expect(SD.endText(c, play('ops1', [2, 0, 1, 2, 1], ['rb']))).toContain('จบใน 4 นาที');
    expect(SD.endText(c, play('ops1', [2, 2, 1, 2, 1]))).toContain('เกือบชั่วโมง');
  });
});

describe('content numbers (SS-03 to SS-08, SS-12, SS-16 to SS-20)', () => {
  const t = (id: string) => JSON.stringify(C.SSCH[id]);
  it('match each other', () => {
    expect(t('am3')).toContain('95% ของตั๋วด่วน'); expect(t('am3')).toContain('ตอบตั๋วด่วน 90%');
    expect(t('ops1')).toContain('หนึ่งในสี่'); expect(t('ops3')).not.toContain('50,000 คน');
    expect(t('ops4')).toContain('ราว 100 บาท'); expect(t('qa3')).toContain('12,000 โดส'); expect(t('ux3')).not.toContain('600');
    expect(t('pm1')).toContain('PV 3.2 ล้าน, EV 2.4 ล้าน, AC 2.9 ล้าน');
    expect([(2.4 / 3.2).toFixed(2), (2.4 / 2.9).toFixed(2)]).toEqual(['0.75', '0.83']);
  });
  it('an option opened by a probe is worth process points (SS-08)', () => {
    for (const [id, c] of Object.entries(C.SSCH)) c.sc.forEach((s, i) => s.o.filter((o) => o.show).forEach((o) => {
      expect(Object.values({ ...o.d, ...o.y?.d }).reduce((a, v) => a + v, 0), `${id} ${i + 1}: ${o.l}`).toBeGreaterThan(0);
    }));
  });
});

describe('a half-played run survives a content change (SS-11)', () => {
  const save = (o: object): SD.SideSave => ({ v: 1, best: { sa1: { proc: 90, out: 80, g: 'S', at: 1 } }, cards: ['sa_adr'], cur: null, ...o });
  it('keeps a run that still fits, drops one that does not, and keeps grades, cards and unknown fields', () => {
    const cur = SD.startRun('sa1', C.SSCH.sa1!);
    expect(SD.openSave(save({ cur }), C.SSCH, C.SIMS)).toMatchObject({ dropped: false, SS: { cur: { ch: 'sa1' } } });
    for (const bad of [{ ...cur, i: 9 }, { ...cur, ch: 'gone' }, { ...cur, m: { old: 1 } }]) {
      const r = SD.openSave(save({ cur: bad, extra: 7 }), C.SSCH, C.SIMS)!;
      expect(r).toMatchObject({ dropped: true, SS: { cur: null, cards: ['sa_adr'], extra: 7 } });
      expect(r.SS.best.sa1!.g).toBe('S');
    }
  });
  it('checks the project sim too', () => {
    const sim = SM.start(D, 5);
    expect(SD.openSave(save({ sim }), C.SSCH, C.SIMS)!.dropped).toBe(false);
    expect(SD.openSave(save({ sim: { ...sim, items: { gone: {} } } }), C.SSCH, C.SIMS)).toMatchObject({ dropped: true, SS: { sim: null } });
    expect(SD.openSave(null, C.SSCH, C.SIMS)).toBeNull();
  });
});

describe('BA project', () => {
  const to = (w: number, seed = 5) => { const S = SM.start(D, seed); while (S.w < w) SM.endWeek(S, D); return S; };
  it('a request left unanswered for its week costs trust and scope (SS-09)', () => {
    const S = to(3), m = S.mail.find((x) => x.k === 'cr')!, T = structuredClone(S);
    SM.answer(T, D, T.mail.find((x) => x.k === 'cr')!.id, 'proc', H);
    SM.endWeek(S, D); SM.endWeek(T, D);
    expect(m.done).toBe(true); expect(S.cr.none).toBe(1); expect(T.cr.none).toBeUndefined();
    expect(S.st.dau!.sup).toBeLessThan(T.st.dau!.sup);
    const scope = (X: SM.SimState) => SM.score(X, D).ds.find(([k]) => k === 'scope')![1];
    expect(scope(T) - scope(S)).toBe(10);
  });
  it('a need found late costs one more point however the mail is answered (SS-13)', () => {
    const S = to(6), id = S.mail.find((x) => x.k === 'late')!.it!;
    expect(S.items[id]!.rw).toBe(1);
    SM.answer(S, D, S.mail.find((x) => x.k === 'late')!.id, 'now', H);
    expect(S.items[id]!.rw).toBe(1);
  });
  it('"all on plan" is found out on delivery day when little was delivered (SS-14)', () => {
    const end = (v: string) => { const S = to(8); SM.answer(S, D, S.mail.find((x) => x.k === 'status')!.id, v, H); while (!SM.endWeek(S, D).finished); return S.st.own!.sup; };
    expect(end('fine')).toBeLessThan(end('true'));
  });
  it('one clean story is not a quality product (SS-15), and late finds count half (SS-10)', () => {
    const S = to(9); S.items.n3!.built = 5;
    expect(SM.score(S, D).qual).toBeLessThan(30);
    const elicit = (w: number) => { const X = SM.start(D, 5); X.items.n1 = { ...X.items.n3!, disc: w }; return SM.score(X, D).ds[0]![1]; };
    expect(elicit(3)).toBeGreaterThan(elicit(5)); expect(elicit(5)).toBeGreaterThan(elicit(6));
  });
});
