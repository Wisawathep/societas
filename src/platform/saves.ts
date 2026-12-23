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
    orderBy: (f, dir) => query(q.orderBy(f, dir)), limit: (n) => query(q.limit(n)), get: () => within(q.get(), ms),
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
