// Mounts React screens into the legacy layout. Each entry replaces one piece of legacy
// innerHTML rendering; the element ids stay the same so legacy CSS still applies.
import { createRoot } from 'react-dom/client';
import type { ReactNode } from 'react';
import { EventLog } from './EventLog';
import { Deals, Projects } from './Deals';
import { OverBar, TimePoints } from './Status';
import { Codex } from './Codex';
import { Company, RoleSummary } from './Company';
import { Finance } from './Finance';
import { Finance2 } from './Finance2';
import { Docs, Inbox } from './Docs';
import { Achievements } from './Achievements';
import { HrTable } from './Hr';
import { Learn } from './Learn';
import { Strategy } from './Strategy';
import { StrategyBi } from './StrategyBi';
import { Sales } from './Sales';
import { ProjectsView } from './ProjectsView';
import { Meeting } from './Meeting';
import { Office } from './Office';
import { TitleMenu } from './TitleMenu';
import { CutIn } from './CutIn';
import { City } from './City';
import { AchToast, CeoPortrait, LogToast } from './Toasts';
import { Advisor } from './Advisor';
import { MeetingHistory } from './MeetingHistory';
import { SideStory } from './side/SideStory';
import { MailPop, SbApN, SbCompany, SbMonth, SbPips, SbProgress, SbYearMonth } from './Chrome';
import { DashDecisions, DashFinance, DashMail, DashRisks } from './Dash';
import { SoundControl } from './SoundControl';
import { startSound } from './audio/scene';
import { watchFocus } from './focus';
import { watchMotion } from './motion';
import { SaveAlert } from './SaveAlert';
import { Guard, watchCrash } from './Crash';
import { LogMini, Market, Receivables, Stats, Team } from './Hq';

const SCREENS: [id: string, node: ReactNode][] = [
  ['log', <EventLog />],
  ['logMini', <LogMini />],
  ['stats', <Stats />],
  ['recv', <Receivables />],
  ['market', <Market />],
  ['team', <Team />],
  ['deals', <Deals />],
  ['projs', <Projects />],
  ['ap', <TimePoints />],
  ['overBar', <OverBar />],
  ['saveBad', <SaveAlert />],
  ['codex', <Codex />],
  ['company', <Company />],
  ['roleSum', <RoleSummary />],
  ['finance', <Finance />],
  ['finance2', <Finance2 />],
  ['docsx', <Docs />],
  ['inboxx', <Inbox />],
  ['achx', <Achievements />],
  ['hrx', <HrTable />],
  ['learnx', <Learn />],
  ['strategy', <Strategy />],
  ['strategy2', <StrategyBi />],
  ['salesx', <Sales />],
  ['projx', <ProjectsView />],
  ['dDec', <DashDecisions />],
  ['dRisk', <DashRisks />],
  ['dFin', <DashFinance />],
  ['dMail', <DashMail />],
  ['meeting', <Meeting />],
  ['office', <Office />],
  ['tmenu', <TitleMenu />],
  ['cutinR', <CutIn />],
  ['city', <City t="game" />],
  ['tcity', <City t="title" />],
  ['hcity', <City t="head" />],
  ['logtw', <LogToast />],
  ['achtw', <AchToast />],
  ['ceoPor', <CeoPortrait />],
  ['advR', <Advisor />],
  ['meets', <MeetingHistory />],
  ['v-side', <SideStory />],
  ['mailPop', <MailPop />],
  ['cbCo', <SbCompany />],
  ['sbYM', <SbYearMonth />],
  ['sbMon', <SbMonth />],
  ['sbPips', <SbPips />],
  ['sbApN', <SbApN />],
  ['sbProg', <SbProgress />],
];

/** Ornaments: a crash there leaves a gap, not a message. */
const QUIET = new Set(['ceoPor', 'cutinR', 'city', 'tcity', 'hcity', 'logtw', 'achtw', 'cbCo', 'sbYM', 'sbMon', 'sbPips', 'sbApN', 'sbProg', 'ap', 'mailPop']);

export function mountScreens() {
  watchCrash();
  for (const [id, node] of SCREENS) {
    const el = document.getElementById(id);
    if (el) createRoot(el).render(<Guard where={id} quiet={QUIET.has(id)}>{node}</Guard>);
  }
  watchFocus();
  watchMotion();
}

/** Settings buttons (app bar #setR, title corner #setT; Side Story's header renders its own), then the scene watcher. */
export function mountSound() {
  for (const id of ['setR', 'setT']) {
    const el = document.getElementById(id);
    if (el) createRoot(el).render(<Guard where={id} quiet><SoundControl /></Guard>);
  }
  startSound();
}
