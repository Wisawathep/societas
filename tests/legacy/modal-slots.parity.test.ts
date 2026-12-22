// Save slots, the slot confirm, "new company?", "end the month?" and the how-to pop-up are React
// views now (src/ui/modals.tsx slots, slotConfirm, newGame, askEnd, howto). Today's slotModal /
// slotConfirm / askEnd with the new modal() run against the build before the port
// (legacy/index.v10.html) in the same jsdom realm; the two pop-ups opened inline by the click
// handler (how-to, new company without a database) are compared with clicking them in v10.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick } from '../../src/engine/rng';

const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource('06-persistence.js', 'slotModal'), fnSource('06-persistence.js', 'slotConfirm'), fnSource('33-events-wiring.js', 'askEnd')].join('\n');
type Side = { slotModal(m: string): void; slotConfirm(k: string, n: number): void; askEnd(): void; modal(h: string, v?: object): void };

describe('slot and menu pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  // NSLOT clashes with an engine export, and its prelude line also declares SLOT/SLOTS/...: keep
  // only NSLOT so the new code reads the realm's slot state
  const prelude = clashPrelude(Object.keys(ENGINE)).replace(/^const NSLOT=.*$/m, 'const NSLOT=5;');
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${prelude}\n\n${NEW_SRC}\n;return {slotModal,slotConfirm,askEnd,modal}})()`);
  const OLD = L.ev<Side>('({slotModal,slotConfirm,askEnd,modal})');
  const base = L.getS(), r = mulberry32(60);
  const profile = { name: 'ParityCo & "เรา"', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: 0, focus: 'gov', mode: 'guided' };
  const company = () => ({ ...JSON.parse(JSON.stringify(base)), month: 1 + Math.floor(r() * 30), ap: 1 + Math.floor(r() * 9), profile: r() < 0.8 ? profile : null, plans: [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }], team: [] });
  const slots = () => Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, pick(r, [null, null, // unreadable slots differ on purpose: see e2e/saves.spec.ts (review 2026-12-22 F2)
    { name: pick(r, ['', 'บริษัท <ก>', 'NewGent']), month: 1 + Math.floor(r() * 30), len: pick(r, [0, 12, 36]), cash: Math.floor(r() * 3e6) - 2e5, over: r() < 0.3, at: 1767225600000 - Math.floor(r() * 9e8) }])]));
  const reset = (s: any, sl: any, db: boolean, slot: number) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev(`SLOTS=${JSON.stringify(sl)};SLOT=${slot};db=${db ? '{doc(){return {get:async()=>({exists:false}),set:async()=>0,delete:async()=>0}}}' : 'null'};Date.now=()=>1767225600000;document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""`);
  };
  const shot = () => { expect(realm.errors).toEqual([]); return realm.mbox(); };

  it('save slots and the confirm, with and without a database', () => {
    for (let i = 0; i < 60; i++) {
      const s = company(), sl = slots(), db = r() < 0.8, slot = 1 + Math.floor(r() * 5), mode = pick(r, ['load', 'new']), n = 1 + Math.floor(r() * 5), kind = pick(r, ['del', 'new']);
      const run = (x: Side) => {
        reset(s, sl, db, slot); x.slotModal(mode); const a = shot();
        if (!sl[n]) return [a];
        x.slotConfirm(kind, n); return [a, shot()];
      };
      expect(run(NEW), `slots ${i}`).toEqual(run(OLD));
    }
  }, 60_000); // ~120 legacy renders: too slow for the 5 s default under load

  it('end the month with points left, and its button', () => {
    for (let i = 0; i < 10; i++) {
      const s = { ...company(), profile };
      const run = (x: Side) => { reset(s, {}, false, 1); x.askEnd(); const h = shot(); return { h, btn: L.ev<boolean>('typeof document.getElementById("yEnd").onclick==="function"') }; };
      expect(run(NEW)).toEqual(run(OLD));
    }
  });

  it('how-to and new company (opened by the click handler in v10)', () => {
    const s = { ...company(), profile };
    reset(s, {}, false, 1); L.ev('document.querySelector("[data-act=howto]")?.click()||document.body.insertAdjacentHTML("beforeend","<button id=zzHow data-act=howto></button>")');
    if (!L.ev('document.getElementById("modal").classList.contains("open")')) L.ev('document.getElementById("zzHow").click()');
    const howOld = shot();
    reset(s, {}, false, 1); NEW.modal('', { k: 'howto', html: L.ev<string>('document.getElementById("v-howto").querySelector("section").innerHTML') });
    expect(shot()).toBe(howOld);
    expect(howOld).toContain('howpop');
    reset(s, {}, false, 1); L.ev('document.body.insertAdjacentHTML("beforeend","<button id=zzNew data-act=newgame></button>");document.getElementById("zzNew").click()');
    const newOld = shot();
    reset(s, {}, false, 1); NEW.modal('', { k: 'newGame', name: profile.name, db: false });
    expect(shot()).toBe(newOld);
    expect(newOld).toContain('ก่อตั้งบริษัทใหม่?');
  });
});
