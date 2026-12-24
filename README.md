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
Before a client meeting you can research the client's line of business (work flow, law, figures): it earns
sharper questions and a better chance to win, and stays in the company's files for the next client.

In each project you decide how much AI the team uses and how strictly low, medium and high risk work is checked:
AI makes more, but only reviewed work counts, so too few reviewers become the bottleneck. Code you keep the rights
to speeds up later jobs, as long as somebody on the team looks after it.

On the finance side you pay salaries, social security, VAT, withholding tax and corporate income tax.
You file the tax and social security returns yourself each month: pick the papers, fill the form, submit it and
pay at the bank. Miss the deadline and the surcharges start.

Your people want to know where they are going. Agree a development plan with each of them, on a specialist or a
management track, and tell the team fairly how they did every six months.
When cash runs short you choose between an overdraft and selling your receivables, and both cost money.

**Build a reputation**
There is no single reputation score. Each client segment remembers what you did, and a project that goes badly
with one client can spill over to others in the same group.

## Learn while you play

- **180 knowledge cards** unlock through events in the game. Each one has the theory, a real example and a takeaway,
  and you can reread them in the codex.
- **Khun Arunee, your mentor**, a former software-house CEO (fictional), is always one tap away in the chat
  button at the bottom right.
- **Risk tags** on every choice tell you whether it is low, medium or high risk before you commit.
- **Side Story** lets you play the other roles on the team (see below).

## Side Story: play the rest of the team

Running a software house means understanding the people who do the work. **Side Story**, opened from the title
screen, puts you in the shoes of 8 other roles: Business Analyst, System Analyst, Developer, DevOps Engineer,
QA Engineer, UX/UI Designer, Account Manager and Project Manager. Each role has its own colour and its own
short stories built on the real standards and techniques of that job.

<p align="center"><img src="docs/side-story/roles.png" alt="Side Story role select: eight role cards, each in its own colour" width="100%"></p>

**Short chapters.** Each chapter starts with a brief and a few hours of investigation time. Spend it on
interviews, observation or reading documents to uncover facts, then work through the scenes. What you found out
changes which options you see and how they turn out, and every choice moves the chapter's meters (for the BA:
requirement clarity, the client's trust, and scope that fits the budget).

<p align="center"><img src="docs/side-story/chapter-scene.png" alt="A BA chapter scene: the clinic owner asks for a big booking app, with options, meters and the notes you have found" width="100%"></p>

**Graded on how you think, not on luck.** At the end you get a grade from S to C, a process score for how well you
worked (for the BA: gathering information before concluding, handling stakeholders, controlling scope, writing
testable requirements), an outcome score, a list of the facts you never dug up, and knowledge cards for that role.

<p align="center"><img src="docs/side-story/chapter-result.png" alt="Chapter result: grade C with process and outcome scores" width="100%"></p>

**Projects.** The BA also has a longer project played week by week, like a small version of the CEO game.
As the BA on a 10-week clinic booking system you spend working days on observation, workshops and prototypes,
interview each stakeholder, write stories and acceptance criteria in the backlog, answer email, and keep the
developers from running out of ready work.

<p align="center"><img src="docs/side-story/ba-project.png" alt="BA project, week 1 of 10: project status, BA activities and tabs for stakeholders, backlog and email" width="100%"></p>

Side Story has its own save. Nothing you do there touches your company, your cash or your team in the CEO game,
and the roles don't affect each other either.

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
