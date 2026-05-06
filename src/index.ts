// Public API for runcor-identity.

export { createIdentity, Identity } from './identity.js';
export { SelfTheoryStore } from './store.js';
export { reflectViaDialectic } from './reflect.js';

export type {
  SelfTheory,
  ActionRecord,
  DialecticLike,
  IdentityOptions,
  ReflectInput,
  // V2-002 memory injection (T034):
  MemoryRecorder,
} from './types.js';
