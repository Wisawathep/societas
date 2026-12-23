// Save-slot I/O on top of the artifact DB (legacy code calls this module as `SAVES`).
// Same documents as the legacy build: saves/slotN = { state: JSON, month, sum, at }. The DB
// refuses documents over 256 KiB, so a state that gets too big is stored gzipped instead:
// { pack: base64(gzip(JSON)), month, sum, at }. Nothing is dropped from the state, and plain
// saves are still read (review 2026-12-22 F1).
import type { Db, DocRef, DocSnap, Query } from './claude';
import { docBytes, SAVE_MAX, slotPath, type SlotDoc, type SlotSummary } from '../engine/save';

/** The DB may never answer; after this long a call fails with code 'timeout' (review F6). */
export const DB_WAIT = 10_000;
const late = () => Object.assign(new Error('ฐานข้อมูลไม่ตอบ'), { code: 'timeout' });

function within<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(late()), ms); })]).finally(() => clearTimeout(t));
}

/**
 * The DB with a time limit on every read and write. A write that ran out of time can still reach
 * the DB later, after a newer one: then the newest write to that document is made again.
 */
export function timed(db: Db | null | undefined, ms = DB_WAIT): Db | null {
  if (!db) return null;
  const newest = new Map<string, () => Promise<void>>();
  const write = (path: string, run: () => Promise<void>): Promise<void> => {
    newest.set(path, run);
    let out = false;
    const p = run();
    p.then(() => { const n = newest.get(path)!; if (out && n !== run) write(path, n).catch(() => {}); }, () => {});
    return within(p, ms).catch((e) => { out = true; throw e; });
  };
  const query = <T>(q: Query<T>): Query<T> => ({
    where: (f, op, v) => query(q.where(f, op, v)), orderBy: (f, dir) => query(q.orderBy(f, dir)), limit: (n) => query(q.limit(n)), get: () => within(q.get(), ms),
  });
  return {
    doc: <T>(path: string): DocRef<T> => {
      const d = db.doc<T>(path);
      return { get: () => within(d.get(), ms), set: (v) => write(path, () => d.set(v)), delete: () => write(path, () => d.delete()) };
    },
    collection: (path) => query(db.collection(path)),
  };
}

/** Switch to the packed form a little before the DB limit. */
const PACK_OVER = SAVE_MAX - 16 * 1024;

export type PackedDoc = Omit<SlotDoc, 'state'> & { pack: string };
export type StoredDoc = SlotDoc | PackedDoc;

async function pipe(data: Uint8Array<ArrayBuffer>, t: CompressionStream | DecompressionStream) {
  return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(t)).arrayBuffer());
}

export async function gzip64(text: string): Promise<string> {
  const b = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'));
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s);
}

export async function gunzip64(b64: string): Promise<string> {
  return new TextDecoder().decode(await pipe(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), new DecompressionStream('gzip')));
}

const tooBig = () => Object.assign(new Error('เซฟใหญ่เกินที่ฐานข้อมูลรับได้'), { code: 'invalid_argument' });

/** Save the state as it is now; a normal-sized save reaches the DB without waiting first. */
export async function writeSlot(db: Db, n: number, s: unknown, sum: SlotSummary): Promise<void> {
  const rest = { month: sum.month, sum, at: sum.at };
  let doc: StoredDoc = { state: JSON.stringify(s), ...rest };
  if (docBytes(doc) > PACK_OVER) {
    doc = { pack: await gzip64(doc.state), ...rest };
    if (docBytes(doc) > SAVE_MAX) throw tooBig();
  }
  await db.doc<StoredDoc>(slotPath(n)).set(doc);
}

/** The state JSON of a slot document, plain or packed. */
export async function stateText(d: Partial<SlotDoc & PackedDoc>): Promise<string | undefined> {
  return d.pack ? gunzip64(d.pack) : d.state;
}

/**
 * Read a document, trying twice (once if the DB does not answer at all). 'err' = we do not know what is stored, so nothing may be
 * written over it. An empty answer from the cache does not mean the document is empty (F2, F3).
 */
