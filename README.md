# runcor-identity

> Self-theory artifact for AI agents.
> First-person claims, always-on read, dialectic-driven reflective updates.
> Distinct from world-fact memory.

`runcor-identity` is the cognitive substrate's "who am I" layer. It stores a typed self-theory — first-person claims, quantitative traits, snapshot history — and exposes it for unconditional injection into every prompt. Updates happen ONLY through `reflect()`, which invokes [`runcor-dialectic`](https://github.com/runcor-ai/runcor-dialectic) to deliberate over recent action history.

This is the architectural answer to "memory of facts about yourself ≠ understanding yourself" — identity is the structured, named, always-loaded self-artifact that distinguishes "to whom did this happen, by whom, with what intent" from raw event memory.

## Install

```bash
npm install runcor-identity
```

## Quickstart

```ts
import { createIdentity } from 'runcor-identity';
import { dialectic } from 'runcor-dialectic';

const id = createIdentity({ dbPath: './identity.db' });

// Read current self-theory (always-on, synchronous)
const theory = id.current();

// Render for prompt injection
const block = id.renderBlock();

// Reflect — the only way to update claims
await id.reflect({
  recentActions: [
    { action: 'committed without evidence', confidence: 0.8, score: 0.4 },
  ],
  context: 'CEO of autonomous company, day 14',
  dialectic,
});

// Quantitative trait updates allowed without dialectic
id.setTrait('conservative-on-cash', 0.85);
console.log(id.getTrait('conservative-on-cash')); // 0.85
```

## What it does NOT do

- Does NOT decay snapshots (distinct from runcor-memory's M-formula)
- Does NOT call LLMs directly (all reflection through dialectic)
- Does NOT expose direct write to claims (only via reflect())
- Does NOT compete with world-facts in any retrieval ranking

## License

MIT.
