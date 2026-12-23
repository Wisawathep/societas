// Side Story project sim rules (src/engine/sim.ts) vs the build before the port
// (legacy/index.v10.html: simStart, simAct, simItem, simAns, simEndWeek, simFinish). Random
// players make the same moves on both, from the same sim seed; after every move the whole sim
// state, the result box, toasts and the Side Story cards must match.
import { describe, expect, it } from 'vitest';
import { oneWordIn } from './oracle';
import { buildOracle } from './oracle-build';
import { content } from '../../src/content/side';
import * as SM from '../../src/engine/sim';
import type { SideSave } from '../../src/engine/side';
import { mulberry32 } from '../../src/engine/rng';

describe('project sim rules match the v10 build', async () => {
  const L = await buildOracle('v10');
  const { SIMS, SACT } = oneWordIn(content()) as unknown as { SIMS: Record<string, SM.SimDef>; SACT: Record<string, SM.SimAction> };
  L.ev('ssSave=()=>{};ssRender=()=>{};scrollTo=()=>{};globalThis.__T=[];ssToast=m=>__T.push(m)');
  // the PDPA fact was corrected after v10 (review finding S15): give the old build today's text
  L.ev<(t: string) => void>("(t)=>{SIMS.ba_p1.needs.find(n=>n.id==='n9').f=t}")((SIMS.ba_p1 as unknown as { needs: { id: string; f: string }[] }).needs.find((n) => n.id === 'n9')!.f);
  const json = <T,>(code: string): T => L.ev<() => T>(`()=>JSON.parse(JSON.stringify(${code}))`)();

  it('random BA projects play out the same', () => {
    const r = mulberry32(11);
    const D = SIMS.ba_p1!;
    let moves = 0, finished = 0;
    const grades = new Set<string>();
    for (let game = 0; game < 120; game++) {
      const seed = 7 + Math.floor(r() * 99999);
      L.ev('SSON=true;SS={v:1,best:{},cards:[],cur:null,runs:0};SIM=null;SIMR=null;__T.length=0');
      L.ev<(id: string) => void>('simStart')('ba_p1');
      L.ev<(s: number) => void>('(s)=>{SIM.rs=s}')(seed);
      const SS: SideSave = { v: 1, best: {}, cards: [], cur: null, runs: 0 };
      const toasts: string[] = [];
      const H: SM.SimHooks = { learn: (k) => { if (k && !SS.cards.includes(k)) SS.cards.push(k); }, toast: (m) => toasts.push(m) };
      let S = SM.start(D, seed), res: SM.SimResult | null = null, done = false;
      // style of this player: how often it talks, writes specs, ends weeks
      const pEnd = 0.15 + r() * 0.3, pSpec = r();
      for (let guard = 0; guard < 400 && !done; guard++) {
        const x = r();
        let what: string;
        if (x < pEnd) {
          what = 'week';
          L.ev('simEndWeek()');
          const w = SM.endWeek(S, D); res = w.res;
          if (w.finished) { SM.finish(SS, S, D, 0, H.learn); res = null; done = true; }
        } else if (x < pEnd + 0.25) {
          const keys = ['iv', ...Object.keys(SACT)], a = keys[Math.floor(r() * keys.length)]!;
          const arg = a === 'iv' ? D.st[Math.floor(r() * D.st.length)]!.id : undefined;
          what = `act ${a} ${arg ?? ''}`;
          L.ev<(a: string, b?: string) => void>('simAct')(a, arg);
          res = SM.act(S, D, SACT, a, arg, H) ?? res;
        } else if (x < pEnd + 0.25 + 0.3 * (0.5 + pSpec)) {
          const ids = S.order, id = ids[Math.floor(r() * ids.length)]!, a = ['story', 'ac', 'cut', 'story', 'ac'][Math.floor(r() * 5)]!;
          what = `item ${a} ${id}`;
          L.ev<(a: string, id: string) => void>('simItem')(a, id);
          SM.item(S, D, a, id, H);
        } else {
          const pend = S.mail.filter((m) => !m.done && m.opts);
          if (!pend.length) continue;
          const m = pend[Math.floor(r() * pend.length)]!, o = m.opts![Math.floor(r() * m.opts!.length)]!;
          what = `answer ${m.k} ${o[0]}`;
          L.ev<(id: string, v: string) => void>('simAns')(m.id, o[0]);
          res = SM.answer(S, D, m.id, o[0], H) ?? res;
        }
        moves++;
        const at = `game ${game} move ${guard} ${what}`;
        if (done) {
          const old = json<{ last: SM.SimState; sim: unknown; best: SideSave['best'] }>('{last:SS.simLast,sim:SS.sim,best:SS.best}');
          // The score weighs spec by delivered value and gives no quality for nothing built, and the
          // grade is capped (review 2026-12-22 LG-18): work out the new score from the legacy one.
          const e = old.last.end!, ob0 = old.best.ba_p1!, built = Object.values(old.last.items).some((x) => x.built);
          const spec = e.ds.find((x) => x[0] === 'spec')!, k = Math.min(1, e.value / 60);
          expect(Math.abs(S.end!.ds.find((x) => x[0] === 'spec')![1] - spec[1] * k), at).toBeLessThanOrEqual(1);
          spec[1] = S.end!.ds.find((x) => x[0] === 'spec')![1];
          e.proc = Math.round(e.ds.reduce((a, x) => a + x[1], 0) / 4);
          if (!built) e.qual = 0;
          e.out = Math.round((e.value + e.trust + e.qual) / 3);
          Object.assign(ob0, { proc: e.proc, out: e.out, g: SM.simGrade(e) });
          expect(S, at).toEqual(old.last);
          expect(old.sim).toBeNull();
          const b = SS.best.ba_p1!, ob = old.best.ba_p1!;
          expect({ ...b, at: 0 }, at).toEqual({ ...ob, at: 0 });
          grades.add(b.g); finished++;
        } else expect(S, at).toEqual(json<SM.SimState>('SIM'));
        expect(res, at).toEqual(json('SIMR'));
        expect(SS.cards, at).toEqual(json('SS.cards'));
        expect(toasts, at).toEqual(json('__T'));
      }
    }
    expect(finished).toBeGreaterThan(100);
    expect(moves).toBeGreaterThan(3000);
    expect(grades.size).toBeGreaterThan(1);
  }, 120_000);
});
