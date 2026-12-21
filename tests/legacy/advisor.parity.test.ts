// The mentor chat is React (src/ui/Advisor.tsx ChatBody). Its messages must match the build
// before the port (legacy/index.v10.html renderAdvChat) for chats over several months, every
// learning mode, lessons, AI answers and the typing indicator.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { ChatBody, type AdvMsg, type Tip } from '../../src/ui/Advisor';

describe('mentor chat matches the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    return d.innerHTML}`)(h);
  const base = L.getS() as Record<string, unknown>;
  const log: AdvMsg[] = [
    { m: 1, r: 'her', t: 'บทเรียน', k: 'runway' },
    { m: 1, r: 'me', t: 'ถาม <b>หนึ่ง</b>' },
    { m: 3, r: 'her', t: 'ตอบ', ai: 1, opts: [{ name: 'ก', risk: 'สูง', why: 'เพราะ' }, { name: 'ข', risk: 'แปลก' }, {}], pick: 'ก', cards: ['runway', 'nope', 'toc'] },
    { m: 4, r: 'me', t: 'เดือนนี้' },
    { m: 4, r: 'her', t: 'ไม่มีการ์ด', k: 'nope' },
  ];

  it('chats, modes, tips and the typing indicator (legacy renderAdvChat)', () => {
    for (const month of [1, 4, 6]) for (const mode of ['guided', 'real', 'blind']) for (const busy of [false, true]) for (const cash of [9e6, 50_000]) {
      L.setS({ ...base, month, cash, profile: { name: 'Co', color: 'red', mode }, advLog: log.map((x) => ({ ...x })) } as never);
      L.ev<(b: boolean) => void>('(b)=>{ADVBUSY=b;ADVSIG="";renderAdvChat(1)}')(busy);
      const old = L.ev<string>('document.getElementById("advMsgs").innerHTML');
      const tips = L.ev<() => Tip[]>('advTips')();
      const html = renderToStaticMarkup(createElement(ChatBody, { L: log, month, mode, tips, busy }));
      expect(norm(html), `${month} ${mode} ${busy} ${cash}`).toBe(norm(old));
    }
    L.ev('ADVBUSY=false');
  });
});
