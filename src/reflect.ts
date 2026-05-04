// Reflective update — invokes the dialectic to derive an updated self-theory.

import type { ReflectInput, SelfTheory } from './types.js';

const REFLECTION_PROMPT = (current: SelfTheory, input: ReflectInput): string => {
  const actionLines = input.recentActions
    .map((a, i) => `  ${i + 1}. ${a.action} [confidence=${a.confidence.toFixed(2)} score=${a.score.toFixed(2)}]`)
    .join('\n');
  return `You are deliberating on an AI agent's self-theory in light of recent actions.

CURRENT SELF-THEORY (v${current.version}):
${current.claims.map((c) => `  - ${c}`).join('\n') || '  (no claims yet)'}

CURRENT TRAITS:
${Object.entries(current.traits).map(([k, v]) => `  - ${k}: ${v.toFixed(2)}`).join('\n') || '  (no traits yet)'}

CONTEXT: ${input.context}

RECENT ACTIONS:
${actionLines || '  (none)'}

TASK: Produce an updated self-theory in light of these actions. The theory MUST be:
- First-person ("I value X", "I have committed to Y")
- Specific and falsifiable
- Grounded in the recent actions where applicable
- Stable: do NOT discard claims unless directly contradicted by the actions

Respond with ONLY a JSON object:
{
  "claims": [string, ...],
  "traits": { "<name>": <number 0-1>, ... },
  "rationale": "<one sentence on why this update makes sense>"
}`;
};

interface DialecticPayload {
  claims: string[];
  traits: Record<string, number>;
  rationale: string;
}

export async function reflectViaDialectic(
  current: SelfTheory,
  input: ReflectInput,
): Promise<{ updatedTheory: Omit<SelfTheory, 'version'>; rationale: string }> {
  const prompt = REFLECTION_PROMPT(current, input);
  const result = await input.dialectic({ problem: prompt, maxRounds: 1 });

  let parsed: DialecticPayload | undefined;
  const match = result.answer.match(/\{[\s\S]*?"claims"[\s\S]*\}/);
  if (match) {
    try {
      const obj = JSON.parse(match[0]) as Partial<DialecticPayload>;
      if (Array.isArray(obj.claims) && typeof obj.traits === 'object' && obj.traits !== null) {
        parsed = {
          claims: (obj.claims as unknown[]).filter((c) => typeof c === 'string') as string[],
          traits: sanitizeTraits(obj.traits as Record<string, unknown>),
          rationale: typeof obj.rationale === 'string' ? obj.rationale : '',
        };
      }
    } catch {
      // fall through to fallback
    }
  }

  // If parse failed, conservatively retain the current theory + record the failure as the cause.
  if (!parsed) {
    return {
      updatedTheory: {
        timestamp: new Date().toISOString(),
        claims: current.claims,
        traits: current.traits,
        lastReflectedCycle: input.currentCycle ?? current.lastReflectedCycle,
        reflectionCause: input.cause ?? 'reflect: dialectic returned unparseable JSON; theory unchanged',
      },
      rationale: 'no change — dialectic JSON parse failed',
    };
  }

  return {
    updatedTheory: {
      timestamp: new Date().toISOString(),
      claims: parsed.claims,
      traits: parsed.traits,
      lastReflectedCycle: input.currentCycle ?? current.lastReflectedCycle,
      reflectionCause: input.cause ?? `reflect after ${input.recentActions.length} actions`,
    },
    rationale: parsed.rationale,
  };
}

function sanitizeTraits(raw: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'number' && !Number.isNaN(v)) {
      out[k] = clamp01(v);
    }
  }
  return out;
}

function clamp01(n: number): number {
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}
