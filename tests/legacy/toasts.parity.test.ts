// Log and achievement toasts are React (src/ui/Toasts.tsx). What they show must match the build
// before the port (legacy/index.v10.html logToastShow, showToast).
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { AchToastView, LogToastView, type LogLine } from '../../src/ui/Toasts';

describe('toasts match the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    return d.innerHTML}`)(h);
  L.ev('document.getElementById("modal").classList.remove("open")');

  it('log toast: log lines, notices, more than 3', () => {
    const cases: LogLine[][] = [
      [{ t: 'จ้าง <A>', m: 3, ui: false }],
      [{ t: 'บันทึกแล้ว', m: 5, ui: true }, { t: 'อีกเรื่อง', m: 5, ui: true }],
      Array.from({ length: 6 }, (_, i) => ({ t: 'เรื่อง ' + i, m: 14, ui: i % 2 === 0 })),
    ];
    for (const q of cases) {
      L.ev<(q: LogLine[]) => void>('(q)=>{clearTimeout(LTT);clearTimeout(LTH);LTQ=q;logToastShow()}')(q);
      const old = L.ev<string>('document.getElementById("logToast").outerHTML');
      L.ev('clearTimeout(LTH)');
      expect(norm(renderToStaticMarkup(createElement(LogToastView, { q, out: false })))).toBe(norm(old));
    }
  });

  it('achievement toast', () => {
    const ATIER = L.ev<Record<string, [string, number]>>('ATIER');
    for (const a of L.ev<{ t: string; tr: string }[]>('ACH').slice(0, 12)) {
      L.ev<(a: object) => void>('(a)=>{clearTimeout(ATT);ATT=null;ATQ.length=0;ATQ.push(a);showToast()}')(a);
      const old = L.ev<string>('document.getElementById("achToast").outerHTML');
      L.ev('clearTimeout(ATT);ATT=null');
      const [tier, pts] = ATIER[a.tr]!;
      expect(norm(renderToStaticMarkup(createElement(AchToastView, { a: { t: a.t, tr: a.tr, tier, pts } })))).toBe(norm(old));
    }
  });
});
