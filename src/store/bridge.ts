// Bridge between the legacy game (which owns the state object S and re-renders with
// innerHTML) and React screens. Legacy render() calls publish(S); React components read the
// state through useLegacy and re-render. The state object is shared, not copied, so React
// must treat it as read-only and change the game only through legacy actions.
import { create } from 'zustand';
import type { GameState } from '../engine/state';

interface LegacyStore { s: GameState | null; v: number }

export const useLegacy = create<LegacyStore>(() => ({ s: null, v: 0 }));

/** Called by legacy render() after every state change. */
export function publish(s: GameState) {
  useLegacy.setState((x) => ({ s, v: x.v + 1 }));
}
