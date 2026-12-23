// Learning-card pop-ups are React now (src/ui/modals.tsx). The markup of every card and of the
// unlock pop-up must match the build before the port (legacy/index.v10.html: cardHTML and
// showQueue), compared after parsing both in the same jsdom realm.
import { CHANGED_CARDS, NEW_CARDS } from './changed-cards';
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { CARDS } from '../../src/content/cards';
import { LearningCard, View } from '../../src/ui/modals';

describe('learning-card pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (html: string) => L.ev<(h: string) => string>('(h)=>{const d=document.createElement("div");d.innerHTML=h;return d.innerHTML}')(html);

  it('every card body (legacy cardHTML)', () => {
    expect(Object.keys(L.ev<object>('CARDS'))).toEqual(Object.keys(CARDS).filter((k) => !(k in NEW_CARDS)));
    for (const id of Object.keys(CARDS)) {
      if (id in NEW_CARDS || id in CHANGED_CARDS) continue;
      const old = L.ev<(i: string) => string>('cardHTML')(id);
      expect(norm(renderToStaticMarkup(createElement(LearningCard, { id }))), id).toBe(norm(old));
    }
  });

  it('the unlock pop-up with and without more queued cards (legacy showQueue)', () => {
    for (const queue of [['toc'], ['toc', 'vrio', 'ccc']]) {
      const s = L.getS();
      L.setS({ ...s, queue: [...queue], cards: [], cardN: { m: s.month, n: 0 } });
      L.ev('document.getElementById("modal").classList.remove("open")');
      L.ev('showQueue')();
      const old = L.ev<string>('document.getElementById("mbox").innerHTML').replace(/^<button class="mx"[^]*?<\/button>/, '');
      const id = queue[0]!, more = queue.length - 1;
      expect(norm(renderToStaticMarkup(createElement(View, { v: { k: 'unlock', id, more } })))).toBe(norm(old).replace(/<h3>(.*?)<\/h3>/, '<h2 class="cardt">$1<\/h2>')); // U15: the card names the pop-up
    }
  });
});
