// Tests for V2-002 memory injection (T037).
//
// Verifies that when `IdentityOptions.memory` is provided, every snapshot is dual-written:
//   - to the local SQLite store (existing behavior, unchanged)
//   - to the injected MemoryRecorder tagged ['identity_snapshot', 'version:<N>']
// When memory is absent, behavior is unchanged from v0.1.x (local SQLite only).

import { describe, it, expect, vi } from 'vitest';
import { createIdentity } from '../../src/index.js';
import type { MemoryRecorder } from '../../src/index.js';

interface CapturedRecord {
  content: string;
  options?: { tags?: string[]; R?: number; source?: string };
}

function makeMockMemory(): { recorder: MemoryRecorder; records: CapturedRecord[] } {
  const records: CapturedRecord[] = [];
  return {
    records,
    recorder: {
      async record(content, options) {
        records.push({ content, options });
        return { nodeId: `mock-node-${records.length}` };
      },
    },
  };
}

const mockDialectic = async () =>
  ({ answer: JSON.stringify({ claims: ['I am curious.'], traits: {}, rationale: 'reflected on observations' }) });

describe('memory injection — dual-write', () => {
  it('records initial seed snapshot to memory when configured', async () => {
    const memory = makeMockMemory();
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['I am being initialized.'],
      memory: memory.recorder,
    });

    // Initial seed is async; allow event loop to drain.
    await new Promise((resolve) => setImmediate(resolve));
    expect(memory.records.length).toBe(1);
    expect(memory.records[0].options?.tags).toContain('identity_snapshot');
    expect(memory.records[0].options?.tags?.some((t) => t.startsWith('version:'))).toBe(true);
    expect(memory.records[0].options?.R).toBe(0.7);
    expect(memory.records[0].content).toContain('SELF-THEORY');
    expect(memory.records[0].content).toContain('I am being initialized.');

    identity.close();
  });

  it('does NOT record to memory when not configured', async () => {
    // Just verifying it doesn't throw / break when no memory provided.
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['I am being initialized.'],
    });
    expect(identity.current().claims).toContain('I am being initialized.');
    identity.close();
  });

  it('records reflect() snapshot to memory', async () => {
    const memory = makeMockMemory();
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['I am cautious.'],
      memory: memory.recorder,
    });
    await new Promise((resolve) => setImmediate(resolve));
    const initialCount = memory.records.length;

    await identity.reflect({
      recentActions: [{ action: 'test', confidence: 0.9, score: 0.5 }],
      context: 'observed something interesting',
      dialectic: mockDialectic,
      currentCycle: 5,
      cause: 'test reflection',
    });

    expect(memory.records.length).toBe(initialCount + 1);
    const reflectRecord = memory.records[memory.records.length - 1];
    expect(reflectRecord.options?.tags).toContain('identity_snapshot');
    expect(reflectRecord.content).toContain('SELF-THEORY');
    expect(reflectRecord.content).toContain('I am curious');

    identity.close();
  });

  it('records setTrait snapshot to memory', async () => {
    const memory = makeMockMemory();
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['Initial.'],
      memory: memory.recorder,
    });
    await new Promise((resolve) => setImmediate(resolve));
    const initialCount = memory.records.length;

    identity.setTrait('curiosity', 0.8);
    await new Promise((resolve) => setImmediate(resolve));

    expect(memory.records.length).toBe(initialCount + 1);
    expect(memory.records[memory.records.length - 1].content).toContain('curiosity: 0.80');
  });

  it('records rollbackTo snapshot to memory', async () => {
    const memory = makeMockMemory();
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['Original.'],
      memory: memory.recorder,
    });
    await new Promise((resolve) => setImmediate(resolve));

    identity.setTrait('a', 0.5); // version 2
    identity.setTrait('b', 0.7); // version 3
    await new Promise((resolve) => setImmediate(resolve));
    const beforeRollback = memory.records.length;

    identity.rollbackTo(1);
    await new Promise((resolve) => setImmediate(resolve));

    expect(memory.records.length).toBe(beforeRollback + 1);
    expect(memory.records[memory.records.length - 1].content).toContain('rollback to v1');
  });

  it('memory.record errors do not break local store flow', async () => {
    const failingMemory: MemoryRecorder = {
      record: vi.fn(async () => {
        throw new Error('simulated memory write failure');
      }),
    };

    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['Failing memory.'],
      memory: failingMemory,
    });
    await new Promise((resolve) => setImmediate(resolve));

    // Local store still functional despite memory.record throwing.
    expect(identity.current().claims).toContain('Failing memory.');
    expect(failingMemory.record).toHaveBeenCalled();
    identity.close();
  });

  it('tags include version:<N> with the current snapshot version', async () => {
    const memory = makeMockMemory();
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['v1 claims'],
      memory: memory.recorder,
    });
    await new Promise((resolve) => setImmediate(resolve));

    identity.setTrait('a', 0.5);
    await new Promise((resolve) => setImmediate(resolve));

    // Initial seed = v1, setTrait = v2
    expect(memory.records[0].options?.tags).toContain('version:1');
    expect(memory.records[1].options?.tags).toContain('version:2');
  });

  it('source field is set to runcor-identity', async () => {
    const memory = makeMockMemory();
    const identity = createIdentity({
      dbPath: ':memory:',
      seedClaims: ['Source test.'],
      memory: memory.recorder,
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(memory.records[0].options?.source).toBe('runcor-identity');
    identity.close();
  });
});
