// Achievement cards (legacy achCard) and the learning-goal chart (legacy lgSVG) are React now
// (src/ui/Achievements.tsx AchCard, src/ui/Learn.tsx LearnChart). Their markup must match the
// build before the port (legacy/index.v10.html), parsed in the same jsdom realm.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { AchCard } from '../../src/ui/Achievements';
import { LearnChart } from '../../src/ui/Learn';
import type { AchDef } from '../../src/store/bridge';

describe('achievement cards and learning chart match the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    // whitespace-only text between tags is layout only (legacy template line breaks)
    const walk=n=>{for(const c of [...n.childNodes]){if(c.nodeType===3&&!c.textContent.trim()&&(c.previousSibling||c.nextSibling))c.remove();else if(c.nodeType===1)walk(c)}};walk(d);
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    d.normalize();return d.innerHTML.replace(/&nbsp;/g,' ')}`)(h); // the baht sign has a no-break space now (review 2026-12-22 U11)
  const base = L.getS() as Record<string, unknown>;

  it('every achievement, locked, in progress and unlocked (legacy achCard)', () => {
    const ACH = L.ev<AchDef[]>('ACH');
    const states = [
      { month: 1 },
      { month: 30, cash: 9_000_000, team: Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, n: 'x', r: 'QA Engineer', k: 5, s: 1, m: 90 })), cards: ['toc', 'vrio'], port: [{ v: 3e6, ok: 1, seg: 'gov' }] },
    ];
    let n = 0;
    for (const st of states) for (const unlocked of [false, true]) {
      const ach: Record<string, number> = {};
      if (unlocked) ACH.forEach((a, i) => { if (i % 2) ach[a.id] = 1 + (i % 9); });
      L.setS({ ...base, profile: { name: 'Co', color: 'red', mode: 'guided' }, ...st, ach } as never);
      for (const a of L.ev<AchDef[]>('ACH')) {
        const old = L.ev<(a: AchDef) => string>('achCard')(a);
        expect(norm(renderToStaticMarkup(createElement(AchCard, { a, got: ach[a.id] }))), a.id).toBe(norm(old));
        n++;
      }
    }
    expect(n).toBeGreaterThan(150);
  });

  it('the learning-goal chart (legacy lgSVG)', () => {
    const hist = [
      [], [{ m: 1, lg: [10, 20, 30] }],
      [{ m: 1, lg: [10, null, 30] }, { m: 2 }, { m: 3, lg: [55, 60, null] }],
      Array.from({ length: 14 }, (_, i) => ({ m: i + 1, lg: [i * 7, i % 3 ? i * 5 : null, 100 - i * 3] })),
      [{ m: 4, lg: [null, null, 0] }, { m: 5, lg: [null, null, 100] }],
    ];
    for (const h of hist) {
      L.setS({ ...base, hist: h } as never);
      expect(norm(renderToStaticMarkup(createElement(LearnChart, { hist: h as never })))).toBe(norm(L.ev<() => string>('lgSVG')()));
    }
  });
});
