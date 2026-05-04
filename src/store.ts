// SQLite-backed snapshot store. Append-only — no decay (Principle V).

import type Database from 'better-sqlite3';
import type { SelfTheory } from './types.js';

export class SelfTheoryStore {
  constructor(private db: Database.Database) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS self_theory (
        version              INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp            TEXT NOT NULL,
        claims               TEXT NOT NULL,
        traits               TEXT NOT NULL,
        last_reflected_cycle INTEGER NOT NULL,
        reflection_cause     TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_self_theory_version ON self_theory(version DESC);
    `);
  }

  add(theory: Omit<SelfTheory, 'version'>): SelfTheory {
    const info = this.db.prepare(`
      INSERT INTO self_theory (timestamp, claims, traits, last_reflected_cycle, reflection_cause)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      theory.timestamp,
      JSON.stringify(theory.claims),
      JSON.stringify(theory.traits),
      theory.lastReflectedCycle,
      theory.reflectionCause ?? null,
    );
    return { ...theory, version: info.lastInsertRowid as number };
  }

  current(): SelfTheory | undefined {
    const row = this.db.prepare(`SELECT * FROM self_theory ORDER BY version DESC LIMIT 1`).get() as
      | StoreRow | undefined;
    return row ? rowToTheory(row) : undefined;
  }

  byVersion(version: number): SelfTheory | undefined {
    const row = this.db.prepare(`SELECT * FROM self_theory WHERE version = ?`).get(version) as
      | StoreRow | undefined;
    return row ? rowToTheory(row) : undefined;
  }

  history(limit: number): SelfTheory[] {
    const rows = this.db.prepare(`SELECT * FROM self_theory ORDER BY version DESC LIMIT ?`).all(limit) as StoreRow[];
    return rows.map(rowToTheory);
  }

  count(): number {
    const row = this.db.prepare(`SELECT COUNT(*) AS n FROM self_theory`).get() as { n: number };
    return row.n;
  }
}

interface StoreRow {
  version: number;
  timestamp: string;
  claims: string;
  traits: string;
  last_reflected_cycle: number;
  reflection_cause: string | null;
}

function rowToTheory(row: StoreRow): SelfTheory {
  const t: SelfTheory = {
    version: row.version,
    timestamp: row.timestamp,
    claims: JSON.parse(row.claims) as string[],
    traits: JSON.parse(row.traits) as Record<string, number>,
    lastReflectedCycle: row.last_reflected_cycle,
  };
  if (row.reflection_cause !== null) t.reflectionCause = row.reflection_cause;
  return t;
}
