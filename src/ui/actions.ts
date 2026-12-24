// CEO action buttons of the dashboard and the sales page (#aLead, #aFree, ...): a button that
// cannot be used says why in its own label (review 2026-12-22 U14). Called from legacy render().
import { careLeft } from '../engine/hr';
import type { GameState } from '../engine/state';

export interface ActionLabel { t: string; off: boolean }

/** Label and state of each action button, by element id. */
export function actionLabels(s: GameState): Record<string, ActionLabel> {
  const act = (name: string, used: boolean, why = 'ใช้แล้วเดือนนี้'): ActionLabel => {
    const no = s.over ? 'จบเกมแล้ว' : used ? why : '';
    return { t: `${name} (${no || 1})`, off: !!no };
  };
  const lead = act('หาลูกค้าใหม่', s.prospect === s.month);
  return {
    aLead: lead, aLead2: lead,
    aTeam: act('ดูแลทีม', !careLeft(s), 'ครบ 2 ครั้งแล้วเดือนนี้'),
    aFree: act('จ้างฟรีแลนซ์', !!s.freeUsed),
    aMentor: act('เรียนกับเมนเทอร์', s.mentorM === s.month),
    aOD: s.od && (s.odCollat as number) > 0 && !s.over ? { t: 'ปิดวงเงิน OD รับเงินฝากค้ำคืน', off: false }
      : act('ขอวงเงิน OD', !!s.od, 'มีวงเงินแล้ว'),
  };
}

export function actions(s: GameState) {
  for (const [id, a] of Object.entries(actionLabels(s))) {
    const b = document.getElementById(id) as HTMLButtonElement | null;
    if (b) { b.disabled = a.off; b.textContent = a.t; }
  }
}
