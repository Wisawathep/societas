// Cards that belong to an action but are not worth a pop-up: they go to "read later" (review
// 2026-12-22 L9: 19 cards were never unlocked by anything the player does). One card per action.
import hooks from '../content/card-hooks.json';
import type { GameState } from './state';

const num = (x: unknown) => (typeof x === 'number' ? x : 0);

/** Cards that only make sense in some situations. */
const WHEN: Record<string, (s: GameState, clientType: string | undefined) => boolean> = {
  buying: (_, t) => t === 'priv' || t === 'govs', // several people decide
  dividend: (s) => num(s.fin?.rev) > num(s.fin?.cost),
  pvd: (s) => s.team.length >= 5,
  boi: (s) => num(s.fin?.rev) > num(s.fin?.cost) && s.team.length >= 5,
};

/** The next card to put in "read later" for an action ('ev' actions pass their event as `event`), or null. */
export function readLater(s: GameState, act: string, on: { event?: string; clientType?: string } = {}): string | null {
  const ks = (hooks as Record<string, string[]>)[act === 'ev' ? `ev:${on.event}` : act] ?? [];
  return ks.find((k) => !s.cards.includes(k) && !s.queue.includes(k) && (WHEN[k]?.(s, on.clientType) ?? true)) ?? null;
}
