/**
 * The values that `docs/notation.md` gives in its tables and in its text. Each row has the words of the page, so a value that
 * changes there has to change here too.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { random, tryRoll } from './engine.ts';
import type { Outcome } from './engine.ts';

const page = readFileSync(new URL('../docs/notation.md', import.meta.url), 'utf8');

/** Dice of one kind and their faces. `'F'` is a Fate die, and its faces are -1, 0 and 1. */
type Dice = [sides: number | 'F', ...values: number[]][];
const numbers = (dice: Dice): number[] => dice.flatMap(([sides, ...values]) => values.map((value) => (sides === 'F' ? (value + 1.5) / 3 : (value - 0.5) / sides)));

function rolled(formula: string, dice: Dice): Outcome {
  const source = random.sequence(numbers(dice));
  let drawn = 0;
  const got = tryRoll(formula, { random: { next: () => (drawn++, source.next()) } });
  assert.ok(got.ok, `${formula}: ${got.ok ? '' : got.error.text}`);
  assert.equal(drawn, numbers(dice).length, `${formula}: the dice it takes`);
  return got;
}
const total = ({ total: one, totals }: Outcome): unknown => one ?? totals;

const SAYS: [words: string, formula: string, dice: Dice, result: unknown][] = [
  ['The explosion beats the reroll:** in `3d3!r3`, the 3 explodes and is not rerolled', '3d3!r3', [[3, 3, 1, 2, 2]], 8],
  ['`4d6d1kh3` and `4d6kh3d1` are the same: two dice are left', '4d6d1kh3', [[6, 1, 6, 4, 5]], 11],
  ['`4d6d1kh3` and `4d6kh3d1` are the same: two dice are left', '4d6kh3d1', [[6, 1, 6, 4, 5]], 11],
  ['in `1d4!!r1`, a 4 and then a 1 starts again from zero', '1d4!!r1', [[4, 4, 1, 3]], 3],
  ['`1d6r1!p` with a 1 and then a 4 is 3', '1d6r1!p', [[6, 1, 4]], 3],
  ['In `5d6mt3>4`, it counts a value that appears 3 times and is 4 or more', '5d6mt3>4', [[6, 4, 4, 4, 1, 2]], 1],
  ['`4dFmt` with -1, -1, +1 and +1 gives 1', '4dFmt', [['F', -1, -1, 1, 1]], 1],
  ['`4dFmt2<0` counts the -1', '4dFmt2<0', [['F', -1, -1, 1, 1]], 1],
  ['`4dFr1` rerolls the **-1**', '1dFr1', [['F', -1, 1]], 1],
  ['`4dFr3` rerolls the +1', '1dFr3', [['F', 1, 0]], 0],
  ['`4dF>0` counts the 0 and the +1', '4dF>0', [['F', -1, 0, 1, 1]], 3],
  ['`kh0` drops all, and `d0` drops none', '2d6kh0', [[6, 3, 4]], 0],
  ['`kh0` drops all, and `d0` drops none', '2d6d0', [[6, 3, 4]], 7],
  ['**`>` and `<` are inclusive**', '3d6>4', [[6, 3, 4, 5]], 2],
  ['`5d6!3d1` explodes on 3 and drops the lowest', '5d6!3d1', [[6, 3, 5, 6, 2, 4, 1]], 20],
  ['`5d6>1d6` drops 6 dice', '5d6>1d6', [[6, 1, 2, 3, 4, 5]], 0],
  ['`{5}d1` is 5', '{5}d1', [], 5],
  ['`{2d12+4}>15` counts the dice with 11 or more', '{2d12+4}>15', [[12, 11, 10]], 1],
  ['`{10-3d6}>5`, the ones with 5 or less', '{10-3d6}>5', [[6, 5, 6, 1]], 2],
  ['`{floor(3d6/2)}>2`', '{floor(3d6/2)}>2', [[6, 3, 4, 6]], 2],
  ['`{3d6+1}k2>4` counts only among the two kept ones', '{3d6+1}k2>4', [[6, 1, 3, 5]], 2],
  ['is redone when keeping (`{3d6>3}kh1`)', '{3d6>3}kh1', [[6, 2, 4, 6]], 1],
  ['(`{3d6>3}>1` counts the dice with 1 or more)', '{3d6>3}>1', [[6, 2, 4, 6]], 3],
  ['| `{{1d6+1d8}}kh1` | 3 and 5 | 8:', '{{1d6+1d8}}kh1', [[6, 3], [8, 5]], 8],
  ['| `{{2d6}k1+2d4}kh2` | 2, 5 and 3, 1 | 8:', '{{2d6}k1+2d4}kh2', [[6, 2, 5], [4, 3, 1]], 8],
  ['| `{{2d6}k1+2d4}d1` | 2, 3 and 4, 4 | 8:', '{{2d6}k1+2d4}d1', [[6, 2, 3], [4, 4, 4]], 8],
  ['| `{{1d6,1d6}+3}d1` | 3, 6 | 3:', '{{1d6,1d6}+3}d1', [[6, 3, 6]], 3],
  ['wild(3d4!, 1d6!)          →  3, 2, 5', 'wild(3d4!, 1d6!)', [[4, 3, 2, 1], [6, 5]], [3, 2, 5]],
  ['wild(3d4!, 1d6!)+2        →  5, 4, 7', 'wild(3d4!, 1d6!)+2', [[4, 3, 2, 1], [6, 5]], [5, 4, 7]],
  ['{wild(3d4!, 1d6!)+2}kh1   →  7', '{wild(3d4!, 1d6!)+2}kh1', [[4, 3, 2, 1], [6, 5]], 7],
  ['{wild(3d4!, 1d6!)+2}>4    →  3', '{wild(3d4!, 1d6!)+2}>4', [[4, 3, 2, 1], [6, 5]], 3],
  ['In `repeat(3, 1d6)+1d4`, the same `1d4` is added to the three', 'repeat(3, 1d6)+1d4', [[6, 1, 2, 3], [4, 4]], [5, 6, 7]],
  ['`repeat(2, each(2d6))` gives four results', 'repeat(2, each(2d6))', [[6, 1, 2, 3, 4]], [1, 2, 3, 4]],
  ['| `[[3d6]]` | 3, 4, 5 | 12,', '[[3d6]]', [[6, 3, 4, 5]], 12],
  ['| `[[5+3]]` | | 8,', '[[5+3]]', [], 8],
  ['| `[[2d6]]+3` | 3, 4 | 10,', '[[2d6]]+3', [[6, 3, 4]], 10],
  ['| `[[1d4]]d8` | 3 on the 1d4, then three d8 |', '[[1d4]]d8', [[4, 3], [8, 1, 2, 3]], 6],
  ['| `[[5]]d6` | 1, 2, 3, 4, 5 | 15:', '[[5]]d6', [[6, 1, 2, 3, 4, 5]], 15],
  ['| `1d[[2d4]]` | 2 and 3 on the d4s | a die of 5 faces', '1d[[2d4]]', [[4, 2, 3], [5, 4]], 4],
  ['| `4d8>[[2+3]]` | 2, 4, 5, 8 | 2:', '4d8>[[2+3]]', [[8, 2, 4, 5, 8]], 2],
  ['| `[[ 4d8>[[2+3]] ]]` | 2, 4, 5, 8 | 2,', '[[ 4d8>[[2+3]] ]]', [[8, 2, 4, 5, 8]], 2],
  ['| `{[[1d8]], 6}kh1` | 3 | 6:', '{[[1d8]], 6}kh1', [[8, 3]], 6],
  ['`round(2.5)` is 3 and `round(-2.5)` is -2', 'round(2.5)', [], 3],
  ['`round(2.5)` is 3 and `round(-2.5)` is -2', 'round(-2.5)', [], -2],
  ['each **kept** element: `each({1d20, 1d12, 1d8}kh2)`', 'each({1d20, 1d12, 1d8}kh2)', [[20, 9], [12, 3], [8, 5]], [9, 5]],
  ['`hunger(5d10, 0d10)`', 'hunger(5d10, 0d10)', [[10, 6, 7, 1, 2, 3]], 2],
  ['each pair of 10, of any of the dice, is worth 4 successes and not 2', 'hunger(4d10, 2d10)', [[10, 10, 10, 1, 1], [10, 5, 5]], 4],
  ['`1d20 dex` is worth `1d20`', '1d20 dex', [[20, 10]], 10],
];

