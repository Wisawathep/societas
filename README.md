# Societas

Business Simulator · Software House Edition. Single-player, ships as **one HTML file** to a
private Claude Artifact that keeps its built-in DB (saves).

## Stack

| Layer | Tool | Where |
|---|---|---|
| Language | TypeScript (strict) | everywhere |
| Game rules | pure TS, no React, no DOM | `src/engine/` |
| Content | JSON (cards, clients, roles, config) | `src/content/` |
| State | Zustand (wires engine → UI → saves) | `src/store/` |
| UI | React + Vite, Tailwind CSS v4, Motion (Framer Motion) | `src/ui/` |
| Artifact runtime | typed `window.claude` (db, sample, hot) | `src/platform/` |
| Unit + parity tests | Vitest | `tests/` |
| Browser tests | Playwright on the built file | `e2e/` |

## Commands

```bash
npm install
npm run dev          # local dev server (no DB outside claude.ai)
npm test             # engine unit tests + parity tests against the legacy build
npm run build        # typecheck, then dist/index.html (single file)
PW_CHROME=/usr/bin/google-chrome npm run e2e   # or: npx playwright install chromium && npm run e2e
npm run content:extract -- path/to/legacy.html # refresh src/content/legacy/*.json
```

## Saves stay compatible

Same documents as the legacy build: `saves/slot1..5` = `{state: JSON, month, sum, at}`,
`saves/meta` = `{cur}`, `saves/side` = Side Story, `meetings/*` = chat transcripts.
`GameState.v` stays `2`. Fields the new engine does not know yet are kept untouched.

## Migration from the legacy build

The live game is `legacy/index.v9.1.html` (generated from `ceo-sim/side-src` in project files).
`tests/legacy/oracle.ts` runs it in jsdom and exposes its functions, so every ported rule is
checked against the game as it plays today. Port order:

1. ✅ Config, calendar, tax/labour rules, save format, DB adapter, title + save slots
2. ✅ Finance month close (`src/engine/finance.ts`: AR, VAT, PND.50/51, payroll, SSO, OD, loan, tax year) + cash forecast; project parts plug in via hooks in step 3
3. Team, hiring market, assignment, velocity, projects (EVM, Brooks, QA)
4. Sales pipeline, gates, proposals, negotiation (BATNA/ZOPA), e-Bidding
5. Reputation v9 (segments, memory, portfolio, signals), events/mail, achievements
6. Screens: HQ, team, projects, finance, strategy, meeting, company, codex, learning
7. AI: client meetings, advisor chat, exec Q&A (`sample`)
8. Side Story (BA sim + 8 role chapters), separate state `saves/side`
9. Parity check with a bot playing both builds, then publish over the live artifact
10. Fix remaining review findings on the new stack

Rule: the legacy build is not touched by this repo; the live artifact is replaced only at step 9.
