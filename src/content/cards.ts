// Learning cards (codex). Text lives in JSON extracted from the legacy build.
import cardsJson from './legacy/CARDS.json';
import groupsJson from './legacy/CGN.json';

export interface Card { t: string; g: string; lv?: number; th?: string; [k: string]: unknown }

/** Card id -> card, in legacy declaration order. */
export const CARDS: Readonly<Record<string, Card>> = cardsJson as Record<string, Card>;
/** Card group id -> Thai group name, in display order. */
export const CARD_GROUPS: Readonly<Record<string, string>> = groupsJson as Record<string, string>;
