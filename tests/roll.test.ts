/**
 * Whole rolls of the Roll20 notation, from the text to the total: one group for each rule of docs/notation.md.
 * The dice are chosen, and every total was worked out by hand from the page.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { tryRoll } from './engine.ts';
import type { Highlight, Outcome, RollOptions } from './engine.ts';
import { faces, ranged, resolver, script } from './helpers.ts';
import { parse } from './read.ts';

/** The dice of a roll, in the order they are thrown: how many faces, and what each one shows. `F` is a Fate die. */
type Thrown = [number | 'F', ...number[]];

/** What a roll has to give. What is left out is not looked at. */
interface Expected {
  total?: number;
  totals?: number[];
  breakdown?: string;
  highlight?: Highlight;
}

function rolled(formula: string, thrown: Thrown[] = [], options: RollOptions = {}): Outcome {
  const numbers = thrown.map(([sides, ...shown]) => (sides === 'F' ? ranged(-1, 1, ...shown) : faces(sides, ...shown)));
  const result = tryRoll(formula, { notation: 'roll20', random: script(...numbers), ...options });
  assert.ok(result.ok, result.ok ? '' : `${formula}: ${result.error.text}`);
  if (!options.average) assert.equal(result.draws.length, numbers.flat().length, `${formula}: dice were left over`);
  return result;
}

function gives(formula: string, thrown: Thrown[], expected: Expected, options: RollOptions = {}): void {
  const { value, breakdown, highlight } = rolled(formula, thrown, options);
  const all = value.kind === 'list' ? value.items.map((item) => item.value) : [value];
  const numbers = all.map((one) => (one.kind === 'number' ? one.value : NaN));
  if (expected.total !== undefined) assert.deepEqual([value.kind, ...numbers], ['number', expected.total], formula);
  if (expected.totals !== undefined) assert.deepEqual([value.kind, ...numbers], ['list', ...expected.totals], formula);
  if (expected.breakdown !== undefined) assert.equal(breakdown, expected.breakdown, formula);
  if (expected.highlight !== undefined) assert.equal(highlight, expected.highlight, formula);
}

/** The code of the error and its values. The dice always show their lowest face. */
function fails(formula: string, code: string, vars: Record<string, unknown> = {}, options: RollOptions = {}): void {
  const result = tryRoll(formula, { notation: 'roll20', random: () => 0, ...options });
  assert.ok(!result.ok, `${formula} should fail`);
  assert.deepEqual([result.error.code, result.error.vars ?? {}], [code, vars], formula);
}

/** The average of a formula. */
const averages = (formula: string, total: number, breakdown?: string): void => gives(formula, [], { total, breakdown }, { average: true });

/** The tree in short, with parentheses around each operation: `(1+(2*3))`. */
function shape(formula: string): string {
  const text = (node: ReturnType<typeof parse>['node']): string => {
    switch (node.type) {
      case 'binary':
        return `(${text(node.left)}${node.op}${text(node.right)})`;
      case 'sign':
        return `(${node.sign}${text(node.expr)})`;
      case 'paren':
        return `[${text(node.expr)}]`;
      default:
        return formula.slice(node.start, node.end);
    }
  };
  return text(parse(formula).node);
}

// Dice

test('dice: they are added, and the breakdown shows each one', () => {
  gives('3d8', [[8, 2, 7, 4]], { total: 13, breakdown: '[2, 7, 4]' });
});

test('dice: with no count there is one', () => {
  gives('d12', [[12, 9]], { total: 9, breakdown: '[9]' });
});

test('dice: the d and the F in capitals are the same', () => {
  gives('2D10', [[10, 3, 6]], { total: 9 });
  gives('2Df', [['F', 1, 0]], { total: 1 });
});

test('dice: a percent sign is one hundred faces', () => {
  gives('2d%', [[100, 41, 87]], { total: 128, breakdown: '[41, 87]' });
  gives('d%', [[100, 64]], { total: 64 });
});

test('dice: d44 has 44 faces, and is not two dice', () => {
  gives('d44', [[44, 31]], { total: 31 });
  fails('d44%', 'endsEarly');
});

test('dice: Fate dice are -1, 0 or 1', () => {
  gives('5dF', [['F', 1, -1, 0, 1, 1]], { total: 2, breakdown: '[1, -1, 0, 1, 1]' });
  gives('dF+3', [['F', -1]], { total: 2 });
});

test('dice: the count is calculated in parentheses', () => {
  gives('(1+2)d4', [[4, 4, 2, 3]], { total: 9, breakdown: '[4, 2, 3]' });
});

