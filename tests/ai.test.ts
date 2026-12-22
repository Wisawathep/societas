import { describe, expect, it } from 'vitest';
import { askJson, parseAdvisor, parseClientReply, parseExecAnswer, parseGenClient } from '../src/ai';

describe('askJson', () => {
  it('reports no sample, a reply, a failure and a withdrawn permission', async () => {
    expect(await askJson(null, 'x')).toEqual({ ok: false, revoked: false });
    expect(await askJson({ json: async () => ({ a: 1 }) }, 'x')).toEqual({ ok: true, data: { a: 1 } });
    expect(await askJson({ json: async () => { throw new Error('net'); } }, 'x')).toEqual({ ok: false, revoked: false });
    expect(await askJson({ json: async () => { throw Object.assign(new Error('no'), { code: 'not_granted' }); } }, 'x')).toEqual({ ok: false, revoked: true });
  });

  it('stops waiting for an AI that never answers (review 2026-12-22 F7)', async () => {
    let signal: AbortSignal | undefined;
    const hung = { json: (_: string, o?: { signal?: AbortSignal }) => { signal = o?.signal; return new Promise<never>(() => {}); } };
    expect(await askJson(hung, 'x', 20)).toEqual({ ok: false, revoked: false });
    expect(signal?.aborted).toBe(true);
  });
});

describe('client NPC reply', () => {
  const keys = ['pain', 'dm'];
  it('keeps only facts the client has, once', () => {
    expect(parseClientReply({ reply: 'ok', revealed: ['pain', 'pain', 'budget', 3], qtype: 'P' }, keys)).toEqual({ reply: 'ok', revealed: ['pain'], qtype: 'P' });
  });
  it('normalises a bad question type and rejects a reply that is not text', () => {
    expect(parseClientReply({ reply: 'x', qtype: 'Q' }, keys)!.qtype).toBe('X');
    expect(parseClientReply({ reply: 5 }, keys)).toBeNull();
    expect(parseClientReply('text', keys)).toBeNull();
  });
});

describe('executive and advisor answers', () => {
  it('cuts lists and fixes the risk label', () => {
    const r = parseExecAnswer({ answer: 'a', numbers: [1, 2, 3, 4, 5, 6], options: [{ name: 'n', risk: 'มาก' }, {}, {}, {}] })!;
    expect(r.numbers).toEqual(['1', '2', '3', '4', '5']);
    expect(r.options).toHaveLength(3);
    expect(r.options[0]).toEqual({ name: 'n', risk: 'กลาง', why: '' });
    expect(parseExecAnswer({ numbers: [] })).toBeNull();
  });
  it('keeps only cards that exist', () => {
    const r = parseAdvisor({ answer: 'x'.repeat(900), cards: ['spin', 'nope', 7], pick: 'p' }, (k) => k === 'spin')!;
    expect(r.answer).toHaveLength(600);
    expect(r.cards).toEqual(['spin']);
    expect(r.pick).toBe('p');
  });
});

describe('AI-written client', () => {
  const good = { name: 'คลินิก', who: 'หมอ', facts: { pain: { k: 'ปวด', v: 'จองซ้ำ', s: 'P' }, dm: { k: 'ใครอนุมัติ', v: 'หมอ', s: 'Z' }, junk: { k: 'x' }, งบ: { k: 'งบ', v: '3 แสน', s: 'S' }, เวลา: { k: 'เวลา', v: '2 เดือน', s: 'S' } }, opt: { over: 'o', basic: 'b', fit: 'f' } };
  it('needs a name, pain, decision maker and a fitting scope', () => {
    expect(parseGenClient(good)).not.toBeNull();
    expect(parseGenClient({ ...good, opt: { over: 'o' } })).toBeNull();
    expect(parseGenClient({ ...good, facts: { pain: good.facts.pain } })).toBeNull();
    expect(parseGenClient({ ...good, facts: { ...good.facts, pain: { k: 'ปวด' } } })).toBeNull(); // pain without a value (review bugs #13)
    expect(parseGenClient({ ...good, facts: { pain: good.facts.pain, dm: good.facts.dm } })).toBeNull(); // too few facts
  });
  it('drops facts without a value, fixes SPIN tags and fills a missing question', () => {
    const g = parseGenClient(good)!;
    expect(Object.keys(g.facts)).toEqual(['pain', 'dm', 'x3', 'x4']); // Thai keys get their own key
    expect(g.facts.dm!.s).toBe('S');
    expect(g.facts.pain!.q).toBe('เรื่องปวดเป็นยังไงบ้างครับ');
  });
});
