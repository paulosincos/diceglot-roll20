/** What the tests use of the engine: diceglot with the Roll20 notation, and nothing else. */
import * as api from 'diceglot';
import type { RollFunction } from 'diceglot';
import { roll20 } from '../src/index.ts';

export * from 'diceglot';
export { findLinks, isInlineRoll, reviewFormula, roll20 } from '../src/index.ts';

api.configure({ notation: roll20 });

/** The functions of the engine, by name. */
export const BUILT_IN: ReadonlyMap<string, RollFunction> = api.readContext().functions;

/** A registry with these functions, and nothing else. A repeated name is an error. */
export function createRegistry(entries: Iterable<readonly [string, RollFunction]>): ReadonlyMap<string, RollFunction> {
  const add: Record<string, RollFunction> = {};
  for (const [name, fn] of entries) {
    if (Object.hasOwn(add, name)) throw new Error(`The function "${name}" is there twice.`);
    add[name] = fn;
  }
  return api.readContext({ functions: { builtIns: false, add } }).functions;
}
