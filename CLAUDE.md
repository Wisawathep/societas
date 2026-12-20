# Notes for Claude

- Reply to James in Thai.
- The running game is `src/legacy/game/*.js` (one shared scope, concatenated in file order) calling
  the TS engine as `ENGINE`. New features and rule changes go in `src/engine` / `src/ui` only;
  legacy files may only shrink. Move a system out of legacy only with parity tests (or unchanged
  e2e baselines) and keep RNG draw order.
- Game rules go in `src/engine/` as pure functions (no React/DOM, no Math.random: take an `Rng`).
- Every rule ported from the legacy build needs a parity test: against v9.1 with `legacy()` from
  `tests/legacy/oracle.ts`, or (phase 2) against the recorded build `legacy/index.v10.html` with
  `buildOracle()` from `tests/legacy/oracle-build.ts`. If the port intentionally fixes a legacy bug,
  write the test for the fixed behaviour and say which review finding it fixes.
- Keep the save format compatible (`src/engine/save.ts`). Never drop unknown state fields.
- Content (cards, clients, events text) lives in JSON under `src/content/`, not in code.
- Side Story state never touches the CEO game state.
- Publish `dist/index.html` to the live artifact (https://claude.ai/artifact/VnsXMzawiiFZbe16mZi9qJ)
  only when James asks, after `npm test` and `npm run e2e` pass.
