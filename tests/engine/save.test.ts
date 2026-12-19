import { describe, expect, it } from 'vitest';
import { fresh } from '../../src/engine/state';
import { parseState, readSummary, toDoc } from '../../src/engine/save';

describe('save format', () => {
  it('round-trips state and keeps fields the engine does not know yet', () => {
    const s = { ...fresh(), profile: { name: 'X', len: 12 }, rb: { govs: 3 }, sig: { inb: 1 } };
    const back = parseState(toDoc(s as never).state)!;
    expect(back.rb).toEqual({ govs: 3 });
    expect(back.sig).toEqual({ inb: 1 });
  });
  it('rejects empty, corrupt, v1 and unstarted saves', () => {
    expect(parseState(null)).toBeNull();
    expect(parseState('{oops')).toBeNull();
    expect(parseState(JSON.stringify({ v: 1, profile: {} }))).toBeNull();
    expect(parseState(JSON.stringify(fresh()))).toBeNull();
  });
  it('builds a summary for old docs without one', () => {
    const s = { ...fresh(), month: 5, cash: 99.4, profile: { name: 'Old', color: '#fff' } };
    expect(readSummary({ state: JSON.stringify(s), at: 7 })).toMatchObject({ name: 'Old', month: 5, cash: 99, at: 7 });
  });
});
