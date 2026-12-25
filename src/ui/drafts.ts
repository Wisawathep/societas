// What was typed into a long form (company set-up, proposal) comes back when the form is opened
// again: Esc or the X used to throw it away (audit 2026-12-25 UI2-13). Kept in memory only.
import { useEffect } from 'react';

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const KEPT = new Map<string, Record<string, string>>();
const fields = () => [...document.querySelectorAll<Field>('#mbox input,#mbox textarea,#mbox select')];
const ticks = (f: Field): f is HTMLInputElement => f instanceof HTMLInputElement && (f.type === 'radio' || f.type === 'checkbox');

function save(key: string) {
  const d: Record<string, string> = {};
  for (const f of fields()) if (ticks(f)) { if (f.checked) d[f.name] = f.value; } else if (f.id) d[f.id] = f.value;
  KEPT.set(key, d);
}
/** Set a field the way a person does, so React sees the change too. */
function put(f: Field, v: string) {
  if (ticks(f)) { if (!f.checked) f.click(); return; }
  if (f.value === v) return;
  const proto = f instanceof HTMLSelectElement ? HTMLSelectElement : f instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(f, v);
  f.dispatchEvent(new Event(f instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
}

/** Forget the forms whose key starts with this: the company is open, or the proposal was sent. */
export function dropDrafts(prefix: string) { for (const k of [...KEPT.keys()]) if (k.startsWith(prefix)) KEPT.delete(k); }

/** Keep the open form's answers under this key and put back the ones from last time. */
export function useDraft(key: string) {
  useEffect(() => {
    const d = KEPT.get(key), box = document.getElementById('mbox'), on = () => save(key);
    if (d) for (const f of fields()) { const v = d[ticks(f) ? f.name : f.id]; if (v !== undefined && (!ticks(f) || f.value === v)) put(f, v); }
    box?.addEventListener('input', on); box?.addEventListener('change', on);
    return () => { box?.removeEventListener('input', on); box?.removeEventListener('change', on); };
  }, [key]);
}
