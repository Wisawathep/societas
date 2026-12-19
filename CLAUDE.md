# Notes for Claude

- Reply to James in Thai.
- Game rules go in `src/engine/` as pure functions (no React/DOM, no Math.random: take an `Rng`).
- Every rule ported from the legacy build needs a parity test in `tests/legacy/parity.test.ts`
  using `legacy()` from `tests/legacy/oracle.ts`. If the port intentionally fixes a legacy bug,
  write the test for the fixed behaviour and say which review finding it fixes.
- Keep the save format compatible (`src/engine/save.ts`). Never drop unknown state fields.
- Content (cards, clients, events text) lives in JSON under `src/content/`, not in code.
- Side Story state never touches the CEO game state.
- Do not publish over the live artifact (https://claude.ai/artifact/VnsXMzawiiFZbe16mZi9qJ)
  until step 9 of the migration plan in README.md.