test('each value that the page says is the one of the notation', () => {
  for (const [words, formula, dice, result] of SAYS) {
    assert.ok(page.includes(words), `the page does not say: ${words}`);
    assert.deepEqual(total(rolled(formula, dice)), result, `${formula}: ${words}`);
  }
});

test('the breakdowns, the highlights and the notes are the ones of the page', () => {
  const says = (words: string, got: unknown, expected: unknown): void => {
    assert.ok(page.includes(words), `the page does not say: ${words}`);
    assert.deepEqual(got, expected, words);
  };
  says('breakdown `([3, 4, 5])`', rolled('[[3d6]]', [[6, 3, 4, 5]]).breakdown, '([3, 4, 5])');
  says('breakdown `(5+3)`', rolled('[[5+3]]', []).breakdown, '(5+3)');
  says('breakdown `([3, 4])+3`', rolled('[[2d6]]+3', [[6, 3, 4]]).breakdown, '([3, 4])+3');
  says('`bonus(1)[70d, 40, 3]` is 43', [rolled('bonus(1)', [[10, 8, 5, 4]]).breakdown, rolled('bonus(1)', [[10, 8, 5, 4]]).total], ['bonus(1)[70d, 40, 3]', 43]);
  says('`[[1d20]]+1` with a 20 on the d20 is colored', rolled('[[1d20]]+1', [[20, 20]]).highlight, 'max');
  says('`{[[1d20]], 5}kh1` with a 1 on the d20 has no highlight', rolled('{[[1d20]], 5}kh1', [[20, 1]]).highlight, null);
  const notes = (formula: string, dice: Dice): string[] => rolled(formula, dice).notes.map((note) => note.code);
  says('In `wild(2d8!, 1d6!)`, a 1 on the wild die and on one of the d8 is enough', notes('wild(2d8!, 1d6!)', [[8, 1, 5], [6, 1]]), ['criticalFailure']);
  says('Exactly half is not', notes('wild(3d8!, 1d6!)', [[8, 1, 5, 6], [6, 1]]), []);
  says('`messyCritical`) when one of the 10 is on a Hunger die', notes('hunger(4d10, 2d10)', [[10, 10, 3, 1, 1], [10, 10, 5]]), ['messyCritical']);
});

