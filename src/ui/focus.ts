// Keyboard focus must not fall back to <body> when the pressed button disappears or is disabled by
// its own action, or when the pop-up it opened closes (review 2026-12-22 U15). Then the heading
// of the panel the button was in gets the focus, so Tab goes on from the same place.
const usable = (e: Element) => e.isConnected && !e.closest('[inert],[hidden]') && (e as HTMLElement).getClientRects().length > 0;

/** Focus something that is not a control, e.g. a heading. */
export function focusText(e: HTMLElement | null | undefined) {
  if (!e) return;
  if (!e.hasAttribute('tabindex')) e.tabIndex = -1;
  e.focus({ preventScroll: true });
}

export function watchFocus(doc = document) {
  let chain: Element[] = [];
  const modal = doc.getElementById('modal');
  const recover = () => {
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    if (modal?.classList.contains('open')) return;
    for (const e of chain) {
      if (!usable(e)) continue;
      const h = e.matches('section, main, .view, [data-focus]') ? e.querySelector<HTMLElement>('h1, h2') : null;
      if (h && usable(h)) return focusText(h);
    }
  };
  doc.addEventListener('click', (ev) => {
    const b = (ev.target as Element | null)?.closest?.('button, a, summary');
    if (!b) return;
    if (!modal?.contains(b)) { chain = []; for (let e: Element | null = b; e; e = e.parentElement) chain.push(e); }
    setTimeout(recover, 50);
  }, true);
  // legacy gives the focus back to the opener 0 ms after the pop-up closes
  if (modal) new MutationObserver(() => setTimeout(recover, 50)).observe(modal, { attributes: true, attributeFilter: ['class'] });
}
