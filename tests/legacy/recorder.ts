/**
 * The "recorder" table: a `table` for `RollRequest` whose cell depends on
 * the target, on the column and on the number drawn. It has a cell of every
 * kind a table can give, so the net compares them all. A frozen file.
 *
 * Every target that is not one of the fixed ones below is "simple": a row is
 * picked with one draw, and the cell is a number or a short text.
 */
import type { Resolved, TableCell, TableSource } from './types-0.1.1.ts';

type Lookup = (target: string) => TableSource | { error: string } | undefined;

const cell = (text: string, formula?: { formula: string; notation: 'roll20' | 'diceroller' | 'narrative' }): TableCell => (formula ? { text, formula } : { text });

/** What each fixed target gives; the draw is always taken, so the count of draws is the same in both engines. */
const FIXED: Record<string, (draw: number, column: number | null) => TableCell | { error: string }> = {
  Num: (draw) => cell(String(Math.floor(draw * 6) + 1)),
  Texto: () => cell('Espada longa'),
  Formula: () => cell('1d6+1', { formula: '1d6+1', notation: 'roll20' }),
  FormulaDR: () => cell('1d6+1', { formula: '1d6+1', notation: 'diceroller' }),
  FormulaSolta: () => cell('2d6+1'),
  Erro: () => ({ error: 'the row is broken' }),
  Outra: () => cell('[[Armas]]'),
  OutraFormula: () => cell('[[Armas]]', { formula: '[[Armas]]', notation: 'roll20' }),
  Ciclo: () => cell('[[Ciclo]]', { formula: '[[Ciclo]]', notation: 'roll20' }),
};

/** A table that fails to load, and one that is not loaded yet. */
const WHOLE: Record<string, TableSource | { error: string } | undefined> = {
  Quebrada: { error: 'the table is broken' },
  Ausente: undefined,
};

/** The table of the recorder. */
export const recorder: Lookup = (target) => {
  if (Object.prototype.hasOwnProperty.call(WHOLE, target)) return WHOLE[target];
  const fixed = Object.prototype.hasOwnProperty.call(FIXED, target) ? FIXED[target] : null;
  return {
    pick(random, column) {
      const draw = random();
      if (fixed) return fixed(draw, column);
      const row = Math.floor(draw * 4);
      const base = row * 10 + (column ?? 0);
      return row % 2 === 0 ? cell(String(base)) : cell(`${target}-${base}`);
    },
  };
};

/** The targets with a fixed cell, for the slice of the net that uses all of them. */
export const FIXED_TARGETS: readonly string[] = [...Object.keys(FIXED), ...Object.keys(WHOLE)];

/** A `resolve` for a fixed list of names: a number, or a saved formula (`{ formula, notation }`). */
export function namesResolver(names: Record<string, Resolved>): (name: string) => Resolved | undefined {
  return (name) => (Object.prototype.hasOwnProperty.call(names, name) ? names[name] : undefined);
}