test('what the page says that is an error is that error', () => {
  const code = (formula: string): string | null => {
    const got = tryRoll(formula, { random: () => 0, table: () => undefined });
    return got.ok ? null : got.error.code;
  };
  const ERRORS: [words: string, formula: string, code: string | null][] = [
    ['`1.5d6` is an error', '1.5d6', 'wholeDice'],
    ['`(1-1)d0` is an error', '(1-1)d0', 'noFaces'],
    ['A negative target (`4dF>-1`) is an error', '4dF>-1', 'conditionNumber'],
    ['`{3d6+2d4}>4` gives `groupShape`', '{3d6+2d4}>4', 'groupShape'],
    ['must be a single die (`oneWildDie`)', 'wild(1d8!, 2d6!)', 'oneWildDie'],
    ['It takes only d10 (`onlyD10`)', 'hunger(5d6, 1d10)', 'onlyD10'],
    ['`each(3d6+2)` | error `notParts`', 'each(3d6+2)', 'notParts'],
    ['of different sizes, `listSizes`', 'repeat(2, 1d6)+repeat(3, 1d6)', 'listSizes'],
    ['a list gives `listHere`', '(repeat(2, 1d6))d6', 'listHere'],
    ['(`1d6 [[Weapons]]`, `1d6[[Weapons]]`, `1d6 [[2d6]]`), it is `unexpected`', '1d6 [[Weapons]]', 'unexpected'],
    ['(`1d6 [[Weapons]]`, `1d6[[Weapons]]`, `1d6 [[2d6]]`), it is `unexpected`', '1d6[[Weapons]]', 'unexpected'],
    ['gives `tableShape`', '[[Weapons|0]]', 'tableShape'],
    ['**Text that looks like notation is an error** (`textLooksLikeDice`)', '4d6 kh3', 'textLooksLikeDice'],
    ['`10` is refused, and `2nd` is not', '1d20 10', 'textLooksLikeDice'],
    ['`10` is refused, and `2nd` is not', '1d20 2nd', null],
    ['(`2d6kh[[1d2]]`)', '2d6kh[[1d2]]', 'unexpected'],
    ['can only appear once per die (`repeatedModifier`)', '6d4!!3!', 'repeatedModifier'],
  ];
  for (const [words, formula, expected] of ERRORS) {
    assert.ok(page.includes(words), `the page does not say: ${words}`);
    assert.equal(code(formula), expected, `${formula}: ${words}`);
  }
});
