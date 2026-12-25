// Fixed Side Story behaviour from the 2026-12-25 audit (findings SS2-01 to SS2-09).
import { describe, expect, it } from 'vitest';
import { content } from '../../src/content/side';
import story from '../../src/content/side/STORY.json';
import field from '../../src/content/side/BA-FIELD.json';
import * as SD from '../../src/engine/side';
import * as SM from '../../src/engine/sim';

const C = content() as unknown as { SSCH: Record<string, SD.Chapter>; SIMS: Record<string, SM.SimDef> };

/** One way to play a chapter: the facts probed, the options picked (content indexes) and the outcome band. */
interface Path { f: string[]; o: number[]; e: 0 | 1 | 2; end: string; says: string[] }
/** Every way: each set of probes that fits the time, times every option on offer. */
function paths(id: string): Path[] {
  const c = C.SSCH[id]!, out: Path[] = [];
  for (let b = 0; b < 1 << c.probes.length; b++) {
    const set = c.probes.filter((_, i) => (b >> i) & 1);
    if (set.reduce((a, p) => a + p.c, 0) > c.time) continue;
    const R0 = SD.startRun(id, c); set.forEach((p) => SD.probe(R0, c, p.id)); R0.ph = 'scene';
    const walk = (R: SD.Run, o: number[], says: string[]) => {
      if (R.i >= c.sc.length) {
        const x = SD.score(R).out; R.sc = SD.score(R);
        out.push({ f: R.f, o, e: x < 45 ? 0 : x < 65 ? 1 : 2, end: SD.endText(c, R), says }); return;
      }
      const s = [...says, SD.sceneSay(c, R)];
      SD.visibleOptions(c.sc[R.i]!, R).forEach((opt, n) => {
        const Q: SD.Run = { ...R, m: { ...R.m }, d: Object.fromEntries(Object.entries(R.d).map(([k, v]) => [k, [...v] as [number, number]])), picks: [...R.picks], ...(R.got ? { got: [...R.got] } : {}) };
        SD.pick(Q, c, n); SD.next(Q, c); walk(Q, [...o, c.sc[R.i]!.o.indexOf(opt)], s);
      });
    };
    walk(R0, [], []);
  }
  return out;
}

describe('an ending never contradicts the choices (SS2-01, SS2-02)', () => {
  // chapter: sentence, and the paths on which it would be untrue
  const never: Record<string, [string, (p: Path) => boolean][]> = {
    qa4: [['พยาบาลอรพ้นข้อสงสัย', (p) => p.o[4] !== 0 || !p.f.includes('raw')], ['หลักฐานเรื่องบั๊กขึ้นโต๊ะประชุมแล้ว', (p) => !p.f.includes('raw')],
      ['พยาบาลอรยังถูกสงสัย', (p) => p.o[4] === 0 && p.f.includes('raw')], ['ความจริงออกมาในที่สุด', (p) => p.o[4] !== 0 || !p.f.includes('raw')]],
    ux2: [['หลุดระหว่างกรอกเหมือนเดิม', (p) => p.o[4] === 1]],
    pm2: [['ยังเสี่ยงถูกนับเป็นความล่าช้า', (p) => p.o[3] !== 0], ['ไม่ต้องแบกความล่าช้า', (p) => p.o[3] === 0]],
    pm3: [['ยังไม่ช่วยให้เร็วขึ้น', (p) => p.o[4] === 1]],
    pm4: [['งานเพิ่มกำลังเข้ามาในงวด', (p) => p.o[3] === 1], ['ไม่ทำให้งวด 2 ช้าลง', (p) => p.o[3] === 0]],
    ops2: [['ไม่มีใครมั่นใจว่าจะกู้', (p) => p.o[1] === 1]],
    ops3: [['รู้ว่าถ้าพังต้องทำอะไร', (p) => p.o[3] !== 1], ['ทีมพร้อมสำหรับวันขาย', (p) => p.o[2] === 0]],
    ba1: [['ใบเสนอราคายังไม่ชัดว่าแก้ปัญหาอะไร', (p) => p.o[0] === 1 && p.f.includes('goal')]],
    ba2: [['เฟสแรกเล็กพอทำทัน', (p) => p.o[1] === 2 || p.o[3] === 2]],
    dev2: [['ทีมกล้าแก้ต่อ', (p) => p.o[3] === 0]],
    dev3: [['ไฟล์เงินทั้ง 3 ไฟล์มีคนอ่านจริง', (p) => p.o[4] === 0]],
    dev4: [['ส่งฟรีจะเปิดหลังทดสอบตอนเช้า', (p) => p.o[4] === 2]],
    ux4: [['เว็บเปิดรับคน', (p) => p.o[4] === 0], ['เว็บเข้าถึงง่ายขึ้น', (p) => p.o[4] === 0]],
    sa2: [['พร้อมสำหรับคืนฝนตกหนัก ไม่ใช่', (p) => p.o[1] === 2]],
    sa3: [['โดยระบบเดิมยังทำงานต่อได้ตามปกติ', (p) => p.o[3] === 2]],
    sa4: [['ดีพอที่ผู้ร้องจะเชื่อใจ', (p) => p.o[4] === 0]],
  };
  it.each(Object.keys(never))('%s, on every path', (id) => {
    const all = paths(id), c = C.SSCH[id]!;
    expect(new Set(all.map((p) => p.e)).size, 'all three outcomes can still be reached').toBe(3);
    for (const e of [0, 1, 2]) expect(all.some((p) => p.end.startsWith(c.end![e]!)), `${id} end ${e}`).toBe(true);
    for (const a of c.endAlt ?? []) expect(all.some((p) => p.end.startsWith(a.t)), a.t).toBe(true);
    for (const [t, bad] of never[id]!) {
      expect([...c.end!, ...c.endIf!.map((x) => x.t)].some((x) => x.includes(t)), t).toBe(true);
      expect(all.find((p) => p.end.includes(t) && bad(p)), t).toBeUndefined();
    }
  });
  it('a claim the player may not have earned is not in the text at all (am3, sa2, qa1)', () => {
    const t = (id: string) => JSON.stringify(C.SSCH[id]);
    expect(t('am3')).not.toContain('ส่วนลดอยู่ในเพดาน'); expect(t('am3')).not.toContain('ยืนตามข้อเสนอเดิม');
    expect(t('sa2')).not.toContain('ผ่านที่ 100 เท่า'); expect(t('qa1')).not.toContain('เทศบาลยังไม่ได้ลองใช้');
  });
});

