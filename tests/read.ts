/** Reads a formula with one notation, for the tests that look at the tree. */
import { DEFAULT_LIMITS, BUILT_IN, NO_MODIFIERS, createModifiers, narrative, obsidiandiceroller, readContext, roll20 } from './engine.ts';
import type { DiceModifier, DicerollerDefaults, FormulaNode, Limits, Notation, NotationRules, RollFunction } from './engine.ts';

/** Only what the parsers read of a function. */
type Functions = ReadonlyMap<string, Pick<RollFunction, 'args'>>;

export interface Formula {
  node: FormulaNode;
  end: number;
  rules: NotationRules;
}

export function read(definition: Notation, formula: string, functions: Functions = BUILT_IN, modifiers: ReadonlyMap<string, DiceModifier> = NO_MODIFIERS, limits: Limits = DEFAULT_LIMITS): Formula {
  const add = Object.fromEntries([...functions].map(([name, fn]) => [name, { evaluate: () => 0, ...fn } as RollFunction]));
  const context = functions === BUILT_IN ? readContext() : readContext({ functions: { builtIns: false, add } });
  const { tree, end = formula.length } = definition.read(formula, { ...context, modifiers, limits });
  return { node: tree, end, rules: definition.rules ?? {} };
}

/** The Roll20 notation. */
export const parse = (formula: string, functions?: Functions, modifiers?: ReadonlyMap<string, DiceModifier>, limits?: Limits): Formula => read(roll20, formula, functions, modifiers, limits);

/** The notation of Dice Roller. */
export const parseFormula = (formula: string, defaults: DicerollerDefaults = {}): Formula => read(obsidiandiceroller.with(defaults), formula);

/** The narrative dice. */
export const parseNarrative = (formula: string): Formula => read(narrative, formula);

export { createModifiers };
