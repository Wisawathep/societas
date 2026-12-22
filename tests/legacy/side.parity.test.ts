// Side Story chapter rules vs legacy: play every chapter many times with the same random
// probes and picks on both, and compare the whole Side Story save after each step.
import { describe, expect, it } from 'vitest';
import { legacy } from './oracle';
import { finish, next, pick, probe, startRun, visibleOptions, type Chapter, type SideSave } from '../../src/engine/side';
import { mulberry32 } from '../../src/engine/rng';

const L = legacy();
// the rules play the legacy texts: review findings S1 and S3 rewrote ours (parity.test.ts checks that
// points, meters and cards are the same)
const SSCH = JSON.parse(JSON.stringify(L.SSCH)) as Record<string, Chapter>;

describe('Side Story chapters match legacy', () => {
  it('on 40 random playthroughs of each of the 8 chapters', () => {
    const r = mulberry32(5);
    for (const id of Object.keys(SSCH)) { // story chapters 2-4 are new: tests/engine/story.test.ts
      const C = SSCH[id]!;
      for (let run = 0; run < 40; run++) {
        const SS: SideSave = { v: 1, best: {}, cards: [], cur: null, runs: 0 };
        L.setSS(JSON.parse(JSON.stringify(SS)));
        L.ssStart(id); SS.cur = startRun(id, C); SS.runs = 1;
        const same = () => { const a = JSON.parse(JSON.stringify(SS)), b = JSON.parse(JSON.stringify(L.getSS())); if (b.best[id]) b.best[id].at = a.best[id]?.at; expect(a).toEqual(b); };
        same();
        for (const p of C.probes) if (r() < 0.5) { L.ssProbe(p.id); probe(SS.cur!, C, p.id); same(); }
        SS.cur!.ph = 'scene'; L.getSS().cur.ph = 'scene';
        while (SS.cur) {
          const n = Math.floor(r() * visibleOptions(C.sc[SS.cur.i]!, SS.cur).length);
          expect(L.ssOpts(C.sc[SS.cur.i], L.getSS().cur).length).toBe(visibleOptions(C.sc[SS.cur.i]!, SS.cur).length);
          L.ssPick(n); const k = pick(SS.cur, C, n).card; if (k && !SS.cards.includes(k)) SS.cards.push(k);
          same();
          L.ssNext(); if (next(SS.cur, C) === 'end') finish(SS, C, 0);
          same();
        }
        expect(L.getSS().best[id].g).toBe(SS.best[id]!.g);
      }
    }
  });
});
