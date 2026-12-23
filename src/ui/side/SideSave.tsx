// Warning in Side Story while its progress cannot be saved (review 2026-12-22 F12): writes used to
// fail without a word.
import { useSyncExternalStore } from 'react';
import type { SaveState } from '../../platform/saves';

let cur: { k: SaveState; again: () => void } | null = null;
const subs = new Set<() => void>();

/** Called by the queued writer of saves/side with the result of each try. */
export function sideSaved(k: SaveState, again: () => void) {
  if (k === 'ok' && !cur) return;
  cur = k === 'ok' ? null : { k, again };
  subs.forEach((f) => f());
}

export function SideSaveAlert() {
  const p = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cur);
  return (
    <div className="sssave" role="alert">
      {p ? <>{p.k === 'stuck' ? 'บันทึก Side Story ไม่ได้ ความคืบหน้าหลังจากนี้จะหายเมื่อปิดหน้า' : 'บันทึก Side Story ยังไม่สำเร็จ กำลังลองใหม่ให้อัตโนมัติ อย่าเพิ่งปิดหน้านี้'} <button className="sm" onClick={p.again}>ลองอีกครั้ง</button></> : null}
    </div>
  );
}
