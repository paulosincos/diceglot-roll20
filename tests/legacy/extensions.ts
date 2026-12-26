/**
 * A fixed set of external functions and modifiers. Together they use every
 * method of `FunctionArg`, `FunctionContext`, `ModifierArg` and
 * `ModifierDice`, and they give every kind of result (and the ones that are
 * refused). The recorded answers are of these objects. A frozen
 * file.
 *
 * `insideExtension()` says whether one of them is running: each one counts
 * itself in and out, so the net can tell where a random draw happens.
 */
import type { DiceModifier, FunctionContext, FunctionArg, FunctionResult, RollFunction, RolledItem } from './types-0.1.1.ts';

let running = 0;

/** Is a function or a modifier of this file running now? */
export function insideExtension(): boolean {
  return running > 0;
}

function counted<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  return (...args) => {
    running++;
    try {
      return fn(...args);
    } finally {
      running--;
    }
  };
}

const numeric = (item: RolledItem): number => (item.value.kind === 'number' ? item.value.value : 0);

/** The external functions, as the entries of `createRegistry`. */
export const extensionFunctions: [string, RollFunction][] = [
  // A calculation on a number.
  ['twice', { args: { min: 1, max: 1 }, map: counted((value: number) => value * 2) }],
  // Reads the text, the label and the items of its argument, and gives a number.
  [
    'bonus',
    {
      args: { min: 1, max: 1 },
      evaluate: counted((args: FunctionArg[], ctx: FunctionContext) => {
        const rolled = args[0].roll();
        const extra = args[0].text.length + (args[0].label ? 1 : 0);
        return rolled.items.reduce((sum, item) => sum + numeric(item), ctx.average ? 0 : extra);
      }),
    },
  ],
  // Rolls every argument and gives the best one, with a note and the dice of the winner.
  [
    'bestof',
    {
      args: { min: 2, max: 3 },
      evaluate: counted((args: FunctionArg[]): FunctionResult => {
        const all = args.map((arg) => arg.roll().items[0]);
        const best = all.reduce((a, b) => (numeric(b) > numeric(a) ? b : a));
        return { items: [best], notes: ['best of the arguments'] };
      }),
    },
  ],
  // Opens its argument in parts, as `each` does, and gives the parts back.
  [
    'parts',
    {
      args: { min: 1, max: 1 },
      evaluate: counted((args: FunctionArg[], ctx: FunctionContext): FunctionResult => {
        const rolled = args[0].roll();
        if (!rolled.parts) ctx.fail('this argument cannot be opened in parts');
        return { items: rolled.parts };
      }),
    },
  ],
  // A whole number from 1 to 5, then that many dice drawn through the context.
  [
    'howmany',
    {
      args: { min: 1, max: 1 },
      evaluate: counted((args: FunctionArg[], ctx: FunctionContext) => {
        const n = args[0].integer(1, 5);
        let total = 0;
        for (let i = 0; i < n; i++) total += ctx.average ? 3.5 : ctx.rollDie(6);
        return total;
      }),
    },
  ],
  // Text result.
  ['said', { args: { min: 1, max: 1 }, evaluate: counted((args: FunctionArg[]): FunctionResult => ({ items: [{ value: { kind: 'text', text: `said ${args[0].text}` }, dice: [] }] })) }],
  // Tally result, from narrative symbols.
  [
    'tallyof',
    {
      args: { min: 0, max: 0 },
      evaluate: counted((): FunctionResult => ({ items: [{ value: { kind: 'tally', items: [{ symbol: 'success', count: 2 }, { symbol: 'threat', count: 1 }] }, dice: [], highlight: null }] })),
    },
  ],
  // A list of two results, one with a label and a highlight, and a note that is a message.
  [
    'listof',
    {
      args: { min: 0, max: 0 },
      evaluate: counted((): FunctionResult => ({
        items: [
          { value: { kind: 'number', value: 4 }, dice: [], label: 'first', highlight: 'max' },
          { value: { kind: 'number', value: 1 }, dice: [], highlight: 'min' },
        ],
        notes: [{ code: 'stuntPoints', vars: { points: 1 }, text: '1 Stunt Points' }, 'a note'],
      })),
    },
  ],
  // Fails with a text, and with a message.
  ['refuse', { args: { min: 0, max: 0 }, evaluate: counted((_args: FunctionArg[], ctx: FunctionContext): number => ctx.fail('no way')) }],
  ['refusemessage', { args: { min: 0, max: 0 }, evaluate: counted((_args: FunctionArg[], ctx: FunctionContext): number => ctx.fail({ code: 'divZero', vars: {}, text: 'A number cannot be divided by zero.' })) }],
  // Throws a plain `Error` (never a `DiceError`, which is a different class in each engine).
  [
    'boom',
    {
      args: { min: 0, max: 0 },
      evaluate: counted((): number => {
        throw new Error('boom');
      }),
    },
  ],
  // Results that are not valid: a promise, a number that is not finite and a shape that is wrong.
  ['later', { args: { min: 0, max: 0 }, evaluate: counted(() => Promise.resolve(1) as unknown as number) }],
  ['infinite', { args: { min: 0, max: 0 }, evaluate: counted(() => Infinity) }],
  ['garbage', { args: { min: 0, max: 0 }, evaluate: counted(() => 'x' as unknown as number) }],
];

