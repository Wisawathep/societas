// Typed access to the Claude Artifact runtime (window.claude). Outside claude.ai these are
// undefined and the game runs without saves or AI, like the legacy build.
export interface DocSnap<T> { exists: boolean; id?: string; data(): T; metadata?: { fromCache?: boolean } }
export interface DocRef<T> { get(): Promise<DocSnap<T>>; set(v: T): Promise<void>; delete(): Promise<void> }
export interface Query<T> { where(f: string, op: '==', v: unknown): Query<T>; orderBy(f: string, dir?: 'asc' | 'desc'): Query<T>; limit(n: number): Query<T>; get(): Promise<{ docs: DocSnap<T>[] }> }
export interface Db { doc<T = unknown>(path: string): DocRef<T>; collection<T = unknown>(path: string): Query<T> }
export type Sample = (req: unknown) => Promise<unknown>;

interface ClaudeRuntime {
  use?: (cap: 'db' | 'sample' | string) => Promise<unknown>;
  hot?: { ready?: (cb: (data: unknown) => void) => void; snapshot?: (f: () => unknown) => void; data?: unknown };
}
declare global { interface Window { claude?: ClaudeRuntime } }

export const runtime = (): ClaudeRuntime | undefined => (typeof window === 'undefined' ? undefined : window.claude);

export async function useDb(): Promise<Db | null> {
  try { return ((await runtime()?.use?.('db')) as Db) ?? null; } catch { return null; }
}

export async function useSample(): Promise<Sample | null> {
  try { return ((await runtime()?.use?.('sample')) as Sample) ?? null; } catch { return null; }
}
