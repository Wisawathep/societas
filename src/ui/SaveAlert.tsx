// Warning bar while the company cannot be saved (review 2026-12-22 F1): the small save note is
// easy to miss, and the player could go on for months without a save.
import { useSyncExternalStore } from 'react';

export interface SaveProblem { n: number; k: 'retry' | 'stuck' | 'unread' }
let cur: SaveProblem | null = null;
const subs = new Set<() => void>();

export function saveAlert(p: SaveProblem | null) {
  if (p?.k === cur?.k && p?.n === cur?.n) return;
  cur = p; subs.forEach((f) => f());
}

const TEXT: Record<SaveProblem['k'], string> = {
  retry: 'บันทึกไม่สำเร็จหลายครั้ง เกมกำลังลองใหม่ให้อัตโนมัติ อย่าเพิ่งปิดหน้านี้',
  stuck: 'บันทึกไม่ได้ ความคืบหน้าหลังจากนี้จะหายเมื่อปิดหน้า ลองบันทึกอีกครั้งก่อนเล่นต่อ',
  unread: 'ยังอ่านเซฟเดิมในสล็อตนี้ไม่ได้ เกมจึงไม่บันทึกทับ',
};

export function SaveAlert() {
  const p = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cur);
  if (!p) return null;
  return <div className="overbar" role="alert">สล็อต {p.n}: {TEXT[p.k]} <button className="sm" data-act={p.k === 'unread' ? 'slotretry' : 'saveretry'}>ลองอีกครั้ง</button></div>;
}
