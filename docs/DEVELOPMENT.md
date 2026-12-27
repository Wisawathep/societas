# Societas: Developer notes

How the game is built, tested and migrated. The player-facing intro is in the [README](../README.md).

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
node scripts/render-banner.mjs   # re-render README art docs/*.png from docs/banner/*.html
```

## Saves stay compatible

Same documents as the legacy build: `saves/slot1..5` = `{state: JSON, month, sum, at}`,
`saves/meta` = `{cur}`, `saves/side` = Side Story, `meetings/*` = chat transcripts.
`GameState.v` stays `2`. Fields the new engine does not know yet are kept untouched.
The DB refuses documents over 256 KiB (a busy company gets there around month 27-31), so a big save
is stored as `{pack: base64 gzip of the JSON, month, sum, at}` instead; `src/platform/saves.ts` reads
and writes both. Builds before this change cannot open a packed save. A document that could not be
read (`readDoc` returns `'err'`) is never written to: the title and slot list offer a retry.

## How the game is built today

The whole game now lives in this repo and builds from it:

- `src/legacy/game/NN-*.js` is the game code, split by section from the v9.1 single file.
  The build concatenates the parts back into one scope (`src/legacy/plugin.ts`), so it runs
  exactly as before. `src/legacy/style.css`, `body.html` and `head.html` hold the rest.
- `src/engine/` holds rules already rewritten in typed, pure TypeScript with parity tests.
  The legacy scope imports it as `ENGINE` (see `src/legacy/plugin.ts`), so a ported rule has
  exactly one implementation.
- `src/ui/`, `src/store/`, `src/platform/` are the React/Zustand side. Legacy `render()` calls
  `BRIDGE.publish(S)`; React screens read it with `useLegacy` and are mounted into the legacy
  layout by id (`src/ui/mount.tsx`). Tailwind is loaded without preflight so legacy CSS is untouched.

Edit the game here (not in the old `ceo-sim/side-src` patch scripts), then `npm run build`
and publish `dist/index.html`.

## Migration plan

1. ✅ Toolchain, config, calendar, tax rules, save format
2. ✅ Finance month close in `src/engine/finance.ts` (parity-tested against legacy `endMonth`)
3. ✅ Whole game moved into the repo and built by Vite (`src/legacy`), bot parity in `e2e/parity.spec.ts`
4. ✅ Legacy code calls the TS engine (config, tax, calendar, finance close, burn/outflow) via `ENGINE`
5. ✅ Team velocity and the monthly project step in `src/engine/projects.ts`; market salary, flight risk, performance in `src/engine/people.ts` (hiring/market still legacy)
6. ✅ Sales math in `src/engine/sales.ts`: proposal win chance, discount ask, gov technical score, e-Bidding evaluation (pipeline UI flow still legacy)
7. ✅ Reputation memory in `src/engine/reputation.ts` (segments, half-lives, spill-over, blacklist); events/mail/achievements still legacy
8. ✅ Screens move to React one at a time: bridge in `src/store/bridge.ts` (legacy `render()` publishes S), screens mounted by `src/ui/mount.tsx`. Done: event log, HQ stats, latest log, receivables, labour market, team, deals, active projects, CEO time points, game-over bar, company profile, role summary, finance summary, documents, inbox, achievements, HR table, learning, strategy (plan and variance), codex (cards from `src/content/cards.ts`), sales pipeline and requirement analysis (weighted pipeline in `src/engine/sales.ts`), projects overview (project cards still legacy `projCard`), CEO dashboard panels (decisions, risk register, finance, mails), executive meeting room, office roster, title menu, sidebar CEO bar texts and mail popover
9. ✅ AI meetings and advisor via typed `sample` (`src/ai/index.ts`: `askJson` + checks for client NPC replies, executive and mentor answers, AI-written clients; legacy calls go through `AI.*`); Side Story content (roles, chapters, project sims, actions) in `src/content/side/*.json` (SIDE module); chapter rules in `src/engine/side.ts` (BA project sim and Side Story screens still legacy)
10. ✅ Fix remaining review findings on the new stack. Done: bugs.md #4-#13 (#1-#3 were fixed in v9.1); logic.md H4 (no deposit for gov work), M4 (acquire money is capital), M5 (SME tax test: paid-up ≤5M, revenue ≤30M), M7 (OD fixed deposit released on close or before bankruptcy), M8 (first team tenure), H3 (costs paid mid-month go through `xcost` into the month's P&L and tax base), M1 (tax shown year by year), M2 (Change Request value `d.crV` earned with progress), M3 (stopped contract writes off unpaid revenue), M6 (no input VAT on rent; WHT note for own office). H1 (government prices include VAT: `netPrice`/`vatIncluded` in `src/engine/projects.ts` for billing, revenue, GM and tender effort). L1 (TCG fee only when approved, yearly), L2 (startup write-off incl. WHT), L3 (subcontract billed with VAT/WHT, paid next month), L4 (forecast in `ENGINE.forecast` with e-WHT, input VAT, scheduled tax, audit fee, OD interest, CIT refund), L5 (PP.30 due date text). L6 is correct as is; L7 (mid-level developer role) waits for James. flows.md #5, #7, #9-#22 (#1-#4, #6, #8 were fixed earlier). ux.md #1-#6, #8-#11, #13, #15-#18, #21-#23 (#5 via flows #12). Open for James (design choices): ux #7 compact header off HQ, #12 fewer card pop-ups at start, #14 button border style, #19 Anton/Kanit number units, #20 table headers; logic L7 mid-level developer role

Phase 2 (James, 2026-12-20): move what is still legacy, one system per PR, while the game keeps
growing. Rule from now on: new features and rule changes are written in `src/engine` (rules) and
`src/ui` (React) only; legacy files may only shrink by calling `ENGINE`/`BRIDGE`.

11. ✱ Month-end loop and events: `src/engine/month.ts` (MA billing + SLA, morale/utilization,
    experience, bid deadlines, startup bust, outcome scores, next month/AP, tender schedule,
    leavers, inbound leads, phase-2 offers, month flags, monthly event draw). Legacy `endMonth`
    now only orchestrates and shows the summary. Event rules in `src/engine/events.ts` (all 17
    long-play events incl. govterm, and the 8 base events: condition, target, effect of each
    choice), all event text in `src/content/events.json`; legacy keeps the XEV shape through
    `ENGINE.xevTable`. Still legacy: event modal/mail, process scores (cx swaps), mentor, annual review.

Phase-2 parity oracle: `legacy/index.v10.html` is the build of main right before phase 2
(3a0c8ad) with `window.__LEGACY_EVAL` (eval inside the legacy scope). `tests/legacy/oracle-build.ts`
loads it; a parity test runs the old function and today's code in the same jsdom realm and
compares the whole state (see `tests/legacy/events.parity.test.ts`). Record a newer oracle with
`scripts/record-oracle.sh <ref> <name>` (the plugin adds the hook when `LEGACY_EVAL=1`).
Legacy names that clash with engine exports (e.g. `outflow`, `burn`, `ewhtOn`) are renamed in the
bundle, so eval sees the engine version; `clashPrelude()` puts today's legacy definitions in front.
12. ✱ People rules in `src/engine/hr.ts` + `src/content/hr.json`: candidates, offers (refusal by talent
    reputation), interviews, dismissal + severance, one-on-ones (concerns, styles, results), annual
    raise/bonus (parity: `tests/legacy/hr.parity.test.ts`). Client negotiation in
    `src/engine/negotiation.ts` + `src/content/negotiation.json`: BATNA, the client's ask, options,
    every answer, and the start of a won contract (`startContract`, legacy `win`).
13. ✱ Remaining legacy HTML inside React: modals, project card, portraits, cut-ins, city.
    Done: project card + burn chart (`src/ui/ProjectCard.tsx`); forecast table, CEO competency bars,
    directives (`src/ui/Panels.tsx`); bottleneck, risk responses, VRIO, balance sheet + CCC,
    business outcomes (`src/ui/KnowledgePanels.tsx`).
    Pop-ups: legacy `modal(html, view)` draws a React view from `src/ui/modals.tsx` (legacy module `UI`)
    inside #mbox when given one; done: learning cards (codex + unlock queue), MA and OD (with the
    shared `Options` and `Advisor` parts), monthly events + results, Go/No-Go gate, kick-off, new client, 1:1,
    dismissal, annual review, proposal form + lost deal, negotiation + its outcomes, reading the TOR, e-Bidding form, month-end summary with e-Bidding results, decision reflection, Five Forces, re-plan, OKR, company setup wizard (`src/ui/Setup.tsx`, incl. `PlanForm`), client meeting + SPIN summary, save slots, new company, end month early, how-to, monthly quiz, company documents (`src/ui/DocPaper.tsx`); every legacy `modal()` call now passes a view (PESTEL/Cynefin tags from
    `src/content/tags.json`). Legacy code must never edit a React pop-up's DOM (React then fails to
    unmount it): e.g. the Cynefin probe calls `UI.probeResult` instead. Parity tests that render React views in the oracle realm
    use `reactInRealm()` from `tests/legacy/oracle-build.ts` (realm window for react-dom, bridge
    helpers, `mbox()` to compare pop-ups, `errors` = React errors, expect none).
    Portraits: `src/ui/portrait.ts` (SVG string builders, exported through `UI`) with looks in
    `src/content/portraits.json`; legacy keeps thin `avatar`/`clientAv`/`cLook`/`ceoLook` wrappers
    (`tests/legacy/portraits.parity.test.ts`). React components in `src/ui/Portraits.tsx`: `Portrait`, `Avatar`,
    `ClientAvatar`, `ExecAvatar`, `PersonCard` (office), `MeetScene` (the meet pop-up gets scene data). Cut-ins: `src/ui/CutIn.tsx` (`cutDiff` + queue, mounted on #cutinR;
    `tests/legacy/cutin.parity.test.ts`). City backgrounds: `src/ui/City.tsx` (seeded skyline layers + React HQ
    building, mounted on #city, #tcity, #hcity; `tests/legacy/city.parity.test.ts`). Achievement cards (`AchCard`) and the learning chart (`LearnChart`) are React
    (`tests/legacy/ach-learn.parity.test.ts`). The requirement card on the sales screen is React (`Requirement`) with MEDDPICC
    rules in `ENGINE.meddpicc` (`tests/legacy/requirement.parity.test.ts`). Reputation panels: `src/ui/Reputation.tsx`, texts in
    `src/content/reputation.json` (`tests/legacy/reputation-ui.parity.test.ts`). Toasts and the sidebar CEO portrait: `src/ui/Toasts.tsx`
    (`tests/legacy/toasts.parity.test.ts`, e2e "React toasts"). Mentor chat: `src/ui/Advisor.tsx`
    (`tests/legacy/advisor.parity.test.ts`, e2e "mentor chat"); the AI executive answer is React state in Meeting.tsx. Saved meetings on the log page:
    `src/ui/MeetingHistory.tsx` (`tests/legacy/meetings.parity.test.ts`).
    Side Story screens (home, role pages, chapter play, debrief, card overlay, toast): `src/ui/side/SideStory.tsx`
    on #v-side (`tests/legacy/side-ui.parity.test.ts`).
14. ✅ Side Story BA project sim (James approved the prototype 2026-12-22). Rules: `src/engine/sim.ts` (start, act, item,
    answer, endWeek, score, finish; the sim keeps its own LCG seed), texts in `SIMS.json` `tx`;
    `tests/legacy/sim.parity.test.ts` plays 120 random projects on v10 and the engine.
    Screens: `src/ui/side/Sim.tsx` (`tests/legacy/sim-ui.parity.test.ts`: every tab after each random move,
    brief and debrief); legacy file 31 keeps only state, thin rule wrappers and the click handler.

## AI-assisted work, checks by risk, code library (new feature, 2026-12-24)

Per project (`src/engine/work.ts`, texts `src/content/work.json`, UI `src/ui/WorkControl.tsx`), kept on `deal.proj`:
`ai` (0-2), `aiS` (month it started), `ship` (let unreviewed output through), `aiq` (points waiting for review), `raw`
(points let through), `ctl` (check level for low/medium/high risk work; absent = standard) and `risk` (project risk when
`ctl` was set). Without choices a project works exactly as before, and nothing here draws random numbers.
`projectV` includes the speed of the checks; `deliveryV` adds AI output, limited by review capacity.
Code library (`src/engine/library.ts`, `src/ui/LibraryPanel.tsx`): `S.lib` counts modules as before, `S.libQ` is the
condition per segment (absent = 100) and `S.libOwn` the caretaker's employee id. Balance numbers are estimates, except the
AI seat prices (list prices, November 2026).

## Side Story role stories (new feature, 2026-12-22)

Each of the 8 roles has a story from the story doc (https://claude.ai/artifact/M1a1k3NS157yz4r5XbLrJq):
a prologue to read, 4 playable chapters, and an ending to read. The playable chapters use the same
chapter rules as before (`src/engine/side.ts`: brief, investigation hours, scenes, debrief grade):
chapter 1 is the role's existing chapter (`ba1`..`pm1`, so old saves keep their best), chapters 2-4
are `ba2`..`pm4` in `src/content/side/ARCS.json` (merged into `SSCH` by `src/content/side/index.ts`;
same meters and process dimensions as chapter 1, 13 new knowledge cards).
`src/content/side/STORY.json` holds per role the title, project, cast, prologue, ending text with three
endings, and the chapter ids. Rules in `src/engine/story.ts`: a chapter opens when the one before it has a
best result; the ending opens after all four and is picked from the average outcome (`best[id].out`) of the
four chapters (< 45 bad, < 65 mid, else good). Nothing new is saved: progress is `SS.best`.
Screens: `src/ui/side/Story.tsx` (story section on the role page, prologue/ending reader) and the chapter
end in `SideStory.tsx` ("บทต่อไป", or "อ่านบทจบ" after the last chapter). The v9.1 side parity test only
plays the 8 legacy chapters; `tests/engine/story.test.ts` checks content, plays every path of every new
chapter (each can end well or badly and reach grade S), the story rules and the screens; e2e
"Side Story role story" plays chapters 1-2 in order and opens an ending.

Each step is a PR. The live artifact can be republished from `dist/index.html` at any step,
because the bot parity test checks whole bot games against a baseline recorded from the build
that matched legacy v9.1 (`e2e/baseline/*.json`; re-record with `UPDATE_BASELINE=1` only when a
fix intentionally changes how those games play, and say which finding in the PR).
`e2e/screens.spec.ts` works the same way with `e2e/baseline/screens.json` (screen text after a
seeded game; first recorded from legacy v9.1).

## Tax desk

- `src/engine/taxfile.ts` (rules), `src/content/tax-forms.json` (forms and deadlines), `src/ui/TaxDesk.tsx`
  (finance screen), `tests/engine/taxfile.test.ts`, `e2e/tax.spec.ts`.
- `state.taxd` is created at the first month end. Without it the finance close files and pays by
  itself as the legacy build did, which is what the parity tests compare.
- A return of month m is due in m+1. Not filed and paid by that month end = late: surcharge, VAT
  penalty and fine; after 3 month ends the agency collects. `by: 'office'` hands it to an accounting office.

## Organization level and quarterly split

- `src/engine/org.ts` (rules), `src/content/org.json` (texts), `src/ui/Org.tsx` (top of the strategy
  screen), `tests/engine/org.test.ts`, `e2e/org.spec.ts`.
- `state.org`: work processes with an owner and an adoption %, and the level 1-5. Adoption moves every
  month with evidence (`followed`), the level only at quarter ends (`LEVEL_NEEDS`). `orgEffects` is
  what a level gives; `projects.ts` and the government score read it.
- `state.prio`: the quarter's split. Investment + exploration slow projects (`splitPace`) after idle
  people took their share; investment gives experience and adoption, exploration a market experiment
  drawn at the quarter end. It stays in force until changed.
- Both stay undefined until the player uses them, then nothing changes and no random number is drawn:
  the bot games and parity tests never touch them.

## Business domain research

- `src/engine/domain.ts` (rules, all numbers in `DOMAIN`), `src/content/domains.json` (12 businesses: work flow, law
  with sources, terms, figures, deep questions), `src/ui/Domain.tsx` (homework box in deal cards, domain files on the
  sales page), `tests/engine/domain.test.ts`, `e2e/domain.spec.ts`.
- `state.dom` = `{f: {domain: {s: known sections, n: projects delivered}}, ba, slump, warn}`, created by the first research or
  the first month end. New AI clients carry their business in `client.dom`; others are recognised by name.
- Homework: +1 question per section, deep questions worth two facts, +5% win chance (bid: +2.5 technical points) and
  +2 starting quality per section. Skipping it: at most 4.5% extra work once per project (James: a big advantage, a small cost).
- Expertise (1, 2-3, 4+ projects) adds win chance and saves work. 60% of a year's contracts from one business gives a warning,
  then a chance of a 3-month slow market. Nothing here draws from the game's Rng.
- Customer understanding brief (`src/engine/brief.ts`, `src/content/brief.json`, `src/ui/Brief.tsx`): after the first meeting
  the player labels statements as fact, inference, assumption or open question, once per deal (`deal.br`). +1% win chance per
  right label; one point has the client confirm up to 2 open ones. At signing `deal.da` counts the wrong hidden guesses
  (each 2% extra work once, at most 3). A deal without a brief hides everything the client has not told.
- Side Story: `src/content/side/BA-FIELD.json` adds raw material (documents, field notes) and an AS-IS work flow map to the
  four BA chapters (`drawMap` in `src/engine/side.ts`, `src/ui/side/FlowMapDesk.tsx`). The map is optional.

## Careers and performance reviews

- `src/engine/careers.ts` (rules), `src/content/careers.json` (texts), `src/ui/Careers.tsx` (team screen),
  `tests/engine/careers.test.ts`, `e2e/careers.spec.ts`.
- `state.hrd` is created at the first month end; without it nothing changes (parity tests). No random draws:
  what a person wants (`wants`) comes from their name and role, and the CEO learns it in a 1:1.
- A plan (`p.idp`) needs 4 points: a month on a project 1, a coach 0.5, a course 0.25; half on the wrong track.
  With skill 3+ it ends in a title (`p.trk`), otherwise in experience. 9 months without either = no path here.
- Reviews close in June and December and are told the month after. The split between team result and own work
  changes output on shared projects; a split chosen after a round began waits for the next one.

## Sound

- `src/content/audio.json`: background music per scene (title, office, sales, meeting, bidding,
  finance, learn, side; Side Story shifts key and lead per role), which page or pop-up plays which
  scene, and which pop-up or cut-in plays which effect.
- A scene plays its `file` (CC0 tracks James chose 2026-12-24, in `public/audio/`, credited in
  `track` and listed under the sound settings' credits) in a plain `<audio>` element, else its
  synth theme (also when the file fails to load). Effects are synthesized.
- Vite copies `public/audio/` to `dist/audio/`, so the live artifact must be published from files:
  `dist/index.html` plus every `dist/audio/*.mp3` at the same paths (not index.html alone).
- `src/ui/audio/music.ts` (pure, tested in `tests/ui/audio.test.ts`), `player.ts` (Web Audio, starts
  on the first click or key press, never calls `Math.random`), `scene.ts` (watches the page:
  `#v-*`, `#modal`, `#logToast`, `#achToast`; `UI.modal` reports each pop-up view and `CutIn`
  each cut-in).
- One `<audio>` element per track: scenes that share a track let it play on, and a track that was
  left goes on from where it stopped (`e2e/music.spec.ts`).
- `src/ui/SoundControl.tsx`: on/off and volumes, kept in `localStorage` (not in the game save).

## When something breaks

`src/ui/Crash.tsx`: every React screen and pop-up is wrapped in `Guard`, so a crash stays in that
screen and is tried again at the next change of the game (`QUIET` in `mount.tsx` lists the ornaments that
leave a gap instead of a message). Errors in legacy actions show a notice with a reload button; only
code mistakes count (`isBug`), not refused requests. A game that cannot start shows a full page.

## Tests

- `npm test`: engine unit tests and parity tests (`tests/legacy/oracle.ts` runs the frozen
  legacy file `legacy/index.v9.1.html` in jsdom and calls its functions).
- `npm run build && npm run e2e`: Playwright smoke tests plus a bot that plays 3 seeded games on
  both the legacy file and the new build and requires the same pop-ups and the same numbers.
