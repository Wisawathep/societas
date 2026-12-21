// Portraits: large bust silhouettes (original inline-SVG art), moved from legacy 26-screens.js.
// String builders on purpose: legacy code and React (via Html) both insert the markup, and the
// output must stay byte-identical to the v10 build (tests/legacy/portraits.parity.test.ts).
// Looks per role / client kind / executive live in src/content/portraits.json.
import LOOKS from '../content/portraits.json';

/** o: hair, beard, hacc, bacc, g (signature gesture), arm (override, '' = none), tie, flip, w, h, anim, tilt, lean, d, sweat */
export interface Look {
  hair?: string; beard?: number | boolean; hacc?: string[]; bacc?: string[]; g?: string; arm?: string;
  tie?: string; flip?: number | boolean; w?: number | string; h?: number | string; anim?: string;
  tilt?: number; lean?: number; d?: string; sweat?: unknown;
}
export const hsh=(s:unknown):number=>{let h=7;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))|0;return Math.abs(h)};
const PK='#0a0a0a';
const P_HEAD='M80 162 C70 138 52 116 54 84 C56 46 86 28 113 30 C139 32 151 52 150 74 C150 80 151 84 153 88 C157 96 163 103 161 108 C159 111 153 112 153 114 C155 118 155 121 152 123 C154 126 153 129 150 131 C150 136 151 140 146 144 C141 148 129 150 123 150 C121 158 122 166 125 176 L82 178 Z';
const P_BODY='M84 148 L123 148 C120 160 121 168 125 175 C152 182 186 194 198 240 L2 240 C10 204 46 186 84 178 Z';
const P_HAIR:Record<string,string>={
 short:'M55 88 C47 46 82 22 116 25 C144 28 157 48 151 70 C143 58 128 50 110 50 C88 51 70 62 64 94 Z',
 spiky:'M55 90 C49 62 57 42 68 35 L62 17 L82 27 L86 8 L101 23 L112 6 L120 25 L136 14 L135 32 C149 40 157 54 151 70 C140 56 124 50 108 51 C86 52 70 64 64 94 Z',
 slick:'M53 96 C44 52 80 23 118 25 C147 27 159 46 152 66 C138 50 116 44 96 48 C76 52 62 70 61 104 Z',
 gray:'M53 96 C44 52 80 23 118 25 C147 27 159 46 152 66 C138 50 116 44 96 48 C76 52 62 70 61 104 Z',
 curly:'M53 98 C38 92 38 72 48 63 C40 48 52 32 66 34 C68 19 89 12 100 21 C110 8 133 12 135 27 C151 25 162 42 153 56 C161 65 157 77 148 77 C140 62 120 52 100 54 C82 58 70 74 66 98 Z',
 bob:'M52 132 C38 92 48 34 108 26 C146 23 161 50 153 80 C150 72 147 66 142 62 C139 72 132 78 124 80 C120 68 110 60 98 60 C84 72 82 104 86 136 C76 142 60 140 52 132 Z',
 long:'M57 74 C51 38 88 21 118 25 C147 29 157 50 151 72 C139 56 121 50 103 54 C93 72 92 102 87 130 C83 162 74 196 56 222 C40 208 32 186 37 160 C41 130 46 100 57 74 Z',
 bun:'M55 88 C47 46 82 22 116 25 C144 28 157 48 151 70 C143 58 128 50 110 50 C88 51 70 62 64 94 Z M66 38 m-19 0 a19 19 0 1 0 38 0 a19 19 0 1 0 -38 0',
 pony:'M53 96 C44 52 80 23 118 25 C147 27 159 46 152 66 C138 50 116 44 96 48 C76 52 62 70 61 104 Z M60 66 C34 74 24 108 30 156 C40 132 48 104 66 86 Z',
 none:''};
