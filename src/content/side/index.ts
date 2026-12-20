// Side Story content (roles, story chapters, project-sim scenarios and actions), extracted from
// the legacy build by scripts/extract-legacy.mjs. Side Story state never touches the CEO game.
import SSR from './SSR.json';
import SSORDER from './SSORDER.json';
import SSCH from './SSCH.json';
import SIMS from './SIMS.json';
import SACT from './SACT.json';

/** Fresh copies: the legacy code may annotate these objects at runtime. */
export const content = () => structuredClone({ SSR, SSORDER, SSCH, SIMS, SACT });
