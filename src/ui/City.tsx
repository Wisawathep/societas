// City skyline backgrounds (legacy citySVG / cityHQ; original inline SVG): the title screen
// (.tcity), the red header (.hcity) and the fixed backdrop behind the game (#city). The skyline is
// seeded (its own LCG, same every load); the company HQ in front grows with the team and months,
// lit windows = team, cap stripe = company colour, sign = company name.
import { useGame } from '../store/bridge';
import type { GameState } from '../engine/state';
import { legacyHelpers } from '../store/bridge';

export type CityKind = 'title' | 'head' | 'game';

/** The skyline around the company HQ: [layers drawn before it, layers drawn after it]. */
export function cityLayers(t: CityKind): { pre: string; post: string; hx: number; k: number; near: string; hd: boolean } {const W=1600,H=520,sd=t==='title'?7:t==='head'?11:3;let a=sd*9301+49297;const r=():number=>{a=(a*9301+49297)%233280;return a/233280},ri=(x:number,y:number)=>Math.floor(x+r()*(y-x+1)),k=t==='head'?.72:1,hd=t==='head';
 const P={title:{far:'#8f0016',mid:'#3a0009',near:'#0a0a0a',sun:'#fff',sunO:0,cl:0,win:'#ffd400',glow:'#ffffff00'},head:{far:'#a50019',mid:'#5c000e',near:'#0a0a0a',sun:'#fff',sunO:.9,cl:.25,win:'#ffd400',glow:'#ffffff00'},game:{far:'#33090f',mid:'#1a1a1a',near:'#070707',sun:'#e0001b',sunO:.55,cl:.12,win:'#ffd400',glow:'#b3001866'}}[t];
 let o=`<defs><radialGradient id="cg${t}" cx=".5" cy="1" r=".75"><stop offset="0" stop-color="${P.glow}"/><stop offset="1" stop-color="#00000000"/></radialGradient><linearGradient id="cb${t}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><pattern id="ch${t}" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.6" fill="#000" opacity=".35"/></pattern></defs>`;
 o+=`<rect width="${W}" height="${H}" fill="url(#cg${t})"/>`;
 // sun with halftone and stripes
 const sy=hd?400:250,sr=hd?90:150;if(P.sunO)o+=`<g class="csun" opacity="${P.sunO}"><circle cx="1180" cy="${sy}" r="${sr}" fill="${P.sun}"/><circle cx="1180" cy="${sy}" r="${sr}" fill="url(#ch${t})"/>${(hd?[]:[0,1,2,3]).map(i=>`<rect x="1020" y="${300+i*22}" width="320" height="${4+i*3}" fill="${t==='head'?'#e0001b':'#0a0a0a'}"/>`).join('')}</g>`;
 // searchlights
 o+=`<g class="cbeam"><polygon class="cb1" points="380,520 330,0 430,0" fill="url(#cb${t})"/><polygon class="cb2" points="1320,520 1270,0 1370,0" fill="url(#cb${t})"/></g>`;
 // halftone clouds drifting
 o+=`<g class="cloud" opacity="${P.cl}">${([[200,120,260],[760,70,200],[1350,140,240]] as [number,number,number][]).map(([x,y,w]:[number,number,number])=>`<rect x="${x}" y="${y}" width="${w}" height="26" rx="13" fill="#fff"/><rect x="${x+40}" y="${y-16}" width="${w*.5}" height="24" rx="12" fill="#fff"/>`).join('')}</g>`;
 // far layer
 o+=`<g fill="${P.far}">`;for(let x=-20;x<W;){const w=ri(34,80),h=ri(150,330)*k;o+=`<rect x="${x}" y="${H-h}" width="${w}" height="${h}"/>`;if(r()<.25)o+=`<polygon points="${x+w/2-6},${H-h} ${x+w/2},${H-h-ri(30,70)*k} ${x+w/2+6},${H-h}"/>`;x+=w+ri(-6,8)}o+='</g>';
 // airplane
 o+=`<g class="plane"><circle cx="0" cy="60" r="2.5" fill="#fff"/><circle class="blink" cx="-8" cy="60" r="2.5" fill="#ff2a44"/></g>`;
 // mid layer with windows and a crane
 let wins='';o+=`<g fill="${P.mid}">`;for(let x=-10;x<W;){const w=ri(60,130),h=ri(90,250)*k,y=H-h;o+=`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  for(let wy=y+14;wy<H-20;wy+=18)for(let wx=x+8;wx<x+w-10;wx+=14)if(r()<(hd?.12:.22))wins+=`<rect x="${wx}" y="${wy}" width="6" height="8"${r()<.18?` class="wf" style="animation-delay:-${(r()*9).toFixed(1)}s"`:''}/>`;
  x+=w+ri(4,22)}o+='</g>';o+=`<g fill="${P.win}" opacity=".5">${wins}</g>`;
 if(!hd)o+=`<g stroke="${P.mid}" stroke-width="5" fill="none"><path d="M1460 520 V250 M1460 262 H1300 M1460 262 H1520 M1460 250 L1400 262 M1460 250 L1500 262"/></g><g class="hook"><line x1="1340" y1="262" x2="1340" y2="330" stroke="${P.mid}" stroke-width="2"/><rect x="1326" y="330" width="28" height="12" fill="${P.mid}"/></g><circle class="blink" cx="1460" cy="246" r="4" fill="#ff2a44"/>`;
 const hx=hd?1000:250;
 // near layer
 o+=`<g fill="${P.near}">`;let tops='';for(let x=-10;x<W;){const w=ri(70,150),h=ri(50,170)*(hd?.9:1),y=H-h;if(x>hx-30&&x<hx+170){x=hx+180;continue}o+=`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  if(r()<.35)o+=`<rect x="${x+w*.2}" y="${y-22}" width="22" height="22" rx="3"/><rect x="${x+w*.2+4}" y="${y-30}" width="14" height="10"/>`;
  else if(r()<.5){o+=`<rect x="${x+w*.7}" y="${y-48}" width="3" height="48"/>`;tops+=`<circle class="blink" style="animation-delay:-${(r()*2).toFixed(1)}s" cx="${x+w*.7+1.5}" cy="${y-50}" r="3.5" fill="#ff2a44"/>`}
  x+=w+ri(0,12)}o+='</g>'+tops;
 const pre=o;o='';
 // elevated train
 o+=`<rect x="0" y="${H-18}" width="${W}" height="6" fill="${P.near}"/><g class="train"><rect x="0" y="${H-40}" width="260" height="20" rx="4" fill="${P.near}"/>${Array.from({length:12},(_,i:number)=>`<rect x="${10+i*20}" y="${H-35}" width="12" height="7" fill="${P.win}" opacity=".75"/>`).join('')}</g>`;
 return {pre,post:o,hx,k,near:P.near,hd};
}

