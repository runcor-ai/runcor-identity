# Feature Specification: runcor-identity v1.0 — Self-Theory Artifact

**Feature Branch**: `001-runcor-identity-core`
**Created**: 2026-05-04

## Summary

Standalone TypeScript library: typed self-theory store with always-on read access + dialectic-driven reflective updates. Local SQLite. First-person claims. Distinct from runcor-memory's world-fact storage.

## User Scenarios

### US1 — Read current self-theory in O(1) (P1)

```ts
import { createIdentity } from 'runcor-identity';
const id = createIdentity({ dbPath: ':memory:' });
const theory = id.current();
// theory: { version, claims, lastReflectedCycle, traits, history? }
// Always-on: reads cached snapshot from SQLite, no expensive recomputation
```

**Acceptance**:
1. First call after construction returns a default empty theory `{ version: 1, claims: [], traits: {}, lastReflectedCycle: 0 }`
2. After `reflect()`, `current()` returns the new snapshot
3. `current()` is synchronous — no async, no LLM call

### US2 — Render self-theory as a prompt block (P1)

```ts
const block = id.renderBlock();
// SELF-THEORY (v3, last reflected cycle 14):
//   "I value evidence over speed"
//   "I have committed to revisit pricing on Day 50"
//   ...
// TRAITS:
//   conservative-on-cash: 0.8
```

### US3 — Reflective update via dialectic (P1)

```ts
const updated = await id.reflect({
  recentActions: [
    { action: 'committed without evidence', confidence: 0.8, score: 0.4 },
    { action: 'overspent on marketing', confidence: 0.6, score: 0.3 },
  ],
  context: 'CEO of autonomous company, day 14',
  dialectic, // injected
});
// updated: new theory snapshot with new claims/traits derived by Player/Coach/Judge
```

**Acceptance**:
1. Player drafts an updated theory based on the action history
2. Coach critiques (the dialectic itself handles this — runcor-identity just supplies the prompt)
3. Final theory is parsed and stored as a new snapshot
4. `current()` now returns the new theory

### US4 — Snapshot history (P2)

```ts
const history = id.history(10); // last 10 snapshots, newest first
// Each snapshot includes the version + timestamp + claims + reflectionCause
```

### US5 — Rollback to previous snapshot (P2)

```ts
id.rollbackTo(version: 5); // restores theory at version 5 as the new current
```

### US6 — Trait queries (P2)

```ts
const v = id.getTrait('conservative-on-cash'); // 0-1 or undefined
id.setTrait('conservative-on-cash', 0.85);    // direct trait setter (allowed; traits are quantitative beliefs about self)
```

Note: trait setters bypass the reflective dialectic by design — quantitative scalar updates (calibration-style) don't require a full dialectic round.

## Requirements

- **FR-001**: `createIdentity(options)` factory
- **FR-002**: `current()` synchronous read of latest snapshot
- **FR-003**: `reflect()` async dialectic-driven update
- **FR-004**: `renderBlock()` produces always-on prompt-injection text
- **FR-005**: `history()` and `rollbackTo()` for audit + recovery
- **FR-006**: `getTrait` / `setTrait` for quantitative self-beliefs
- **FR-007**: System MUST persist to local SQLite with snapshot history (configurable path)
- **FR-008**: System MUST NOT decay snapshots (Constitution Principle V — distinct lifecycle from world facts)
- **FR-009**: System MUST NOT call LLMs directly — go through the supplied dialectic
- **FR-010**: TypeScript strict mode
- **FR-011**: Public API MUST NOT expose direct write methods to claims (only via reflect())

## Key Entities

- **SelfTheory** — `{ version, claims: string[], traits: Map<string, number>, lastReflectedCycle, reflectionCause?, timestamp }`
- **ReflectInput** — `{ recentActions, context, dialectic, currentCycle? }`
- **ActionRecord** — `{ action, confidence, score, metadata? }`

## Success Criteria

- **SC-001**: `current()` < 5ms after first call (cached + WAL SQLite)
- **SC-002**: Bundle ≤ 20KB excluding better-sqlite3
- **SC-003**: Zero modifications to other siblings
- **SC-004**: Snapshot history preserved across process restarts

## Constitutional Alignment

- Principle I → SC-003
- Principle II → US1, US2, FR-002, FR-004, FR-011
- Principle III → US3, FR-003, FR-009, FR-011
- Principle IV → FR-007, SC-004
- Principle V → FR-008
