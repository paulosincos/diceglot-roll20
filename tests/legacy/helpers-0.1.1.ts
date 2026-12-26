/**
 * The helpers of the parity tests, built on the 0.1.1 facade only. A frozen
 * file: it imports from the adapter and never from `src/`.
 */
import { facade } from './adapter.ts';
import type { DiceMessage, Notation, Outcome, Resolved, RollRequest } from './types-0.1.1.ts';

/** The English text the engine gives for a message: `english('divZero')`, `english('tooManyDice', { max: 10000 })`. */
export function english(code: string, vars?: Record<string, unknown>): string {
  return facade.message(code, vars).text;
}

/**
 * Rolls `formula` with a notation (Roll20 unless told otherwise) and throws the `DiceError`
 * the engine gives, without the hint of the facade: the plain failure of the engine.
 */
export function rollFormula(formula: string, request: Omit<RollRequest, 'notation'> = {}, notation: Notation = 'roll20'): Outcome {
  return facade.rollFormula(formula, { notation, ...request });
}

/** A `resolve` for the Roll20 notation: a number is worth itself, and text is a saved formula of that notation. */
export function resolver(names: Record<string, number | string>): (name: string) => Resolved | undefined {
  return (name) => {
    const found = Object.prototype.hasOwnProperty.call(names, name) ? names[name] : undefined;
    return typeof found === 'string' ? { formula: found, notation: 'roll20' } : found;
  };
}

export type { DiceMessage };
