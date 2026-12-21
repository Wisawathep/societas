// Saved client meetings on the log page are React (src/ui/MeetingHistory.tsx MeetingList). The
// list must match the build before the port (legacy/index.v10.html loadMeets) for the same rows.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { MeetingList, type SavedMeeting } from '../../src/ui/MeetingHistory';

describe('meeting history matches the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    return d.innerHTML}`)(h);
  const CLIENTS = L.ev<Record<string, { who: string }>>('CLIENTS');
  const base = L.getS() as Record<string, unknown>;

  it('rows of this game only, SPIN counts, every speaker, unknown clients, empty', async () => {
    const all: (SavedMeeting & { at: number })[] = [
      { month: 3, client: 'clinic', run: 'r1', at: 3, qtypes: ['S', 'P', 'P', 'I', 'N', 'N', 'N'], turns: [{ r: 'me', t: 'สวัสดี <b>ครับ</b>' }, { r: 'them', t: 'ค่ะ' }, { r: 'sys', t: 'จบ' }, { r: 'x', t: '?' }] },
      { month: 2, client: 'ghost', run: 'r1', at: 2 },
      { month: 1, client: 'factory', run: 'r2', at: 1, qtypes: [], turns: [] },
    ];
    for (const run of ['r1', 'r2', 'r3', undefined]) {
      L.setS({ ...base, run } as never);
      L.ev<(r: object[]) => void>(`(rows)=>{db={collection:()=>({orderBy:()=>({limit:()=>({get:async()=>({docs:rows.map(r=>({data:()=>r}))})})})})}}`)(all);
      await L.ev<() => Promise<void>>('loadMeets')();
      const old = L.ev<string>('document.getElementById("meets").innerHTML');
      const rows = all.filter((m) => !run || m.run === run);
      const html = renderToStaticMarkup(createElement(MeetingList, { rows, who: (id: string) => (CLIENTS[id] || { who: id }).who }));
      expect(norm(html), String(run)).toBe(norm(old));
    }
  });
});
