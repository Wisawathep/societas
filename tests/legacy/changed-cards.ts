// Cards whose text is no longer the legacy one, and why. Every other card is compared with the
// legacy builds word by word (parity.test.ts, modal-cards.parity.test.ts).
export const CHANGED_CARDS: Readonly<Record<string, string>> = {
  smepref: 'SME-GP rules of 1 Oct 2026 (review 2026-12-22 H3)',
  vrio: 'L1: 1991 and 1995', leave: 'L2: maternity leave since 7 Dec 2025', appeal: 'L3: appeals through e-GP',
  devops: 'L5: the fifth DORA metric', pvd: 'M10: contribution rates', pnd50: 'LG-29: surcharge on a low half-year estimate',
  pdpa: 'L10: source', pdpa72: 'L10: source', dpa: 'L10: source', vat: 'L10: source', vatin: 'L10: source', wht: 'L10: source',
  extension: 'L10: source', blacklist: 'L10: source', severance: 'L10: source and the top rate',
  factoring: 'L11: one spelling',
};
/** Cards added after the legacy build. */
export const NEW_CARDS: Readonly<Record<string, string>> = { ewf: 'M11, LG-29: employee welfare fund' };