export async function readDoc<T>(db: Db, path: string, wait = 800): Promise<DocSnap<T> | 'err'> {
  for (let i = 0; ; i++) {
    try {
      const sn = await db.doc<T>(path).get();
      if (sn.exists || !sn.metadata?.fromCache) return sn;
    } catch (e) { if ((e as { code?: string } | null)?.code === 'timeout') return 'err'; }
    if (i) return 'err';
    await new Promise((r) => setTimeout(r, wait));
  }
}

/** Errors that writing the same save again cannot fix. */
export const hopeless = (e: unknown) => ['invalid_argument', 'quota_exceeded', 'transform_error', 'revoked'].includes((e as { code?: string } | null)?.code ?? '');

// ---- one document written in the background (Side Story) ----

export type SaveState = 'ok' | 'retry' | 'stuck';

/**
 * A writer for one document: one write at a time, the newest state last, and a failed write is
 * tried again with growing pauses (review F12). `on` hears about each result; from the second
 * failure in a row it is 'retry', and 'stuck' when trying again cannot help.
 */
export function queued(write: () => Promise<void>, on: (k: SaveState, again: () => void) => void, first = 1500) {
  let busy = false, dirty = false, fails = 0, t: ReturnType<typeof setTimeout> | undefined;
  const save = () => { dirty = true; clearTimeout(t); void run(); };
  const run = async () => {
    if (busy || !dirty) return;
    busy = true; dirty = false;
    try {
      await write();
      fails = 0; on('ok', save);
    } catch (e) {
      dirty = true; fails++;
      const stuck = hopeless(e);
      if (stuck || fails > 1) on(stuck ? 'stuck' : 'retry', save);
      if (!stuck) t = setTimeout(() => void run(), Math.min(60_000, first * 2 ** (fails - 1)));
      busy = false;
      return;
    }
    busy = false;
    if (dirty) void run();
  };
  return save;
}

// ---- start-up and meeting notes ----

/**
 * The slot of a company that was already open when the DB answered (review F14): the slot in use
 * when it is empty or holds the same company, otherwise the first free one.
 */
export function slotFor(cur: number, slots: Record<number, unknown>, stored: { run?: unknown; profile?: unknown } | null, run: unknown, n: number): number {
  if (!stored?.profile || (run && stored.run === run)) return cur;
  for (let i = 1; i <= n; i++) if (!slots[i]) return i;
  return cur;
}

/** The last 40 meetings of one company (review F15: other companies' meetings used to fill the 40). */
export async function meetings<T>(db: Db | null, run: unknown): Promise<T[] | null> {
  if (!db) return null;
  const all = db.collection<T>('meetings');
  return (await (run ? all.where('run', '==', run) : all).orderBy('at', 'desc').limit(40).get()).docs.map((d) => d.data());
}

/** Delete a save slot, then the meeting notes only that company had (review F15). */
export async function dropSlot(db: Db, n: number, slots: number): Promise<void> {
  const run = async (i: number) => {
    const sn = await readDoc<Partial<SlotDoc & PackedDoc>>(db, slotPath(i), 0);
    if (sn === 'err') throw new Error('unread');
    return sn.exists ? (JSON.parse((await stateText(sn.data()))!) as { run?: unknown }).run : undefined;
  };
  // what cannot be read is left alone: the notes are only clean-up
  const mine = await run(n).catch(() => undefined);
  await db.doc(slotPath(n)).delete();
  if (mine) void dropMeetings(db, mine, () => Promise.all(Array.from({ length: slots }, (_, i) => i + 1).filter((i) => i !== n).map(run))).catch(() => {});
}

async function dropMeetings(db: Db, mine: unknown, others: () => Promise<unknown[]>) {
  if ((await others()).includes(mine)) return;
  for (;;) {
    const { docs } = await db.collection('meetings').where('run', '==', mine).limit(40).get();
    const ids = docs.flatMap((d) => (d.id ? [d.id] : []));
    await Promise.all(ids.map((id) => db.doc('meetings/' + id).delete()));
    if (docs.length < 40 || !ids.length) return;
  }
}