test('dice: the count can come from other dice', () => {
  gives('(1d3)d10', [[3, 2], [10, 5, 8]], { total: 13, breakdown: '[5, 8]' });
});

test('dice: a calculated count is rounded, with the half going up', () => {
  gives('(5/2)d6', [[6, 1, 2, 4]], { total: 7 });
  gives('(7/3)d6', [[6, 5, 2]], { total: 7 });
});

test('dice: the faces are calculated in parentheses', () => {
  gives('2d(3*4)', [[12, 11, 2]], { total: 13 });
  gives('1d(1d4+5)', [[4, 3], [8, 7]], { total: 7 });
});

test('dice: an inline roll is the count or the faces', () => {
  gives('[[1d3]]d6', [[3, 2], [6, 6, 1]], { total: 7 });
  gives('2d[[1d6+4]]', [[6, 4], [8, 3, 5]], { total: 8 });
});

test('dice: with a count of zero or less, nothing is rolled', () => {
  gives('0d8+4', [], { total: 4, breakdown: '[]+4' });
  gives('(2-6)d8', [], { total: 0 });
});

test('dice: with a count of zero, there may be no faces', () => {
  gives('7+0d0', [], { total: 7 });
  gives('(2-2)d(0)', [], { total: 0 });
});

test('dice: any other die needs a face', () => {
  for (const formula of ['3d0', 'd0', '(2)d0', '(1+1)d0', '2d(3-3)']) fails(formula, 'noFaces');
});

test('dice: a written count is a whole number', () => {
  for (const formula of ['2.5d6', '.5d6', '2.0d6']) fails(formula, 'wholeDice');
});

test('dice: a d with nothing after it says where the die starts', () => {
  fails('d', 'missingFaces', { pos: 1 });
  fails('4+12d', 'missingFaces', { pos: 3 });
  fails('4+(1+1)d', 'missingFaces', { pos: 3 });
  fails('2d[4,8]', 'missingFaces', { pos: 1 });
  fails('2d[[Loot]]', 'missingFaces', { pos: 1 });
});

test('dice: a d that starts a word is a name, unless a count comes before it', () => {
  const resolve = resolver({ dodge: 6, dF1: 8, d_1: 9 });
  gives('dodge+dF1+d_1', [], { total: 23 }, { resolve });
  fails('2dodge', 'unexpected', { char: 'd', pos: 2 }, { resolve });
});

// Operators and signs

test('operators: each one', () => {
  gives('9+4', [], { total: 13 });
  gives('9-4', [], { total: 5 });
  gives('9*4', [], { total: 36 });
  gives('9/4', [], { total: 2.25 });
  gives('9%4', [], { total: 1 });
  gives('9**2', [], { total: 81 });
});

test('operators: multiplication, division and remainder come before the sum', () => {
  assert.equal(shape('1+2*3-8/4%3'), '((1+(2*3))-((8/4)%3))');
});

test('operators: with the same strength, from the left', () => {
  gives('20-5-3', [], { total: 12 });
  gives('48/4*2', [], { total: 24 });
  gives('17%10*3', [], { total: 21 });
});

test('operators: a power comes first, and goes from the right', () => {
  assert.equal(shape('5*2**3**1+4'), '((5*(2**(3**1)))+4)');
  gives('2**2**3', [], { total: 256 });
});

test('operators: parentheses change the order, and stay in the breakdown', () => {
  gives('(1d6+2)*3', [[6, 4]], { total: 18, breakdown: '([4]+2)*3' });
  gives('(2**2)**3', [], { total: 64 });
});

test('operators: a sign is weaker than a power and stronger than the rest', () => {
  assert.equal(shape('-3**2*4'), '((-(3**2))*4)');
  gives('-3**2', [], { total: -9 });
  gives('(-3)**2', [], { total: 9 });
});

test('operators: a power can have a sign on its right', () => {
  assert.equal(shape('2**-3**2*5'), '((2**(-(3**2)))*5)');
  gives('4**-1', [], { total: 0.25 });
});

test('operators: signs in a row', () => {
  assert.equal(shape('8--+-3'), '(8-(-(+(-3))))');
  gives('8--3', [], { total: 11 });
  gives('- - 6', [], { total: 6 });
});

test('operators: a sign before dice and before parentheses', () => {
  gives('-2d6', [[6, 3, 5]], { total: -8, breakdown: '-[3, 5]' });
  gives('+1d8-(1d4)', [[8, 6], [4, 1]], { total: 5 });
});

