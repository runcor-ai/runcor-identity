// Public types for runcor-identity.

export interface SelfTheory {
  /** Monotonic version, incremented on each reflection. */
  version: number;
  /** First-person claims about the agent. */
  claims: string[];
  /** Quantitative traits (0-1 scalars) — e.g. {'conservative-on-cash': 0.85}. */
  traits: Record<string, number>;
  /** Cycle of last reflective update. 0 if never reflected. */
  lastReflectedCycle: number;
  /** What triggered this reflection (free-form, set by reflect()). */
  reflectionCause?: string;
  /** ISO-8601 of when this snapshot was created. */
  timestamp: string;
}

export interface ActionRecord {
  action: string;
  /** Confidence the agent had when acting. */
  confidence: number;
  /** Trajectory quality score (e.g. from runcor-meta). */
  score: number;
  metadata?: Record<string, unknown>;
}

export interface DialecticLike {
  (config: { problem: string; maxRounds?: number }): Promise<{ answer: string }>;
}

export interface IdentityOptions {
  /** Local SQLite path. Default `./.runcor-identity.db`. Use `:memory:` for tests. */
  dbPath?: string;
  /** Initial seed claims if no snapshots exist. */
  seedClaims?: string[];
  /**
   * Optional MemoryRecorder injection (V2-002 FR-016). When provided, every snapshot
   * (initial seed, reflect(), setTrait(), rollbackTo()) is ALSO written to the recorder
   * tagged `['identity_snapshot', 'version:<N>']` so V2's MemoryRecall layer can surface
   * the latest self-theory via `memory.getAll().filter(n => n.tags?.includes('identity_snapshot'))`.
   *
   * The local SQLite store remains the authoritative source for the sibling's own queries
   * (`current`, `history`, `byVersion`) — this is dual-write, not a replacement.
   * When memory is absent, behavior is unchanged from v0.1.x.
   */
  memory?: MemoryRecorder;
}

/**
 * Minimal interface for writing identity snapshots into a memory store. Compatible with
 * `runcor-memory.MemorySystem.record(...)` without requiring an import on runcor-memory.
 */
export interface MemoryRecorder {
  record(
    content: string,
    options?: { tags?: string[]; R?: number; source?: string },
  ): Promise<unknown>;
}

export interface ReflectInput {
  recentActions: ReadonlyArray<ActionRecord>;
  context: string;
  dialectic: DialecticLike;
  /** Current cycle, stored on the resulting snapshot. */
  currentCycle?: number;
  /** Free-form reason for triggering this reflection. */
  cause?: string;
}
