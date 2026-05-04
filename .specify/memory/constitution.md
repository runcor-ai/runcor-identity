<!--
Sync Impact Report
==================
Version change: 0.0.0 → 1.0.0 (initial ratification)
-->

# runcor-identity Constitution

## Core Principles

### I. Standalone Sibling First (NON-NEGOTIABLE)

`runcor-identity` MUST be a standalone Node.js package. No modifications to other runcor siblings.

### II. First-Person, Always-On (NON-NEGOTIABLE)

The self-theory MUST be:
- **First-person**: claims are written and stored as the agent's own statements ("I value X", "I have committed to Y")
- **Always-on**: the consumer reads the current self-theory unconditionally each cycle (parallel to Plan + Laws); it is NOT retrieved by relevance score

The library MUST expose `current()` returning the latest self-theory snapshot in O(1) (read from cache or fast SQLite query). It MUST NOT compete with world-facts in any retrieval ranking.

Rationale: From the AGI-harness analysis — "memory of facts about yourself ≠ understanding yourself." Identity is the named, structured self-artifact that distinguishes "to whom did this happen, by whom, with what intent" from raw event memory. Always-on injection is what prevents identity from being silently dropped when world-facts win the relevance score.

### III. Reflective Updates via Dialectic

The self-theory updates ONLY through `reflect()`, which invokes `runcor-dialectic` to produce an updated theory from {current self-theory, recent action history, optional pressure inputs}. Direct writes are not exposed in the public API.

Rationale: Self-theory updates that bypass deliberation are identity drift, not learning. Forcing all updates through the dialectic ensures Player drafts a new theory, Coach critiques it against evidence, Judge ratifies — same convergence-integrity guarantee as everywhere else in the family.

### IV. Persistent Across Restarts

Local SQLite. Survives process restarts, model swaps, prompt edits. Snapshot history is preserved (not just the latest theory) for audit and rollback.

### V. Distinct from World Facts

The self-theory store is SEPARATE from `runcor-memory`'s long-chain memory. Self-facts have different lifecycle (no decay, no promotion threshold) and different access semantics (always-on vs relevance-retrieved). Co-locating them in one decay-aware store would distort the data.

## Quality Gates

- Vitest, ≥80% coverage on `src/`, 100% on `src/store.ts`
- TypeScript strict mode
- Self-theory MUST round-trip cleanly through SQLite

## Governance

Standard semver amendments via `specs/NNN-amendment-...`.

**Version**: 1.0.0 | **Ratified**: 2026-05-04
