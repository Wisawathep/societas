// Pop-up contents drawn by React. Legacy modal(html, view) keeps the pop-up shell (#modal,
// #mbox, the ✕ button, focus and Esc handling); when it is given a view instead of HTML it
// leaves an empty #mboxR inside #mbox and calls UI.modal(), which renders the view there
// synchronously, so legacy code that reads #mbox right after modal() sees the content.
// Buttons keep data-act for the legacy click handler and for mxDo (what ✕/Esc does).
// Imported by the legacy block as `UI` (vite.config.ts).
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { CARDS } from '../content/cards';

/** A learning card from the codex: theory, a real-life example with its source, and a takeaway. */
export function LearningCard({ id }: { id: string }) {
  const c = CARDS[id] as { t: string; th?: string; ex?: string; src?: string; use?: string };
  return (
    <>
      <h3>{c.t}</h3>
      <div className="card"><h4>ทฤษฎี</h4><p>{c.th}</p></div>
      <div className="card" style={{ borderColor: 'var(--teal)' }}>
        <h4 style={{ color: 'var(--teal)' }}>Real-life Example</h4>
        <p>{c.ex}</p>
        {c.src ? <p className="note"><a href={c.src} target="_blank" rel="noopener">แหล่งที่มา</a></p> : null}
      </div>
      <div className="card" style={{ borderColor: 'var(--grn)' }}><h4 style={{ color: 'var(--grn)' }}>เอาไปใช้พรุ่งนี้</h4><p>{c.use}</p></div>
    </>
  );
}

/**
 * Pop-up views legacy code can open:
 * - card: a card opened from a "หลักคิด" button or the codex.
 * - unlock: a newly unlocked card from the learning queue; `more` = cards still queued.
 */
export type ModalView =
  | { k: 'card'; id: string }
  | { k: 'unlock'; id: string; more: number };

export function View({ v }: { v: ModalView }) {
  switch (v.k) {
    case 'card':
      return <><LearningCard id={v.id} /><button className="pri" data-act="close">ปิด</button></>;
    case 'unlock':
      return (
        <>
          <p className="note">Learning Moment · ปลดล็อกการ์ดใหม่{v.more ? ` · มีอีก ${v.more} ใบ` : ''}</p>
          <LearningCard id={v.id} />
          <div className="acts">
            <button className="pri" data-act="close">เข้าใจแล้ว</button>
            {v.more ? <button data-act="qlater">เก็บอีก {v.more} ใบไว้อ่านในคลังความรู้</button> : null}
          </div>
        </>
      );
  }
}

let root: Root | null = null;

/** Called by legacy modal() on every pop-up: drops the previous React view, then draws `v` in `el`. */
export function modal(el: HTMLElement | null, v?: ModalView) {
  root?.unmount();
  root = null;
  if (!el || !v) return;
  root = createRoot(el);
  const r = root;
  flushSync(() => r.render(<View v={v} />));
}