export interface HqLook { n: number; month: number; color: string; name?: string }
/** HQ state from the game (legacy cityHQ). */
export function hqLook(s: GameState | null, color: (id: string) => string | undefined): HqLook {
  const P = s?.profile as { color?: string; name?: string } | undefined;
  return { n: s?.team ? s.team.length : 0, month: (s?.month as number) || 1, color: (P && P.color && color(P.color)) || '#e0001b', name: P ? String(P.name || 'SOCIETAS').slice(0, 18) : undefined };
}

/** The company HQ building. The title screen keeps the drawn-once building (legacy never updated it). */
export function HqBuilding({ t, hx, k, near, hd, look }: { t: CityKind; hx: number; k: number; near: string; hd: boolean; look: HqLook | null }) {
  const ty = t === 'title' ? 420 : 430;
  let y = 300, h = 220, col = '#e0001b';
  const wins: React.ReactNode[] = [];
  if (look) {
    const h0 = Math.min(330, 140 + look.n * 16 + Math.min(60, look.month * 2));
    h = Math.round(h0 * (k || 1)); y = 520 - h; col = look.color;
    const rows = Math.max(1, Math.floor((h - (t === 'head' ? 30 : 110)) / 22));
    let i = 0;
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < 5; cx++) {
      const on = i++ < look.n * 2, flick = on && cx % 2;
      wins.push(<rect key={ry * 5 + cx} x={hx + 14 + cx * 26} y={y + 24 + ry * 22} width="14" height="10" fill={on ? '#ffd400' : '#222'} opacity={on ? 0.85 : 1}
        {...(flick ? { className: 'wf', style: { animationDelay: `-${(i % 7) * 1.3}s` } } : {})} />);
    }
  }
  return (
    <g className="hqb" data-hq={t} data-k={k}>
      <rect className="hqbody" x={hx} y={y} width="150" height={h} fill={near} />
      <rect className="hqcap" x={hx} y={y} width="150" height="10" fill={col} />
      <rect className="hqant" x={hx + 72} y={look ? y - 50 : 250} width="5" height="50" fill={near} />
      <circle className="blink" cx={hx + 74.5} cy={look ? y - 52 : 248} r="4" fill="#ff2a44" />
      <g className="hqw">{wins}</g>
      <g className="hqsign" {...(hd ? { display: 'none' } : {})}>
        <polygon points={`232,${ty} 418,${ty - 12} 418,${ty + 24} 232,${ty + 36}`} fill="#fff" />
        <text className="hqname" x="325" y={ty + 20} textAnchor="middle" fontFamily="Anton,Kanit,sans-serif" fontSize="24" fill="#0a0a0a" transform={`rotate(-3.7 325 ${ty + 20})`}>{look?.name ?? 'SOCIETAS'}</text>
      </g>
    </g>
  );
}

const LAYERS: Partial<Record<CityKind, ReturnType<typeof cityLayers>>> = {};
const layers = (t: CityKind) => (LAYERS[t] ??= cityLayers(t));

export function CitySvg({ t, look }: { t: CityKind; look: HqLook | null }) {
  const L = layers(t);
  return (
    <svg viewBox="0 0 1600 520" preserveAspectRatio={t === 'head' ? 'xMaxYMax slice' : 'xMidYMax slice'} xmlns="http://www.w3.org/2000/svg">
      <g dangerouslySetInnerHTML={{ __html: L.pre }} />
      <HqBuilding t={t} hx={L.hx} k={L.k} near={L.near} hd={L.hd} look={t === 'title' ? null : look} />
      <g dangerouslySetInnerHTML={{ __html: L.post }} />
    </svg>
  );
}

export function City({ t }: { t: CityKind }) {
  const s = useGame();
  return <CitySvg t={t} look={t === 'title' ? null : hqLook(s, (id) => legacyHelpers().color(id))} />;
}
