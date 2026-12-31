import { message, random, roll } from './engine.ts';
import type { DiceMessage, Outcome, RandomSource, Resolved, RollOptions } from './engine.ts';

/** The English text the engine gives for a message: `english('divZero')`, `english('tooManyDice', { max: 10000 })`. */
export function english(code: string, vars?: Record<string, unknown>): string {
  return (message as (code: string, vars?: Record<string, unknown>) => DiceMessage)(code, vars).text;
}

/** Random numbers that make dice with faces from `min` to `max` show these ones: each number is in the middle of the part of 0 to 1 that gives its face. */
export const ranged = (min: number, max: number, ...shown: number[]): number[] => shown.map((face) => (2 * (face - min) + 1) / (2 * (max - min + 1)));

/** The same for dice that start at 1: `faces(6, 3, 5)` is for a `2d6` that shows 3 and 5. */
export const faces = (sides: number, ...shown: number[]): number[] => ranged(1, sides, ...shown);

/** A random source that returns `values` in order and fails if it runs out (`random.sequence`). */
export function script(...parts: number[][]): RandomSource {
  return random.sequence(parts.flat());
}

/** Rolls `formula` with the Roll20 notation and throws the `DiceError` the engine gives. */
export function rollFormula(formula: string, options: Omit<RollOptions, 'notation'> = {}): Outcome {
  return roll(formula, { notation: 'roll20', ...options });
}

/** A `resolve` for the Roll20 notation: a number is worth itself, and text is a saved formula of that notation. */
export function resolver(names: Record<string, number | string>): (name: string) => Resolved | undefined {
  return (name) => {
    const found = Object.prototype.hasOwnProperty.call(names, name) ? names[name] : undefined;
    return typeof found === 'string' ? { formula: found, notation: 'roll20' } : found;
  };
}
