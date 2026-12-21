// A company document (profile, plan, TOR, requirements, quote, contract, kick-off notes, tax
// invoice, monthly and annual reports) drawn as paper. Legacy docView builds the blocks.
import type { ReactNode } from 'react';

/** Text, or text in bold / italics. */
export type Seg = string | [tag: 'b' | 'i', text: string];
export type Cell = string | Seg[];
export type DocBlock = ['t', [Cell, Cell][]] | ['p', Seg[]] | ['h4', string] | ['pn', string];

const segs = (x: Cell): ReactNode => (typeof x === 'string' ? x : x.map((s, i) => (typeof s === 'string' ? s : s[0] === 'b' ? <b key={i}>{s[1]}</b> : <i key={i}>{s[1]}</i>)));

function Block({ b }: { b: DocBlock }) {
  switch (b[0]) {
    case 't': return <table><tbody>{b[1].map(([l, v], i) => <tr key={i}><td>{segs(l)}</td><td>{segs(v)}</td></tr>)}</tbody></table>;
    case 'p': return <p>{segs(b[1])}</p>;
    case 'h4': return <h4>{b[1]}</h4>;
    case 'pn': return <p className="pnote">{b[1]}</p>;
  }
}

export function DocPaper({ co, sub, t, b }: { co: string; sub: string; t: string; b: DocBlock[] }) {
  return (
    <>
      <div className="paper">
        <div className="phd"><b>{co}</b><span>{sub}</span></div>
        <h3>{t}</h3>
        {b.map((x, i) => <Block key={i} b={x} />)}
        <p className="pnote">เอกสารจำลองเพื่อการเรียนรู้</p>
      </div>
      <button className="pri" data-act="close">ปิด</button>
    </>
  );
}
