// What the player sees when something in the game breaks (code audit 2026-12-23, phase 0): one
// broken screen must not take the others down, and there is always a way back to the last save.
import { Component, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { useLegacy } from '../store/bridge';

const text = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 300);

function Details({ where, e }: { where: string; e: unknown }) {
  return <details><summary>รายละเอียดสำหรับแจ้งปัญหา</summary><code>{where}: {text(e)}</code></details>;
}
const Reload = () => <button className="sm" onClick={() => location.reload()}>โหลดเกมใหม่</button>;

interface GuardProps { where: string; children: ReactNode; /** Small ornaments (sidebar numbers, city, toasts) leave a gap instead of a message. */ quiet?: boolean; /** A new value draws the content again after a crash. */ tick?: unknown }

/** Keeps a crash inside one screen. The screen is tried again at the next change of the game. */
export class Guard extends Component<GuardProps, { e: unknown; bad: boolean }> {
  override state = { e: null as unknown, bad: false };
  private off?: () => void;
  static getDerivedStateFromError(e: unknown) { return { e, bad: true }; }
  override componentDidMount() { this.off = useLegacy.subscribe(() => { if (this.state.bad) this.retry(); }); }
  override componentWillUnmount() { this.off?.(); }
  override componentDidUpdate(p: GuardProps) { if (this.state.bad && p.tick !== this.props.tick) this.retry(); }
  retry = () => this.setState({ e: null, bad: false });
  override render() {
    if (!this.state.bad) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <div className="crash" role="alert">
        <b>ส่วนนี้แสดงผลไม่ได้</b>
        <p>ข้อมูลบริษัทยังอยู่ ลองแสดงใหม่ก่อน ถ้ายังไม่ได้ให้โหลดเกมใหม่ เกมจะกลับไปที่เซฟล่าสุด</p>
        <div className="acts"><button className="sm" onClick={this.retry}>ลองแสดงใหม่</button><Reload /></div>
        <Details where={this.props.where} e={this.state.e} />
      </div>
    );
  }
}

let last: { e: unknown } | null = null;
const subs = new Set<() => void>();
const show = (v: typeof last) => { last = v; subs.forEach((f) => f()); };

/** Only mistakes in the code: a refused AI call, a lost connection or an extension's error is not one. */
export const isBug = (e: unknown) => ['TypeError', 'ReferenceError', 'RangeError'].includes((e as Error | null)?.name ?? '')
  && !/fetch|network|load failed/i.test((e as Error).message);

function Notice() {
  const p = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => last);
  if (!p) return null;
  return (
    <div className="crash crashbar" role="alert">
      <b>เกมสะดุดระหว่างทำรายการล่าสุด</b>
      <p>รายการนั้นอาจทำไม่ครบ แนะนำให้โหลดเกมใหม่ เกมจะกลับไปที่เซฟล่าสุด</p>
      <div className="acts"><Reload /><button className="sm" onClick={() => show(null)}>เล่นต่อ</button></div>
      <Details where="ทำรายการ" e={p.e} />
    </div>
  );
}

/** Watches for errors outside the screens (a button's action, a month close). */
export function watchCrash() {
  const el = document.createElement('div');
  document.body.append(el);
  createRoot(el).render(<Notice />);
  addEventListener('error', (ev) => { if (isBug(ev.error)) show({ e: ev.error }); });
  addEventListener('unhandledrejection', (ev) => { if (isBug(ev.reason)) show({ e: ev.reason }); });
}

/** The game itself could not start: a full page instead of an empty one. */
export function bootCrash(e: unknown) {
  console.error(e);
  const el = document.createElement('div');
  document.body.replaceChildren(el);
  createRoot(el).render(
    <div className="crash crashpage" role="alert">
      <b>เปิดเกมไม่สำเร็จ</b>
      <p>เซฟของคุณไม่ได้ถูกแก้ไข ลองโหลดเกมใหม่ ถ้ายังไม่ได้ให้ส่งรายละเอียดด้านล่างมาแจ้ง</p>
      <div className="acts"><Reload /></div>
      <Details where="เปิดเกม" e={e} />
    </div>,
  );
}
