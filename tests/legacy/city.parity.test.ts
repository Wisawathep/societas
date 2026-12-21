// City backgrounds moved from legacy 27-*.js (citySVG, cityHQ) to src/ui/City.tsx. Each skyline,
// and the HQ after legacy cityHQ() for a game state, must match the build before the port
// (legacy/index.v10.html). React adds two plain <g> wrappers around the static layers, and legacy
// cached the HQ windows in a data-k attribute; both are dropped before comparing.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { CitySvg, hqLook, type CityKind } from '../../src/ui/City';
import type { GameState } from '../../src/engine/state';

describe('city backgrounds match the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    for(const g of [...d.querySelectorAll('svg > g')])if(!g.attributes.length)g.replaceWith(...g.childNodes);
    d.querySelectorAll('.hqw').forEach(g=>g.removeAttribute('data-k'));
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    return d.innerHTML}`)(h);
  const COLORS = L.ev<Record<string, string>>('COLORS');
  const sel: Record<CityKind, string> = { game: '#city', title: '.tcity', head: '.hcity' };
  const base = L.getS() as Record<string, unknown>;

  it('every skyline and the HQ for many game states (legacy citySVG + cityHQ)', () => {
    let n = 0;
    for (const team of [0, 1, 3, 8, 15]) for (const month of [1, 4, 30]) for (const color of [...Object.keys(COLORS).slice(0, 2), 'nope']) for (const name of ['ACME', 'บริษัทชื่อยาวมากเกินสิบแปดตัวอักษร', '']) {
      const s = { ...base, month, team: Array.from({ length: team }, (_, i) => ({ id: 'p' + i })), profile: { name, color } };
      L.setS(s as never);
      L.ev<() => void>('cityHQ')();
      const look = hqLook(L.getS() as unknown as GameState, (id) => COLORS[id]);
      for (const t of ['game', 'head', 'title'] as const) {
        const old = L.ev<(q: string) => string>('(q)=>document.querySelector(q).innerHTML')(sel[t]);
        expect(norm(renderToStaticMarkup(createElement(CitySvg, { t, look: t === 'title' ? null : look }))), `${t} ${team} ${month} ${color} ${name}`).toBe(norm(old));
        n++;
      }
    }
    expect(n).toBeGreaterThan(100);
  }, 120_000);
});