test('operators: % after a value is the remainder, and after a d it is a die', () => {
  gives('2d10%7', [[10, 8, 9]], { total: 3 });
  gives('d%%30', [[100, 95]], { total: 5 });
});

test('operators: the spaces around them are free', () => {
  gives('  2d6  *  2 -1  ', [[6, 2, 3]], { total: 9 });
});

test('operators: a sign goes from its place to the end of its value', () => {
  const { node } = parse(' 7 - - (2) ');
  assert.ok(node.type === 'binary' && node.right.type === 'sign' && node.right.expr.type === 'paren');
  assert.deepEqual([node.start, node.end], [1, 10]);
  assert.deepEqual([node.right.start, node.right.end], [5, 10]);
  assert.deepEqual([node.right.expr.start, node.right.expr.end], [7, 10]);
});

test('operators: the die of a count in parentheses starts at the parenthesis', () => {
  const { node } = parse('3*(1+1)d8kh1');
  assert.ok(node.type === 'binary' && node.right.type === 'dice');
  assert.deepEqual([node.right.start, node.right.end], [2, 12]);
  assert.deepEqual([node.right.count?.type, node.right.count?.start, node.right.count?.end], ['binary', 3, 6]);
});

test('operators: long chains of each one are read (Safeguard S22)', () => {
  const limits = { length: 10_000 };
  for (const op of ['+', '-', '*', '/', '%', '**']) assert.ok(tryRoll(Array(200).fill('1').join(op), { notation: 'roll20', limits }).ok, op);
  gives(Array(4500).fill('1').join('+'), [], { total: 4500 }, { limits });
});

// Numbers

test('numbers: with decimals, with or without the zero before the point', () => {
  gives('.25+1.5', [], { total: 1.75 });
});

test('numbers: the largest one is 1 000 000 000 (Safeguard S7)', () => {
  gives('1000000000-1', [], { total: 999_999_999 });
  for (const formula of ['2000000000', '2000000000d6', 'd2000000000']) fails(formula, 'tooLarge', { number: '2000000000' });
});

// Modifiers

test('modifiers: keep the highest or the lowest, one when there is no number', () => {
  gives('4d10kh2', [[10, 3, 9, 1, 7]], { total: 16, breakdown: '[3d, 9, 1d, 7]' });
  gives('3d10kl', [[10, 6, 2, 8]], { total: 2, breakdown: '[6d, 2, 8d]' });
});

test('modifiers: drop the lowest or the highest', () => {
  gives('4d8d1', [[8, 5, 2, 6, 7]], { total: 18, breakdown: '[5, 2d, 6, 7]' });
  gives('3d8dh2', [[8, 5, 2, 6]], { total: 2 });
});

test('modifiers: of equal dice, the first one from the left stays, or leaves', () => {
  gives('2d8kh1', [[8, 6, 6]], { total: 6, breakdown: '[6, 6d]' });
  gives('2d8dl1', [[8, 6, 6]], { total: 6, breakdown: '[6d, 6]' });
});

test('modifiers: keep comes before drop, whatever was written first', () => {
  for (const formula of ['5d6kh4d1', '5d6d1kh4']) gives(formula, [[6, 1, 2, 4, 5, 3]], { total: 12 });
});

test('modifiers: an explosion adds a die for each highest face', () => {
  gives('2d4!', [[4, 4, 4, 1, 3]], { total: 12 });
});

test('modifiers: an explosion can have a target', () => {
  gives('1d10!>8', [[10, 8, 9, 2]], { total: 19 });
  gives('1d10!3', [[10, 3, 10]], { total: 13 });
});

test('modifiers: !! adds it all to the same die, and !p takes 1 from each new one', () => {
  gives('1d8!!', [[8, 8, 8, 2]], { total: 18, breakdown: '[18!]' });
  gives('1d8!p', [[8, 8, 8, 2]], { total: 16 });
});

test('modifiers: r throws again until it leaves the target, and ro only once', () => {
  gives('1d6r<2', [[6, 2, 1, 5]], { total: 5 });
  gives('1d6ro<2', [[6, 2, 1]], { total: 1 });
});

test('modifiers: a success is counted, and > includes the target', () => {
  gives('5d10>6', [[10, 6, 5, 9, 1, 10]], { total: 3 });
  gives('4d6<2', [[6, 1, 2, 3, 6]], { total: 2 });
  gives('4d6=3', [[6, 3, 3, 1, 6]], { total: 2 });
});

