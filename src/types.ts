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
