// Connects the sound player to the page: reads which scene is on screen, and plays effects
// for button presses, toasts, cut-ins and pop-ups. It only watches the page (the legacy
// code is not changed), so the game plays exactly as before when the sound is off.
import { sound } from './player';
import { cutinSfx, modalSfx, roleByColour, sceneFor } from './music';

const VIEW_IDS = ['hq', 'achieve', 'inbox', 'sales', 'projects', 'meeting', 'team', 'company', 'strategy', 'finance', 'learn', 'docs', 'log', 'codex', 'howto'];
let modalKey: string | null = null;
const $ = (id: string) => document.getElementById(id);

/** Called by UI.modal for every React pop-up: plays its effect and may change the music. */
export function onModal(k: string | null, ok?: boolean) {
  modalKey = k;
  if (k) sound.sfx(k === 'quizAns' ? (ok ? 'correct' : 'wrong') : modalSfx(k));
  update();
}

function where() {
  const side = $('v-side'), modalOpen = !!$('modal')?.classList.contains('open');
  const acc = side && !side.hidden ? side.style.getPropertyValue('--acc') : null;
  return {
    title: !$('v-title')?.hidden,
    side: acc === null ? null : roleByColour(acc),
    view: VIEW_IDS.find((v) => $('v-' + v)?.classList.contains('on')) ?? 'hq',
    modal: modalOpen ? modalKey : null,
  };
}
function update() { sound.play(sceneFor(where())); }

const shown = (el: Element | null) => !!el && !(el as HTMLElement).hidden;
function watchShown(id: string, f: (el: HTMLElement) => void) {
  const el = $(id);
  if (!el) return;
  let was = shown(el);
  new MutationObserver(() => { const now = shown(el); if (now && !was) f(el); was = now; })
    .observe(el, { attributes: true, attributeFilter: ['hidden'] });
}

export function startSound() {
  const unlock = () => sound.unlock();
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);
  // A light tick for every button press (pop-ups and toasts play their own sound on top).
  document.addEventListener('click', (e) => {
    const b = (e.target as Element | null)?.closest?.('button,[data-act],[data-go],[data-ss],a');
    if (b && !b.closest('.sndw')) sound.sfx('click');
  }, true);
  watchShown('logToast', () => sound.sfx('toast'));
  watchShown('achToast', () => sound.sfx('achieve'));
  // Cut-ins (deal won, bid won, lost, delivered, hired, broke): the kind is the element's class.
  const cut = $('cutin');
  if (cut) {
    let last = '';
    new MutationObserver(() => {
      const k = cut.hidden ? '' : [...cut.classList].find((c) => c !== 'cutin') ?? '', id = k + cut.textContent;
      if (k && id !== last) { const s = cutinSfx(k); if (s) sound.sfx(s); }
      last = k ? id : '';
    }).observe(cut, { attributes: true, attributeFilter: ['hidden', 'class'], childList: true });
  }
  const m = $('modal');
  if (m) new MutationObserver(update).observe(m, { attributes: true, attributeFilter: ['class'] });
  setInterval(update, 400);
  update();
}
