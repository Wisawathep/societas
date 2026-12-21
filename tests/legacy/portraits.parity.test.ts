// Portraits moved from legacy 26-screens.js to src/ui/portrait.ts (looks in src/content/portraits.json).
// The SVG strings must be identical to the build before the port (legacy/index.v10.html).
import { describe, expect, it } from 'vitest';
import { buildOracle } from './oracle-build';
import * as P from '../../src/ui/portrait';
import type { Look } from '../../src/ui/portrait';

describe('portraits match the v10 build', async () => {
  const L = await buildOracle('v10');
  const old = L.ev<(o: Look) => string>('portrait');

  it('look tables are unchanged', () => {
    expect(P.PLOOK).toEqual(L.ev('PLOOK'));
    expect(P.CLOOK).toEqual(L.ev('CLOOK'));
    expect(P.EXL).toEqual(L.ev('EXL'));
    expect(P.CLAB).toEqual(L.ev('CLAB'));
    for (const s of ['', 'a', 'สมชาย ใจดี', 12345, undefined]) expect(P.hsh(s)).toBe(L.ev<(s: unknown) => number>('hsh')(s));
  });

  it('every look, gesture and option', () => {
    const looks: Look[] = [
      ...Object.values(P.PLOOK).flat(), ...Object.values(P.CLOOK).flat(), ...Object.values(P.EXL),
      { hair: 'slick', bacc: ['suit'], g: 'steeple', tie: '#123456' }, {}, { hair: 'nope', hacc: ['x'], bacc: ['y'] },
    ];
    const arms = [undefined, '', 'nope', ...Object.keys(P.P_GEST)];
    const opts: Look[] = [{}, { w: 84, h: 101, anim: 'idle', d: '-1.2s' }, { flip: 1, sweat: 1, tilt: 7, lean: -3 }, { anim: 'win', tie: '#fff', flip: 0 }];
    let n = 0;
    for (const l of looks) for (const arm of arms) for (const o of opts) {
      const x = { ...l, ...o, ...(arm === undefined ? {} : { arm }) };
      expect(P.portrait(x)).toBe(old(x)); n++;
    }
    expect(n).toBeGreaterThan(1000);
  });

  it('avatars, client kinds and the CEO look', () => {
    const roles = [...Object.keys(P.PLOOK), 'Intern'];
    for (const r of roles) for (const n of ['ก้อง', 'Mai', 'สมหญิง รักงาน'])
      for (const [w, h] of [[undefined, undefined], [60, 72]] as const) {
        const p = { r, n, id: n.length };
        expect(P.avatar(p, w, h)).toBe(L.ev<(...a: unknown[]) => string>('avatar')(p, w, h));
      }
    const clients = L.ev<Record<string, { name?: string; who?: string; type?: string }>>('CLIENTS');
    const extra: Record<string, { name?: string; who?: string; type?: string }> = {
      a: { name: 'โรงพยาบาลเอ' }, b: { name: 'คลังสินค้า' }, c: { type: 'st' }, d: { type: 'govs', who: 'ปลัด' },
      e: { name: 'ร้านกาแฟ <b>"x"</b>' }, f: {}, g: { name: 'Marketplace', who: 'คุณเอ' },
    };
    for (const [id, c] of [...Object.entries(clients), ...Object.entries(extra)]) {
      expect(P.cKind(c, id), id).toBe(L.ev<(c: unknown, i: string) => string>('cKind')(c, id));
      L.ev<(i: string, c: unknown) => void>('(i,c)=>{CLIENTS[i]=c}')(id, c);
      expect(P.cLook(c, id)).toEqual(L.ev<(i: string) => unknown>('cLook')(id));
      expect(P.clientAv(c, id)).toBe(L.ev<(...a: unknown[]) => string>('clientAv')(id));
      expect(P.clientAv(c, id, 70, 84)).toBe(L.ev<(...a: unknown[]) => string>('clientAv')(id, 70, 84));
    }
    for (const color of [undefined, 'red', 'nope']) {
      const s = L.getS();
      L.setS({ ...s, profile: color ? { ...(s.profile as object), color } : null });
      const colors = L.ev<Record<string, string>>('COLORS');
      expect(P.ceoLook((color && colors[color]) || 'var(--hot)')).toEqual(L.ev<() => unknown>('ceoLook')());
    }
  });
});
