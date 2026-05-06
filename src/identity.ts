// Identity — top-level orchestrator. Always-on current(), dialectic-only reflect().

import Database from 'better-sqlite3';
import { reflectViaDialectic } from './reflect.js';
import { SelfTheoryStore } from './store.js';
import type { IdentityOptions, MemoryRecorder, ReflectInput, SelfTheory } from './types.js';

const DEFAULT_DB_PATH = './.runcor-identity.db';

export class Identity {
  private db: Database.Database;
  private store: SelfTheoryStore;
  private cached: SelfTheory;
  private memory?: MemoryRecorder;

  constructor(options: IdentityOptions = {}) {
    this.db = new Database(options.dbPath ?? DEFAULT_DB_PATH);
    this.db.pragma('journal_mode = WAL');
    this.store = new SelfTheoryStore(this.db);
    this.memory = options.memory;
    // Hydrate cache: latest snapshot, or seed an empty one
    const existing = this.store.current();
    if (existing) {
      this.cached = existing;
    } else {
      const seeded = this.store.add({
        timestamp: new Date().toISOString(),
        claims: options.seedClaims ?? [],
        traits: {},
        lastReflectedCycle: 0,
        reflectionCause: options.seedClaims && options.seedClaims.length > 0 ? 'initial seed' : undefined,
      });
      this.cached = seeded;
      void this.recordToMemory(seeded);
    }
  }

  /**
   * Mirror a snapshot to the injected MemoryRecorder. No-op when memory is absent.
   * Errors are swallowed (logged via `console.warn`) — memory writes are best-effort and must
   * not break identity's local-store flow. V2's MemoryRecall surfaces identity_snapshot nodes
   * if they make it; if memory.record fails, the local store still has the snapshot.
   */
  private recordToMemory(snapshot: SelfTheory): Promise<void> {
    if (!this.memory) return Promise.resolve();
    const content = renderSnapshotContent(snapshot);
    return Promise.resolve(
      this.memory.record(content, {
        tags: ['identity_snapshot', `version:${snapshot.version}`],
        R: 0.7,
        source: 'runcor-identity',
      }),
    )
      .then(() => undefined)
      .catch((err) => {
        // eslint-disable-next-line no-console
        console.warn(`[runcor-identity] memory.record failed for snapshot v${snapshot.version}:`, err instanceof Error ? err.message : err);
      });
  }

  /** Always-on synchronous read of latest self-theory. O(1). */
  current(): SelfTheory {
    return this.cached;
  }

  /** Render a multi-line, prompt-friendly self-theory block. */
  renderBlock(): string {
    const t = this.cached;
    const lines = [`SELF-THEORY (v${t.version}, last reflected cycle ${t.lastReflectedCycle}):`];
    for (const c of t.claims) lines.push(`  "${c}"`);
    if (Object.keys(t.traits).length > 0) {
      lines.push('TRAITS:');
      for (const [k, v] of Object.entries(t.traits)) lines.push(`  ${k}: ${v.toFixed(2)}`);
    }
    return lines.join('\n');
  }

  /** Reflective update via dialectic — the ONLY way to update claims. */
  async reflect(input: ReflectInput): Promise<SelfTheory> {
    const { updatedTheory } = await reflectViaDialectic(this.cached, input);
    const next = this.store.add(updatedTheory);
    this.cached = next;
    await this.recordToMemory(next);
    return next;
  }

  /** Snapshot history (newest first). */
  history(limit = 10): SelfTheory[] {
    return this.store.history(limit);
  }

  /** Restore a previous snapshot as the new current — appends as a new version. */
  rollbackTo(version: number): SelfTheory | undefined {
    const target = this.store.byVersion(version);
    if (!target) return undefined;
    const restored = this.store.add({
      timestamp: new Date().toISOString(),
      claims: target.claims,
      traits: target.traits,
      lastReflectedCycle: target.lastReflectedCycle,
      reflectionCause: `rollback to v${version}`,
    });
    this.cached = restored;
    void this.recordToMemory(restored);
    return restored;
  }

  /** Get a quantitative trait. Returns undefined if not set. */
  getTrait(name: string): number | undefined {
    return this.cached.traits[name];
  }

  /**
   * Set a quantitative trait. Allowed without dialectic — quantitative beliefs
   * are calibration-style updates, not narrative changes.
   * Appends as a new snapshot.
   */
  setTrait(name: string, value: number): SelfTheory {
    const clamped = value < 0 ? 0 : value > 1 ? 1 : value;
    const next = this.store.add({
      timestamp: new Date().toISOString(),
      claims: this.cached.claims,
      traits: { ...this.cached.traits, [name]: clamped },
      lastReflectedCycle: this.cached.lastReflectedCycle,
      reflectionCause: `setTrait ${name}=${clamped.toFixed(2)}`,
    });
    this.cached = next;
    void this.recordToMemory(next);
    return next;
  }

  /** Total snapshot count. */
  count(): number {
    return this.store.count();
  }

  close(): void {
    this.db.close();
  }
}

/**
 * Render a SelfTheory snapshot as text suitable for `memory.record(content, ...)`.
 * Used by the V2-002 dual-write path; matches the format that V2's MemoryRecall layer reads
 * via `node.content` after filtering by tag `identity_snapshot`.
 */
function renderSnapshotContent(t: SelfTheory): string {
  const lines = [`SELF-THEORY (v${t.version}, last reflected cycle ${t.lastReflectedCycle}):`];
  for (const c of t.claims) lines.push(`  "${c}"`);
  if (Object.keys(t.traits).length > 0) {
    lines.push('TRAITS:');
    for (const [k, v] of Object.entries(t.traits)) lines.push(`  ${k}: ${v.toFixed(2)}`);
  }
  if (t.reflectionCause) lines.push(`REFLECTION CAUSE: ${t.reflectionCause}`);
  return lines.join('\n');
}

export function createIdentity(options: IdentityOptions = {}): Identity {
  return new Identity(options);
}
