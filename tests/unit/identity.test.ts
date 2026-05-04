import { describe, it, expect } from 'vitest';
import { createIdentity } from '../../src/index.js';

describe('Identity — initial state', () => {
  it('starts with empty self-theory if no seed', () => {
    const id = createIdentity({ dbPath: ':memory:' });
    const t = id.current();
    expect(t.version).toBe(1);
    expect(t.claims).toEqual([]);
    expect(t.traits).toEqual({});
    expect(t.lastReflectedCycle).toBe(0);
    id.close();
  });

  it('seeds claims when provided', () => {
    const id = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['I value evidence', 'I avoid premature commitments'],
    });
    expect(id.current().claims).toEqual(['I value evidence', 'I avoid premature commitments']);
    id.close();
  });

  it('current() is synchronous (no async, no LLM)', () => {
    const id = createIdentity({ dbPath: ':memory:' });
    const t = id.current();
    // Type check: current() returns SelfTheory, not Promise<SelfTheory>
    expect(typeof t).toBe('object');
    expect(t.version).toBeGreaterThanOrEqual(1);
    id.close();
  });
});

describe('Identity — renderBlock', () => {
  it('renders a multi-line block with claims and traits', () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['I value X'] });
    id.setTrait('cautious', 0.7);
    const block = id.renderBlock();
    expect(block).toContain('SELF-THEORY');
    expect(block).toContain('I value X');
    expect(block).toContain('cautious: 0.70');
    id.close();
  });

  it('omits TRAITS section when no traits set', () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['I exist'] });
    const block = id.renderBlock();
    expect(block).not.toContain('TRAITS');
    id.close();
  });
});

describe('Identity — reflect', () => {
  it('updates self-theory via dialectic and increments version', async () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['I value evidence'] });
    const startVersion = id.current().version;
    await id.reflect({
      recentActions: [
        { action: 'committed without evidence to ship Friday', confidence: 0.8, score: 0.4 },
      ],
      context: 'CEO of autonomous company, day 14',
      dialectic: async () => ({
        answer: '{"claims":["I value evidence","I caught myself committing without evidence"],"traits":{"cautious":0.6},"rationale":"observed mismatch"}',
      }),
    });
    const t = id.current();
    expect(t.version).toBeGreaterThan(startVersion);
    expect(t.claims).toContain('I caught myself committing without evidence');
    expect(t.traits['cautious']).toBe(0.6);
    id.close();
  });

  it('preserves prior theory if dialectic returns unparseable JSON', async () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['stable claim'] });
    const before = id.current();
    await id.reflect({
      recentActions: [],
      context: 'noise',
      dialectic: async () => ({ answer: 'not JSON at all' }),
    });
    const after = id.current();
    expect(after.claims).toEqual(before.claims);
    // version still incremented (a snapshot is appended even on parse failure)
    expect(after.version).toBeGreaterThan(before.version);
    expect(after.reflectionCause).toContain('unparseable');
    id.close();
  });
});

describe('Identity — history + rollbackTo', () => {
  it('history returns snapshots newest-first', async () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['v1'] });
    await id.reflect({
      recentActions: [],
      context: '',
      dialectic: async () => ({ answer: '{"claims":["v2"],"traits":{},"rationale":""}' }),
    });
    const history = id.history(10);
    expect(history.length).toBe(2);
    expect(history[0]?.claims).toEqual(['v2']);
    expect(history[1]?.claims).toEqual(['v1']);
    id.close();
  });

  it('rollbackTo restores prior snapshot as new version', async () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['v1'] });
    await id.reflect({
      recentActions: [],
      context: '',
      dialectic: async () => ({ answer: '{"claims":["v2"],"traits":{},"rationale":""}' }),
    });
    const restored = id.rollbackTo(1);
    expect(restored).toBeDefined();
    expect(restored?.claims).toEqual(['v1']);
    expect(restored?.reflectionCause).toContain('rollback');
    expect(id.current().claims).toEqual(['v1']);
    id.close();
  });

  it('rollbackTo returns undefined for unknown version', () => {
    const id = createIdentity({ dbPath: ':memory:' });
    expect(id.rollbackTo(999)).toBeUndefined();
    id.close();
  });
});

describe('Identity — traits', () => {
  it('setTrait + getTrait round-trip with clamping', () => {
    const id = createIdentity({ dbPath: ':memory:' });
    id.setTrait('a', 0.5);
    id.setTrait('b', 1.5); // clamped to 1
    id.setTrait('c', -0.3); // clamped to 0
    expect(id.getTrait('a')).toBe(0.5);
    expect(id.getTrait('b')).toBe(1);
    expect(id.getTrait('c')).toBe(0);
    expect(id.getTrait('missing')).toBeUndefined();
    id.close();
  });

  it('setTrait does NOT modify claims', () => {
    const id = createIdentity({ dbPath: ':memory:', seedClaims: ['I exist'] });
    id.setTrait('x', 0.5);
    expect(id.current().claims).toEqual(['I exist']);
    id.close();
  });
});

describe('Identity — Constitution Principle II (no direct claims write)', () => {
  it('public API exposes no addClaim/setClaim/writeClaims method', () => {
    const id = createIdentity({ dbPath: ':memory:' });
    const forbidden = ['addClaim', 'setClaim', 'setClaims', 'writeClaims', 'updateClaims', 'pushClaim'];
    for (const m of forbidden) {
      expect((id as unknown as Record<string, unknown>)[m]).toBeUndefined();
    }
    id.close();
  });
});