test('modifiers: a failure takes a success away', () => {
  gives('5d10>7f<2', [[10, 8, 1, 2, 10, 7]], { total: 1 });
  fails('5d10f1', 'failureAlone', { pos: 5 });
});

test('modifiers: a rolled target in parentheses is thrown once, after the dice', () => {
  gives('3d6>(1d4)', [[6, 2, 3, 5], [4, 3]], { total: 2 });
});

test('modifiers: after a target, d is a drop', () => {
  gives('4d6!6d1', [[6, 2, 5, 4, 3]], { total: 12 });
});

test('modifiers: mt counts the values that repeat, and m only marks them', () => {
  gives('6d6mt', [[6, 2, 2, 5, 5, 5, 1]], { total: 2 });
  gives('6d6mt3', [[6, 2, 2, 5, 5, 5, 1]], { total: 1 });
  gives('4d6m', [[6, 2, 2, 5, 1]], { total: 10 });
});

test('modifiers: sorting changes only the breakdown', () => {
  gives('4d8s', [[8, 7, 2, 5, 3]], { total: 17, breakdown: '[2, 3, 5, 7]' });
  gives('4d8sd', [[8, 7, 2, 5, 3]], { total: 17, breakdown: '[7, 5, 3, 2]' });
});

test('modifiers: on a Fate die, r and ! look at the number of the face, and > at the value', () => {
  gives('2dFr1', [['F', -1, 1, 0]], { total: 1 });
  gives('1dF!2', [['F', 0, 1]], { total: 1 });
  gives('3dF>0', [['F', -1, 0, 1]], { total: 2 });
});

test('modifiers: they are stuck to the die, and what the notation does not have is an error', () => {
  fails('3d6kh2z', 'unknownModifier', { name: 'z', pos: 7 });
  fails('2+3dFx1', 'unknownModifier', { name: 'x1', pos: 6 });
  fails('3d6 kl1', 'textLooksLikeDice', { text: 'kl1', pos: 5 });
  fails('3d6ss', 'repeatedModifier', { name: 's', pos: 5 });
});

// Highlight

test('highlight: the largest face is a success and the smallest a failure', () => {
  gives('1d12+1', [[12, 12]], { highlight: 'max' });
  gives('1d12+1', [[12, 1]], { highlight: 'min' });
  gives('1d12+1', [[12, 6]], { highlight: null });
});

test('highlight: both at once are mixed', () => {
  gives('2d12', [[12, 12, 1]], { highlight: 'mixed' });
});

test('highlight: a Fate die has none by its faces', () => {
  gives('3dF', [['F', 1, 1, 1]], { total: 3, highlight: null });
  gives('3dF', [['F', -1, -1, -1]], { total: -3, highlight: null });
});

test('highlight: cs and cf choose other faces, on a Fate die too', () => {
  gives('1d20cs>18', [[20, 18]], { total: 18, highlight: 'max' });
  gives('1d20cf<3', [[20, 3]], { total: 3, highlight: 'min' });
  gives('2dFcs1', [['F', 1, 0]], { highlight: 'max' });
});

test('highlight: a die that was dropped does not count', () => {
  gives('2d12kh1', [[12, 1, 7]], { total: 7, highlight: null });
});

test('highlight: the dice that are a count or faces do not color the result', () => {
  gives('(1d2)d6', [[2, 2], [6, 3, 4]], { total: 7, highlight: null });
  gives('1d(1d4)', [[4, 4], [4, 2]], { total: 2, highlight: null });
});

// Groups, functions and names

test('groups: the total of each expression is what is kept', () => {
  gives('{2d6+1, 1d12}kh1', [[6, 2, 3], [12, 9]], { total: 9 });
  gives('{2d6+1, 1d12}', [[6, 2, 3], [12, 9]], { total: 15 });
});

test('groups: a fixed number becomes a roll with 0d0', () => {
  gives('{1d6, 3+0d0}kh1', [[6, 2]], { total: 3 });
});

test('groups: with a single expression, each die counts by itself', () => {
  gives('{3d6+2}>6', [[6, 3, 4, 6]], { total: 2 });
  gives('{2d6+1d8}kh1', [[6, 2, 5], [8, 7]], { total: 7 });
});

test('functions: they take whole expressions', () => {
  gives('floor(1d8/2)+1', [[8, 7]], { total: 4 });
  gives('max(1d6, 2d4-1)', [[6, 3], [4, 4, 2]], { total: 5 });
  gives('abs(-3)**2', [], { total: 9 });
});