const P_BEARD='M98 132 C100 160 136 166 153 126 C152 134 150 140 146 144 C141 148 129 150 123 150 C112 151 104 146 98 132 Z M138 114 C144 112 152 112 156 116 C152 119 146 119 138 117 Z';
const W2='#fff';
const P_HACC:Record<string,string>={
 glasses:`<path d="M133 83 L153 83 L152 95 L135 95 Z" fill="${PK}" stroke="${W2}" stroke-width="2.8"/><path d="M133 86 L95 84" stroke="${W2}" stroke-width="2.4"/>`,
 headset:`<path d="M72 72 C78 30 132 22 142 52" fill="none" stroke="${W2}" stroke-width="4.5"/><circle cx="96" cy="92" r="12" fill="${PK}" stroke="${W2}" stroke-width="3.2"/><path d="M104 101 C116 122 136 128 152 124" fill="none" stroke="${W2}" stroke-width="3.2"/><circle cx="153" cy="124" r="3.5" fill="${W2}"/>`,
 earpiece:`<circle cx="98" cy="95" r="4" fill="${W2}"/><path d="M98 99 C96 112 92 124 90 140" fill="none" stroke="${W2}" stroke-width="1.6"/>`,
 pen:`<path d="M84 72 L116 82" stroke="${W2}" stroke-width="4" stroke-linecap="round"/><path d="M116 82 L122 84" stroke="var(--hot)" stroke-width="4" stroke-linecap="round"/>`,
 hardhat:`<path d="M49 80 C45 34 84 13 116 15 C147 17 161 40 159 67 L178 72 L178 81 L47 82 Z" fill="var(--yel)"/><path d="M106 17 C112 34 112 60 110 80" fill="none" stroke="${PK}" stroke-width="3"/><path d="M47 82 L178 81" stroke="${PK}" stroke-width="2"/>`,
 beanie:`<path d="M53 80 C48 34 84 14 115 17 C145 20 158 42 153 68 Z" fill="${PK}" stroke="${W2}" stroke-width="2.4"/><path d="M53 70 C86 60 120 56 153 60 L153 70 C120 66 86 70 53 80 Z" fill="${PK}" stroke="${W2}" stroke-width="2"/><path d="M70 30 L72 62 M90 22 L92 58 M110 19 L110 56 M130 24 L128 56" stroke="${W2}" stroke-width="1.2" opacity=".55"/>`,
 capback:`<path d="M53 76 C49 36 84 19 114 21 C143 23 156 42 152 64 Z" fill="${PK}" stroke="${W2}" stroke-width="2.6"/><path d="M58 64 L22 74 L24 84 L60 76 Z" fill="${PK}" stroke="${W2}" stroke-width="2.6"/><circle cx="104" cy="22" r="4" fill="${W2}"/>`,
 beret:`<path d="M54 58 C60 18 146 8 166 40 C158 54 110 54 54 58 Z" fill="${PK}" stroke="${W2}" stroke-width="2.6"/><path d="M110 14 L112 5" stroke="${W2}" stroke-width="4" stroke-linecap="round"/>`,
 bandana:`<path d="M53 82 C49 38 84 19 114 21 C143 23 157 44 152 68 C130 56 90 60 53 82 Z" fill="${W2}"/><path d="M55 78 L26 64 L32 88 Z M56 80 L28 100 L46 102 Z" fill="${W2}"/><circle cx="84" cy="44" r="3" fill="var(--hot)"/><circle cx="112" cy="34" r="3" fill="var(--hot)"/><circle cx="106" cy="54" r="3" fill="var(--hot)"/><circle cx="134" cy="48" r="3" fill="var(--hot)"/>`,
 graystreak:`<path d="M70 46 C90 32 120 30 146 42" fill="none" stroke="#bdbdbd" stroke-width="5" stroke-linecap="round"/>`
};
const P_BACC:Record<string,(t?:string)=>string>={
 suit:(t?:string)=>`<path d="M125 175 L111 240" stroke="${W2}" stroke-width="3.2"/><path d="M125 175 L144 204 L135 240" fill="none" stroke="${W2}" stroke-width="3.2"/><path d="M121 168 L130 188 L138 176 Z" fill="${W2}"/><path d="M127 184 L133 184 L138 234 L130 240 L123 234 Z" fill="${t||'var(--hot)'}"/>`,
 blazer:()=>`<path d="M125 175 L111 240" stroke="${W2}" stroke-width="3.2"/><path d="M125 175 L144 204 L135 240" fill="none" stroke="${W2}" stroke-width="3.2"/><path d="M120 166 L128 192 L140 178 Z" fill="${W2}"/>`,
 collar:()=>`<path d="M119 166 L128 190 L140 177 Z" fill="${W2}"/><path d="M128 190 L126 240" stroke="${W2}" stroke-width="1.6" opacity=".6"/>`,
 hoodie:()=>`<path d="M86 178 C58 170 50 142 62 124 C68 150 78 164 98 172 Z" fill="${PK}" stroke="${W2}" stroke-width="2.4"/><path d="M127 182 L129 216 M136 184 L140 212" stroke="${W2}" stroke-width="3" stroke-linecap="round"/>`,
 phones:()=>`<path d="M90 168 C86 192 124 198 130 178" fill="none" stroke="${W2}" stroke-width="5"/><ellipse cx="88" cy="176" rx="9" ry="11" fill="${PK}" stroke="${W2}" stroke-width="3"/>`,
 turtle:()=>`<path d="M84 150 L123 148 C121 158 122 168 126 178 L84 180 Z" fill="${PK}" stroke="${W2}" stroke-width="2"/><path d="M86 160 L122 158 M86 169 L124 167" stroke="${W2}" stroke-width="1.4" opacity=".6"/>`,
 coat:()=>`<path d="M125 175 L106 240" stroke="${W2}" stroke-width="4.5"/><path d="M124 176 L148 206 L141 240" fill="none" stroke="${W2}" stroke-width="4.5"/><path d="M98 172 C94 202 118 216 134 208 C146 200 142 178 130 172" fill="none" stroke="#9fe" stroke-width="3"/><circle cx="117" cy="222" r="6.5" fill="#9fe"/><path d="M117 215 L118 206" stroke="#9fe" stroke-width="3"/>`,
 vest:()=>`<path d="M26 214 C70 208 150 208 194 214" fill="none" stroke="var(--yel)" stroke-width="8"/><path d="M138 186 L150 240" stroke="var(--yel)" stroke-width="8"/>`,
 uniform:()=>`<path d="M58 188 L102 180 L104 192 L60 199 Z" fill="${W2}"/><path d="M66 190 L96 185" stroke="var(--yel)" stroke-width="3"/><path d="M119 166 L128 190 L140 177 Z" fill="${W2}"/><rect x="150" y="206" width="22" height="6" fill="var(--yel)"/>`,
 lanyard:()=>`<path d="M96 177 C104 198 116 208 126 214" fill="none" stroke="var(--yel)" stroke-width="3"/><rect x="118" y="210" width="20" height="26" rx="2" fill="${W2}" transform="rotate(-12 128 223)"/>`,
 apron:()=>`<path d="M118 178 L128 240 M94 180 L86 240" stroke="${W2}" stroke-width="6"/><path d="M86 228 L128 226" stroke="${W2}" stroke-width="3"/>`,
 cardigan:()=>`<path d="M125 176 L119 240" stroke="${W2}" stroke-width="3"/><circle cx="123" cy="200" r="2.8" fill="${W2}"/><circle cx="121" cy="220" r="2.8" fill="${W2}"/><path d="M121 168 C126 178 132 182 138 182" fill="none" stroke="${W2}" stroke-width="2"/>`,
 pocketsq:()=>`<path d="M60 214 L72 206 L76 216 Z" fill="${W2}"/>`
};
const cap=(x1:number,y1:number,x2:number,y2:number,w:number)=>`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${W2}" stroke-width="${w+6}" stroke-linecap="round"/><path d="M${x1} ${y1} L${x2} ${y2}" stroke="${PK}" stroke-width="${w}" stroke-linecap="round"/>`;
const fistAt=(x:number,y:number)=>`<rect x="${x-17}" y="${y-15}" width="34" height="30" rx="10" fill="${PK}" stroke="${W2}" stroke-width="3"/><path d="M${x-10} ${y-15} L${x-10} ${y-4} M${x-1} ${y-15} L${x-1} ${y-4} M${x+8} ${y-15} L${x+8} ${y-4}" stroke="${W2}" stroke-width="1.6" opacity=".7"/>`;
const finger=(x1:number,y1:number,x2:number,y2:number,w=9)=>cap(x1,y1,x2,y2,w);
const palmAt=(x:number,y:number,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-15" y="-20" width="30" height="34" rx="11" fill="${PK}" stroke="${W2}" stroke-width="3"/><path d="M-8 -20 L-8 -32 M0 -20 L0 -35 M8 -20 L8 -32" stroke="${W2}" stroke-width="9.5" stroke-linecap="round"/><path d="M-8 -20 L-8 -32 M0 -20 L0 -35 M8 -20 L8 -32" stroke="${PK}" stroke-width="6" stroke-linecap="round"/><path d="M15 -2 L24 -12" stroke="${W2}" stroke-width="10" stroke-linecap="round"/><path d="M15 -2 L24 -12" stroke="${PK}" stroke-width="6.5" stroke-linecap="round"/></g>`;
const RECT=(x:number,y:number,w:number,h:number,r:number,extra='',fill=PK)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${fill}" stroke="${W2}" stroke-width="3" transform="rotate(${r} ${x+w/2} ${y+h/2})"/>${extra}`;
export const P_GEST:Record<string,string>={
 laptop:`<path d="M92 194 L178 184 L186 240 L98 244 Z" fill="${PK}" stroke="${W2}" stroke-width="3"/><circle cx="140" cy="214" r="7" fill="none" stroke="var(--hot)" stroke-width="3"/>`+fistAt(104,206)+fistAt(176,198),
 peace:cap(198,252,178,160,26)+fistAt(172,146)+finger(166,134,158,104)+finger(178,134,188,106),
 glasses:cap(204,252,186,150,24)+fistAt(176,128)+finger(170,116,150,94,8),
 cross:cap(40,234,168,208,28)+cap(54,208,184,230,28),
 tablet:RECT(118,170,50,66,-8,`<rect x="124" y="176" width="38" height="52" fill="var(--hot)" opacity=".8" transform="rotate(-8 143 202)"/>`)+cap(150,252,150,238,22)+fistAt(150,232),
 idea:cap(198,252,188,170,28)+fistAt(186,158)+finger(182,146,184,110),
 pen:cap(190,252,170,160,24)+fistAt(164,148)+`<path d="M158 136 L150 124" stroke="${W2}" stroke-width="5" stroke-linecap="round"/><path d="M164 144 L158 136" stroke="var(--yel)" stroke-width="5" stroke-linecap="round"/>`,
 clipboard:RECT(126,146,50,66,6,`<path d="M134 166 L166 169 M133 180 L165 183 M132 194 L156 196" stroke="${PK}" stroke-width="2.5"/><rect x="141" y="142" width="20" height="8" fill="${PK}"/>`,W2)+cap(200,252,182,206,24)+fistAt(178,200),
 chin:cap(140,252,158,176,26)+cap(144,160,166,152,22),
 blueprint:cap(78,252,72,204,26)+`<path d="M70 200 L36 122" stroke="${W2}" stroke-width="22" stroke-linecap="round"/><path d="M70 200 L36 122" stroke="#5aa9ff" stroke-width="16" stroke-linecap="round"/><path d="M60 178 L48 150" stroke="${W2}" stroke-width="2"/>`+fistAt(72,196),
 mug:cap(200,252,184,178,26)+RECT(158,128,30,36,0,`<path d="M188 136 C200 136 200 154 188 154" fill="none" stroke="${W2}" stroke-width="3"/><path d="M166 120 C162 112 170 108 166 100 M178 120 C174 112 182 108 178 100" fill="none" stroke="${W2}" stroke-width="2.5" opacity=".8" class="steam"/>`,W2)+fistAt(176,170),
 ear:cap(46,252,72,160,26)+palmAt(92,108,-10),
 magnifier:cap(200,252,186,176,24)+fistAt(180,164)+`<path d="M176 152 L168 128" stroke="${W2}" stroke-width="7" stroke-linecap="round"/><circle cx="160" cy="104" r="20" fill="#ffffff22" stroke="${W2}" stroke-width="5"/>`,
 checklist:RECT(126,146,50,66,6,`<path d="M134 168 l5 6 l10 -12 M134 186 l5 6 l10 -12" fill="none" stroke="var(--hot)" stroke-width="3.5"/><path d="M152 170 L168 171 M152 188 L168 189" stroke="${PK}" stroke-width="2.5"/>`,W2)+cap(200,252,182,206,24)+fistAt(178,200),
 palette:`<path d="M120 196 C120 176 160 168 184 182 C200 192 196 214 182 220 C172 224 172 232 160 236 C140 242 120 224 120 196 Z" fill="${W2}"/><circle cx="140" cy="196" r="5" fill="var(--hot)"/><circle cx="158" cy="186" r="5" fill="var(--yel)"/><circle cx="176" cy="196" r="5" fill="#5aa9ff"/><circle cx="148" cy="218" r="6" fill="${PK}"/>`+cap(204,252,186,170,22)+fistAt(182,156)+`<path d="M184 146 L196 100" stroke="${W2}" stroke-width="5" stroke-linecap="round"/>`,
 phoneEar:cap(118,252,104,150,26)+RECT(88,78,18,46,-8,'',PK)+palmAt(100,128,0),
 tie:cap(186,252,146,206,24)+fistAt(136,192)+finger(128,184,130,176,8),
 palm:cap(200,252,188,204,26)+`<g transform="translate(178 182) rotate(-70)"><rect x="-15" y="-20" width="30" height="34" rx="11" fill="${PK}" stroke="${W2}" stroke-width="3"/></g>`+`<path d="M160 176 L150 170 M162 186 L150 184 M164 196 L152 198" stroke="${W2}" stroke-width="9.5" stroke-linecap="round"/><path d="M160 176 L150 170 M162 186 L150 184 M164 196 L152 198" stroke="${PK}" stroke-width="6" stroke-linecap="round"/>`,
 watch:cap(48,236,150,206,26)+`<rect x="102" y="204" width="18" height="16" rx="3" fill="${W2}" transform="rotate(-16 111 212)"/>`+fistAt(156,204),
 calc:RECT(132,178,46,60,-6,`<rect x="140" y="186" width="30" height="12" fill="#9fe" transform="rotate(-6 155 192)"/><path d="M140 208 h6 M152 207 h6 M164 206 h6 M141 220 h6 M153 219 h6 M165 218 h6" stroke="${PK}" stroke-width="5"/>`,W2)+cap(196,252,182,226,22)+fistAt(178,222),
 wave:cap(200,252,194,160,26)+palmAt(186,132,12),
 docs:RECT(108,196,78,40,-4,'',W2)+RECT(112,188,74,40,-2,`<path d="M120 200 L176 198 M120 210 L170 208" stroke="${PK}" stroke-width="2.5"/>`,W2)+cap(204,252,190,222,24)+fistAt(186,214),
 fist:cap(198,252,184,100,30)+fistAt(182,78),
 steth:cap(198,252,180,192,24)+fistAt(170,180)+`<circle cx="156" cy="176" r="9" fill="#9fe" stroke="${W2}" stroke-width="2.5"/>`,
 hat:cap(204,252,192,118,24)+fistAt(180,84),
 cuff:cap(46,240,150,216,24)+`<circle cx="148" cy="214" r="4" fill="var(--yel)"/>`+fistAt(168,206)+cap(200,252,176,212,22),
 thumb:cap(186,252,170,200,28)+cap(170,174,171,150,11)+fistAt(166,188),
 facepalm:cap(200,252,180,152,28)+`<ellipse cx="160" cy="110" rx="17" ry="25" transform="rotate(-14 160 110)" fill="${PK}" stroke="${W2}" stroke-width="3"/>`,
 shake:cap(112,240,190,216,28)+`<rect x="180" y="200" width="30" height="26" rx="9" fill="${PK}" stroke="${W2}" stroke-width="3"/>`,
 phone:`<rect x="148" y="184" width="24" height="40" rx="4" fill="${W2}" transform="rotate(-16 160 204)" class="glow"/>`+cap(126,252,156,226,26)+cap(152,226,170,218,20),
 steeple:cap(60,252,120,206,24)+cap(196,252,150,206,24)+`<path d="M120 206 L136 170 L150 206" fill="${PK}" stroke="${W2}" stroke-width="3" stroke-linejoin="round"/>`
};
const P_ARM=P_GEST;
/** The inside of a portrait's <svg> (React renders the svg element itself, see Portraits.tsx). */
export function portraitInner(o:Look):string{const hair=P_HAIR[o.hair??'']||'',back=o.hair==='long'||o.hair==='pony';const tilt=o.tilt||0;
 const rimH=`<path d="${P_HEAD}"/>${hair?`<path d="${hair}"/>`:''}${o.beard?`<path d="${P_BEARD}"/>`:''}`;
 const head=`<g transform="rotate(${tilt} 104 160)"><g class="ph"><g class="rim" transform="translate(3 -2)" fill="${W2}">${rimH}</g><path d="${P_HEAD}" fill="${PK}"/>${hair?`<path d="${hair}" fill="${PK}"/>`:''}${o.beard?`<path d="${P_BEARD}" fill="${PK}"/>`:''}${(o.hacc||[]).map((a:string)=>P_HACC[a]||'').join('')}</g></g>`;
 const body=`<g class="pb"><g transform="translate(3 -2)" fill="${W2}"><path d="${P_BODY}"/></g><path d="${P_BODY}" fill="${PK}"/>${(o.bacc||[]).map((a:string)=>P_BACC[a]?P_BACC[a](o.tie):'').join('')}</g>`;
 const armK=o.arm!==undefined&&o.arm!==''?o.arm:(o.arm===''?'':o.g);
 const inner0=`${back?`<g transform="rotate(${tilt} 104 160)"><g class="ph"><path d="${hair}" fill="${W2}" transform="translate(3 -2)"/><path d="${hair}" fill="${PK}"/></g></g>`:''}${body}${head}${armK?`<g class="pa">${P_ARM[armK]||''}</g>`:''}${o.sweat?`<g class="sw"><path d="M60 60 q4 8 0 12 q-4 -4 0 -12Z M44 90 q4 8 0 12 q-4 -4 0 -12Z" fill="#9fe"/></g>`:''}`;
 const inner=`<g class="br"><g transform="rotate(${o.lean||0} 100 240)">${inner0}</g></g>`;
 return o.flip?`<g transform="translate(200 0) scale(-1 1)">${inner}</g>`:inner}
export function portrait(o:Look):string{
 return `<svg class="por p-${o.anim||'idle'}" viewBox="0 0 200 240" ${o.w?`width="${o.w}" height="${o.h}"`:''} aria-hidden="true" focusable="false" style="--d:${o.d||'0s'}">${portraitInner(o)}</svg>`}

export const PLOOK: Record<string, Look[]> = LOOKS.role;
export const CLOOK: Record<string, Look[]> = LOOKS.client;
export const CLAB: Record<string, string> = LOOKS.clientLabel;
export const EXL: Record<string, Look> = LOOKS.exec;
const DEFAULT_LOOK: Look = { hair: 'short', bacc: ['collar'] };

export interface Person { r?: string; n?: string; id?: string | number }
export const pLook = (p: Person): Look => { const L = PLOOK[p.r ?? ''] || [DEFAULT_LOOK]; return L[hsh(p.n || p.id) % L.length]!; };
export const avatarLook = (p: Person, w = 84, h = 101): Look => Object.assign({ w, h, anim: 'idle', d: -(hsh(p.n) % 30) / 10 + 's' }, pLook(p));
export function avatar(p: Person, w?: number, h?: number): string {
  return `<span class="av">${portrait(avatarLook(p, w, h))}</span>`;
}

export interface ClientLike { name?: string; who?: string; type?: string }
export function cKind(c: ClientLike, id: string): string {
  const t = String((c.name || '') + ' ' + (c.who || ''));
  if (id === 'clinic' || /คลินิก|โรงพยาบาล|ทันต|แพทย์|สุขภาพ/.test(t)) return 'doctor';
  if (id === 'factory' || /โรงงาน|ผลิต|อุตสาหกรรม|โลจิสติกส์|คลังสินค้า/.test(t)) return 'factory';
  if (c.type === 'st' || /สตาร์ทอัพ|startup|Marketplace|ผู้ก่อตั้ง/i.test(t)) return 'founder';
  if (String(c.type).startsWith('gov') || /เทศบาล|สำนักงาน|กรม|องค์การ|มหาวิทยาลัย|ราชการ/.test(t)) return 'officer';
  if (/ร้าน|ค้าปลีก|อาหาร|คาเฟ่|โรงแรม|ท่องเที่ยว/.test(t)) return 'shop';
  return 'exec';
}
export function cLook(c: ClientLike | undefined, id: string): Look & { k: string; lab: string } {
  c = c || {}; const k = cKind(c, id), L = CLOOK[k]!;
  return Object.assign({ k, lab: CLAB[k]! }, L[hsh(c.who || id) % L.length]!);
}
const escAttr = (s: unknown) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
export const clientAvLook = (c: ClientLike | undefined, id: string, w = 84, h = 101): Look & { lab: string } =>
  Object.assign({ w, h, anim: 'idle', tie: '#fff', d: -(hsh(id) % 30) / 10 + 's' }, cLook(c, id));
export function clientAv(c: ClientLike | undefined, id: string, w?: number, h?: number): string {
  const L = clientAvLook(c, id, w, h);
  return `<span class="av cl" title="${escAttr(L.lab)}">${portrait(L)}</span>`;
}
/** The CEO: tie in the company colour. */
export const ceoLook = (tie: string): Look => ({ hair: 'slick', bacc: ['suit'], g: 'steeple', tie });
