// Portraits moved from legacy 26-screens.js to src/ui/portrait.ts (looks in src/content/portraits.json).
// The SVG strings must be identical to the build before the port (legacy/index.v10.html).
import { describe, expect, it } from 'vitest';
import { buildOracle } from './oracle-build';
import * as P from '../../src/ui/portrait';
import type { Look } from '../../src/ui/portrait';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Avatar, ClientAvatar, ExecAvatar, PersonCard } from '../../src/ui/Portraits';
import type { GameState } from '../../src/engine/state';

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

  // markup parsed in the oracle realm with attributes sorted (React writes them in another order)
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    return d.innerHTML}`)(h);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const html = (c: (p: any) => ReturnType<typeof Avatar>, p: object) => norm(renderToStaticMarkup(createElement(c, p)));

  it('React portraits: office cards, avatars, executives', () => {
    const s = L.getS() as unknown as GameState;
    const deals = [{ id: 'clinic', stage: 'won', proj: { ot: 1 } }, { id: 'factory', stage: 'won', proj: {} }];
    const team = ['', 'train', 'sales', 'clinic', 'factory', 'nope'].flatMap((as, j) => [
      { id: 'a' + j, n: 'สมชาย ' + j, r: 'Senior Developer', k: 3, s: 1, m: 70, h: 3, as },
      { id: 'b' + j, n: 'Mai<' + j, r: 'Project Manager (PM)', k: 2, s: 1, m: 40, h: 1, as },
      { id: 'c' + j, n: 'K' + j, r: 'Intern', k: 5, s: 1, m: 80, h: 2, as, leaving: j % 2 },
    ]);
    L.setS({ ...(s as object), month: 3, deals, team } as never);
    const g = L.getS() as unknown as GameState;
    team.forEach((p, i) => {
      expect(html(PersonCard, { s: g, p, i }), p.id).toBe(norm(L.ev<(p: unknown, i: number) => string>('pcard')(p, i)));
      expect(html(Avatar, { p })).toBe(norm(L.ev<(p: unknown) => string>('avatar')(p)));
    });
    for (const r of [...Object.keys(P.EXL), 'Nobody']) expect(html(ExecAvatar, { r })).toBe(norm(L.ev<(r: string) => string>('execAv')(r)));
    const CL = L.ev<Record<string, object>>('CLIENTS');
    for (const id of Object.keys(CL)) for (const [w, h] of [[undefined, undefined], [60, 72]])
      expect(html(ClientAvatar, { c: CL[id], id, w, h })).toBe(norm(L.ev<(...a: unknown[]) => string>('clientAv')(id, w, h)));
  });
});
