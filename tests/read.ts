/** Reads a formula with the Roll20 notation, for the tests that look at the tree. */
import { BUILT_IN, DEFAULT_LIMITS, readContext, roll20 } from './engine.ts';
import type { DiceModifier, FormulaNode, Limits, NotationRules, RollFunction } from './engine.ts';

/** Only what the parser reads of a function. */
type Functions = ReadonlyMap<string, Pick<RollFunction, 'args'>>;

export interface Formula {
  node: FormulaNode;
  end: number;
  rules: NotationRules;
}

export function parse(formula: string, functions: Functions = BUILT_IN, modifiers: ReadonlyMap<string, DiceModifier> = new Map(), limits: Limits = DEFAULT_LIMITS): Formula {
  const add = Object.fromEntries([...functions].map(([name, fn]) => [name, { evaluate: () => 0, ...fn } as RollFunction]));
  const context = functions === BUILT_IN ? readContext() : readContext({ functions: { builtIns: false, add } });
  const { tree, end = formula.length } = roll20.read(formula, { ...context, modifiers, limits });
  return { node: tree, end, rules: roll20.rules ?? {} };
}