describe('scene openings follow earlier choices (SS2-04)', () => {
  it('on every path', () => {
    const has = (id: string, sc: number, t: string, bad: (p: Path) => boolean) => {
      const all = paths(id); expect(all.some((p) => p.says[sc]!.includes(t)), id).toBe(true);
      expect(all.find((p) => p.says[sc]!.includes(t) && bad(p)), id).toBeUndefined();
    };
    has('sa3', 4, 'ทำไมข้อมูลช้าหนึ่งวัน', (p) => p.o[3] === 2);
    has('sa4', 4, 'คุณปราณีไม่เซ็น', (p) => p.o[2] === 0);
    has('qa4', 2, 'บั๊กนี้หลุดมาได้ยังไง', (p) => !(p.o[0] === 1 && p.f.includes('raw')) && p.o[1] !== 0);
    has('ops2', 1, 'ล้มจริงด้วย', (p) => p.o[0] !== 1);
  });
});

describe('role story endings claim only what every player of that band has seen (SS2-03)', () => {
  const end = (r: keyof typeof story) => JSON.stringify(story[r].ending);
  it('no choice-dependent facts', () => {
    expect(end('am')).not.toMatch(/1 ปีด้วยส่วนลด|โมดูล/); expect(end('pm')).not.toMatch(/ปนอยู่|ตามหนังสือ/);
    expect(end('ops')).not.toMatch(/ห้องรอ|backup/); expect(end('dev')).not.toMatch(/applyPromoV1|flag/); expect(end('qa')).not.toContain('ให้ทุกตำบลในวันจันทร์หน้า');
  });
});

describe('the clinic (SS2-05, SS2-07)', () => {
  it('a month of appointments matches a day at one branch', () => {
    const t = JSON.stringify(field); expect(t).toContain(`นัดทั้งหมด ${(30 * 5 * 26).toLocaleString('en')} คิว ไม่มา ${(9 * 5 * 26).toLocaleString('en')} คิว`);
    expect(JSON.stringify(C.SSCH.ba2)).toContain('ราว 1,170 คิวต่อเดือน');
  });
  it('the good project ending needs the reminders that bring the missed appointments down', () => {
    const D = C.SIMS.ba_p1!, S = SM.start(D, 1), at = (out: number, built: number) => {
      S.items.n1 = { built } as never; S.end = { out } as never; return SM.endText(S, D);
    };
    expect(at(80, 5)).toBe(D.tx.end[2]); expect(at(80, 0)).toBe(D.tx.endCore!.t); expect(at(50, 0)).toBe(D.tx.end[1]); expect(at(30, 0)).toBe(D.tx.end[0]);
    delete S.items.n1; S.end = { out: 90 } as never; expect(SM.endText(S, D)).toContain('ยังไม่มีระบบเตือนนัด');
  });
});