/** The external modifiers, as the entries of `createModifiers`. */
export const extensionModifiers: [string, DiceModifier][] = [
  // Keeps the best `number` dice.
  [
    'top',
    {
      takes: 'number',
      required: true,
      groups: false,
      average: false,
      apply: counted((dice, arg) => {
        const sorted = [...dice.kept].sort((a, b) => b.value - a.value);
        for (const piece of sorted.slice(arg.number ?? 1)) dice.discard(piece);
      }),
    },
  ],
  // Keeps the dice for which the condition is true; it also works in an average and after a group.
  [
    'only',
    {
      takes: 'target',
      required: true,
      groups: true,
      average: true,
      apply: counted((dice, arg) => {
        for (const piece of dice.kept) if (arg.test && !arg.test(piece.value)) dice.discard(piece);
      }),
    },
  ],
  // Rolls the lowest die again, and does not catch what `reroll` throws.
  [
    'xx',
    {
      takes: 'nothing',
      required: false,
      groups: false,
      average: false,
      apply: counted((dice) => {
        const [lowest] = [...dice.kept].sort((a, b) => a.value - b.value);
        if (lowest) dice.reroll(lowest);
      }),
    },
  ],
  // The same, catching the exception of `reroll` and going on.
  [
    'xy',
    {
      takes: 'nothing',
      required: false,
      groups: false,
      average: false,
      apply: counted((dice) => {
        const [lowest] = [...dice.kept].sort((a, b) => a.value - b.value);
        if (!lowest) return;
        try {
          dice.reroll(lowest);
        } catch {
          // The point is to swallow it.
        }
      }),
    },
  ],
  // Scores each die: 5 or more is one point.
  ['points', { takes: 'nothing', required: false, groups: false, average: false, apply: counted((dice) => dice.score((value) => (value >= 5 ? 1 : 0))) }],
  // Reads `min` and `max` of the pieces and discards the ones that are not dice.
  [
    'dieonly',
    {
      takes: 'nothing',
      required: false,
      groups: true,
      average: false,
      apply: counted((dice) => {
        for (const piece of dice.kept) if (piece.min === null || piece.max === null) dice.discard(piece);
      }),
    },
  ],
  // Fails with a text, and throws.
  ['badmod', { takes: 'nothing', required: false, groups: false, average: false, apply: counted((dice) => dice.fail('bad modifier')) }],
  [
    'throwmod',
    {
      takes: 'nothing',
      required: false,
      groups: false,
      average: false,
      apply: counted(() => {
        throw new Error('throwmod');
      }),
    },
  ],
  // Returns a promise, which is refused.
  ['laterm', { takes: 'nothing', required: false, groups: false, average: false, apply: counted(() => Promise.resolve() as unknown as void) }],
];
