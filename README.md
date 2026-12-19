<p align="center"><img src="docs/wordmark.png" alt="Societas" width="100%"></p>

<p align="center"><b>Business Simulator · Software House Edition</b><br>
A business simulation game where you are the CEO of a small Thai software house.</p>

<p align="center"><img src="docs/banner.png" alt="The CEO faces a client in a meeting room" width="100%"></p>

## What is Societas?

*Societas* is Latin for "partnership" or "company".

You start with a tiny software company, limited money and a handful of people, and you have to keep it alive
and growing one month at a time. Find clients, dig for their real pain points, close deals, bid for government
work through Thai e-Bidding, deliver on time, and above all, don't run out of cash before the month ends.

Every decision carries risk and has consequences, and every event comes with a lesson drawn from business theory
and real-world examples. The game is built for people without a business background (developers especially)
who want to learn to think like a CEO: how to talk with clients, negotiate money and manage cash flow.

## What you do

**Found your company**
Name it and pick its colour. Choose the CEO's background (former developer, former salesperson or former
finance person), how you fund it (your own savings, a family loan or an angel investor), where you work,
and how long to play: 1 year, 3 years or open-ended.

**Build a team**
Hire from the labour market across 9 roles: PM, BA, SA, Junior/Senior Developer, DevOps, QA, UX/UI Designer
and Account Manager. Each role affects the work differently. Résumés can overstate real skill, good people may
leave if you pay below market, and every month you decide who works on projects, who trains and who helps sell.

**Meet clients**
Clients range from private companies to government agencies: a dental clinic chain, an auto-parts factory,
a startup, a city municipality, a district office. Step into the meeting room and ask questions to uncover what
they really need. Each client hides information; better questions get better answers, and a proposal that hits
the real pain point is more likely to win.

**Bid for government work**
Submit proposals through e-Bidding, clear the technical score threshold, post bid and performance bonds,
and live with the late-delivery fines if you slip.

**Deliver and manage the money**
Every project runs in milestones, with a kick-off, change requests and warranty after delivery.
On the finance side you pay salaries, social security, VAT, withholding tax and corporate income tax.
When cash runs short you choose between an overdraft and selling your receivables, and both cost money.

**Build a reputation**
There is no single reputation score. Each client segment remembers what you did, and a project that goes badly
with one client can spill over to others in the same group.

## Learn while you play

- **170 knowledge cards** unlock through events in the game. Each one has the theory, a real example and a takeaway,
  and you can reread them in the codex.
- **Khun Arunee, your mentor**, a former software-house CEO (fictional), is always one tap away in the chat
  button at the bottom right.
- **Risk tags** on every choice tell you whether it is low, medium or high risk before you commit.
- **Side Story** lets you play other roles on the team: BA, SA, Developer, DevOps, QA, UX/UI, AM and PM.
  Nothing that happens in a Side Story affects your main CEO game.

## One month in the game

1. Start the month with **10 CEO time points**. Spend them finding leads, meeting clients, writing proposals,
   interviewing candidates or handling problems.
2. Assign your team for the month.
3. Answer email and make the decisions that land on your desk.
4. Press **End month**. The game advances projects, collects from clients, pays salaries and taxes,
   and shows you a summary.

The game ends when the time you chose runs out, or when the company runs out of money.

## The numbers

Tax rates, social security, bonds and market salaries are based on real Thai figures for 2026 and live in
[`src/content/legacy/CFG.json`](src/content/legacy/CFG.json). They are there for learning; check official sources
or an expert before using them for a real business. All clients, agencies and characters in the game are fictional.

## For developers

The game is written in TypeScript, React and Vite, and builds to a single HTML file that runs as a Claude Artifact,
with saves kept in the artifact's database.

```bash
npm install
npm run dev     # run the game locally (no saves outside claude.ai)
npm test        # unit and parity tests
npm run build   # produces dist/index.html
```

Code structure, tests, the save format and the migration plan are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).
