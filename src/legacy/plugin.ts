// Vite plugin: `virtual:legacy-game` = all src/legacy/game/*.js parts concatenated in file
// order inside one block, the same single scope the legacy <script> had.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

const ID = 'virtual:legacy-game';
const RID = '\0' + ID;

/** `engine` = path of src/engine/index.ts; the legacy code sees it as ENGINE. */
export function legacyGame(dir: string, engine: string): Plugin {
  return {
    name: 'legacy-game',
    resolveId: (id) => (id === ID ? RID : undefined),
    load(id) {
      if (id !== RID) return;
      const files = readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
      for (const f of files) this.addWatchFile(join(dir, f));
      return `import * as ENGINE from ${JSON.stringify(engine)};\n{\n` + files.map((f) => `// ===== ${f} =====\n` + readFileSync(join(dir, f), 'utf8')).join('\n') + '\n}\n';
    },
  };
}
