// Vite plugin: `virtual:legacy-game` = all src/legacy/game/*.js parts concatenated in file
// order inside one block, the same single scope the legacy <script> had.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const ID = 'virtual:legacy-game';
const RID = '\0' + ID;

/** `imports` maps a name the legacy code uses (ENGINE, BRIDGE) to a module path. */
/** With LEGACY_EVAL=1 the block also sets window.__LEGACY_EVAL (eval inside the legacy scope),
 * which tests/legacy/oracle-build.ts uses to call legacy functions of a recorded build. */
export function legacyGame(dir: string, imports: Record<string, string>): Plugin {
  return {
    name: 'legacy-game',
    resolveId: (id) => (id === ID ? RID : undefined),
    load(id) {
      if (id !== RID) return;
      const files = readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
      for (const f of files) this.addWatchFile(join(dir, f));
      const head = Object.entries(imports).map(([k, p]) => `import * as ${k} from ${JSON.stringify(p)};`).join('\n');
      return head + '\n{\n' + files.map((f) => `// ===== ${f} =====\n` + readFileSync(join(dir, f), 'utf8')).join('\n') + (process.env.LEGACY_EVAL ? '\n;window.__LEGACY_EVAL=(c)=>eval(c);' : '') + '\n}\n';
    },
  };
}
