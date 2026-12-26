/**
 * What the tests use of the engine and of the notations: diceglot with the Roll20 notation first, then the ones of Dice
 * Roller, of RPG Dice Roller and the narrative dice, so that a saved formula may be of any of them. `createEngine` and the
 * loose functions start from there.
 */
import * as api from 'diceglot';
import type { DiceConfig, DiceEngine, DiceModifier, RollFunction } from 'diceglot';
import { narrative } from 'diceglot-narrative';
import { roll20 } from '../src/index.ts';

export * from 'diceglot';
export { isNarrative, narrative } from 'diceglot-narrative';
export { findLinks, isInlineRoll, reviewFormula, roll20 } from '../src/index.ts';
export type { Link, Review, ReviewOptions } from '../src/index.ts';

export const ALL = [roll20, api.obsidiandiceroller, api.rpgdiceroller, narrative] as const;

api.configure({ notation: ALL });
const base = api.createEngine({ notation: ALL });

export const createEngine = (config: DiceConfig = {}): DiceEngine => base.with(config);

/** The notation of a call by its name, where Dice Roller has these defaults, for its saved formulas too. */
export function withDefaults(name: string, defaults: api.DicerollerDefaults | undefined): api.NotationChoice {
  if (!defaults) return name;
  const own = api.obsidiandiceroller.with(defaults);
  const chosen = ALL.find((one) => one.name === name);
  return !chosen || chosen.name === own.name ? own : [chosen, own];
}

/** The functions of the package, by name. */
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

/** No modifier of a program. */
export const NO_MODIFIERS: ModifierRegistry = new Map();

export type ModifierRegistry = ReadonlyMap<string, DiceModifier>;

/** A registry with these modifiers of a program, and nothing else. A repeated name is an error. */
export function createModifiers(entries: Iterable<readonly [string, DiceModifier]>): ReadonlyMap<string, DiceModifier> {
  const add: Record<string, DiceModifier> = {};
  for (const [name, modifier] of entries) {
    if (Object.hasOwn(add, name)) throw new Error(`The modifier "${name}" is there twice.`);
    add[name] = modifier;
  }
  api.createEngine({ notation: roll20, modifiers: { add } });
  return api.readContext({ modifiers: { add } }).modifiers;
}