test('functions: repeat gives a list, and a calculation goes to each result', () => {
  gives('repeat(3, 1d6)*2', [[6, 1, 4, 6]], { totals: [2, 8, 12] });
});

test('names: a saved formula and a number take part in the calculation', () => {
  const resolve = resolver({ sneak: '2d6', level: 4 });
  gives('sneak+level*2', [[6, 5, 1]], { total: 14 }, { resolve });
  fails('sneak+luck', 'unknownName', { name: 'luck' }, { resolve });
});

test('labels: they can be before and after a value, and stay in the breakdown', () => {
  gives('[cold] 2d4 [ice]+1[sword]', [[4, 1, 3]], { total: 5, breakdown: '[cold] [1, 3] [ice]+1[sword]' });
});

test('text: what comes after the formula does not change it', () => {
  gives('2d6+1 with the axe', [[6, 4, 4]], { total: 9 });
  assert.equal(rolled('1d6 -1 for luck', [[6, 4]]).comment, 'for luck');
});

test('text: it is the comment of the result, without the marks that start it', () => {
  const comment = (formula: string) => rolled(formula, [[20, 12]]).comment;
  for (const formula of ['1d20+5 Attack', '1d20+5: Attack', '1d20+5, Attack', '1d20+5 \\ Attack', '1d20+5 ;. Attack  ']) assert.equal(comment(formula), 'Attack', formula);
  for (const formula of ['1d20+5', '1d20+5 : ']) assert.equal(comment(formula), null, formula);
});

// Averages

test('average: each die is worth the middle of its faces', () => {
  averages('3d8+1', 14.5, '[4.5, 4.5, 4.5]+1');
  averages('2d%', 101);
  averages('6dF', 0);
});

test('average: the count and the faces are calculated too', () => {
  averages('(1+3)d6', 14);
  averages('1d(4*5)', 10.5);
});

test('average: keep and drop take dice away', () => {
  averages('4d6kh3', 10.5);
  averages('3d10d1', 11);
});

test('average: a count of successes has none', () => {
  fails('4d6>5', 'noAverage', {}, { average: true });
});

// Errors and their positions

test('errors: nothing to roll', () => {
  fails('', 'empty');
  fails('   ', 'empty');
});

test('errors: a formula that ends where a value should be', () => {
  for (const formula of ['1d8+', '4*', '2**', '-', '(', '3d6%']) fails(formula, 'endsEarly');
});

test('errors: an operator with no value on its left or its right', () => {
  fails('*3', 'unexpected', { char: '*', pos: 1 });
  fails('5+/2', 'unexpected', { char: '/', pos: 3 });
  fails('2***3', 'unexpected', { char: '*', pos: 4 });
  fails('4 * ) ', 'unexpected', { char: ')', pos: 5 });
});

test('errors: parentheses with nothing inside, or that do not match', () => {
  fails('()', 'unexpected', { char: ')', pos: 2 });
  fails('(1d6+2', 'missing', { close: ')' });
  fails('2d(3+3', 'missing', { close: ')' });
  fails('1d6+2)', 'unmatchedClose');
  fails('(1d6 kh1)', 'unexpected', { char: 'k', pos: 6 });
});

test('errors: two values with nothing between them', () => {
  fails('3(4)', 'unexpected', { char: '(', pos: 2 });
  fails('(3)4', 'unexpected', { char: '4', pos: 4 });
  fails('1.2.3', 'unexpected', { char: '.', pos: 4 });
});

test('errors: ^ says to write **', () => {
  fails('3^2', 'usePower', { pos: 2 });
  fails('1+(3^2)', 'usePower', { pos: 5 });
});

test('errors: a label comes after the sign, not before', () => {
  gives('-[cold]1d4', [[4, 3]], { total: -3 });
  fails('[cold]-1d4', 'unexpected', { char: '-', pos: 7 });
});

test('errors: a division by zero, and a result that is not a number', () => {
  fails('4/(2-2)', 'divZero');
  fails('4%0', 'divZero');
  fails('(0-4)**.5', 'notFinite');
});

test('errors: parentheses, signs and inline rolls share the levels (Safeguard S6)', () => {
  const inside = (open: string, close: string, times: number): string => `${open.repeat(times)}1${close.repeat(times)}`;
  gives(inside('-(', ')', 49), [], { total: -1 });
  fails(inside('-(', ')', 50), 'tooDeep');
  // A sign that has its value is not a level any more.
  gives(Array(150).fill('-1').join('*'), [], { total: 1 });
});
