/**
 * Tables inside a formula, `1d6+[[Weapons#Damage]]`: how they are read. What a cell is worth, and a table that is not
 * loaded, are for the tests of diceglot.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { BUILT_IN, check, tryRoll } from './engine.ts';
import type { RollOptions } from './engine.ts';
import { faces, rollFormula, script } from './helpers.ts';
import { parse } from './read.ts';

/** Every table gives the text `5`. */
const table: RollOptions['table'] = () => ({ pick: (random) => (random(), { text: '5' }) });

/** The node of a formula that is a table alone. */
function tableNode(formula: string): unknown {
  return parse(formula, BUILT_IN).node;
}

test('a table is read with its name and its column', () => {
  assert.deepEqual(tableNode('[[Armas#Dano]]'), { type: 'table', name: 'Armas#Dano', column: null, start: 0, end: 14 });
  assert.deepEqual(tableNode('[[Armas#Dano|2]]'), { type: 'table', name: 'Armas#Dano', column: 2, start: 0, end: 16 });
  assert.deepEqual(tableNode('[[Armas]]'), { type: 'table', name: 'Armas', column: null, start: 0, end: 9 });
  assert.deepEqual(tableNode('[[#Encontros]]'), { type: 'table', name: '#Encontros', column: null, start: 0, end: 14 });
  assert.deepEqual(tableNode('[[#^bloco]]'), { type: 'table', name: '#^bloco', column: null, start: 0, end: 11 });
  assert.deepEqual(tableNode('[[Armas#^bloco|12]]'), { type: 'table', name: 'Armas#^bloco', column: 12, start: 0, end: 19 });
  // The spaces around the name and the column do not count.
  assert.deepEqual(tableNode('[[ Armas#Dano | 2 ]]'), { type: 'table', name: 'Armas#Dano', column: 2, start: 0, end: 20 });
});

test('a table is a value anywhere a value goes', () => {
  const inside = (formula: string): unknown => parse(formula, BUILT_IN).node;
  assert.deepEqual(inside('1d6+[[A]]'), {
    type: 'binary',
    op: '+',
    left: inside('1d6'),
    right: { type: 'table', name: 'A', column: null, start: 4, end: 9 },
    start: 0,
    end: 9,
  });
  for (const formula of ['2d6*[[A]]', '-[[A]]', '([[A]])', '{[[A]], 1d6}kh1', 'repeat(3, [[A]])', '([[A]])d6', '3d6>([[A]])', 'max([[A|2]], 3)', '[[#B]]+1']) {
    assert.ok('ok' in check(formula, { notation: 'roll20' }), formula);
  }
});

test('a column that is not a whole number from 1, or a target that is empty, is not a table', () => {
  const wrong = ['[[A|0]]', '[[A|x]]', '[[A|]]', '[[A|1.5]]', '[[A|2|3]]', '[[A|-1]]', '[[A|1e3]]', '[[A|99999999999]]', '[[#]]', '[[#^]]', '[[A#]]', '[[A#^]]', '[[ ]]', '[[|2]]', '[[ | 2 ]]'];
  for (const formula of wrong) {
    const result = check(`1+${formula}`, { notation: 'roll20' });
    assert.ok('error' in result, formula);
    assert.equal(result.error.code, 'tableShape', formula);
    assert.equal(result.error.text, `"[[${formula.slice(2, -2)}]]" is not a table: write [[Note#Heading]] or [[Note#Heading|2]], with the number of the column.`, formula);
  }
});

test('a label before or after a table is a label, and so is one that is not closed as a table', () => {
  // Not closed with `]]`: the label is `[fogo`, and the formula is `1d6`.
  for (const formula of ['[[fogo] 1d6', '1d6 [[fogo]', '[[fogo]1d6', '1d6[[fogo]']) {
    const outcome = rollFormula(formula, { random: script(faces(6, 2)), table });
    assert.equal(outcome.total, 2, formula);
  }
  // Labels around a table.
  for (const [formula, breakdown] of [
    ['[[A]][Nome]', '5[Nome]'],
    ['[Nome][[A]]', '[Nome]5'],
    ['[x] [[A]] [y]', '[x] 5 [y]'],
    ['1+[[A]][Nome]', '1+5[Nome]'],
  ]) {
    const outcome = rollFormula(formula, { table });
    assert.equal(outcome.breakdown, breakdown, formula);
  }
  // A label at the end of an argument names its results.
  const named = rollFormula('repeat(2, [[A]][Nome])', { table });
  assert.deepEqual(
    named.value.kind === 'list' ? named.value.items.map((item) => item.label) : [],
    ['Nome', 'Nome'],
  );
});

test('a table after a value, with no operator, is an unexpected character at its first bracket', () => {
  const where: [string, number][] = [
    ['1d6 [[Armas]]', 5],
    ['1d6[[Armas]]', 4],
    ['[[A]] [[B]]', 7],
    ['[[A]][[B]]', 6],
    ['1d6 [x][[A]]', 8],
    ['{1d6 [[A]]}', 6],
  ];
  for (const [formula, pos] of where) {
    const result = check(formula, { notation: 'roll20' });
    assert.ok('error' in result, formula);
    assert.deepEqual(result.error.vars, { char: '[', pos }, formula);
    assert.equal(result.error.code, 'unexpected', formula);
  }
});

test('a text with many brackets is read quickly', () => {
  const texts = [
    '['.repeat(999),
    '[['.repeat(499),
    '[[a'.repeat(333),
    '[[a]'.repeat(249),
    `1d6${' [['.repeat(300)}`,
    `1d6${'[[a'.repeat(300)}`,
    `${'[a]'.repeat(333)}1d6`,
    `1d6${'[a]'.repeat(333)}`,
    `${'[[a]] '.repeat(100)}`,
    `${'[[a]][b]'.repeat(120)}`,
    `${'[[]]'.repeat(240)}`,
    `1d6 ${'[['.repeat(400)}`,
    'a'.repeat(5) + '['.repeat(900) + ']'.repeat(90),
    `[[${' '.repeat(990)}]]`,
    `${'['.repeat(200_000)}`,
    `1${'+[[a]]'.repeat(100_000)}`,
  ];
  for (const formula of texts) {
    const started = performance.now();
    const result = check(formula, { notation: 'roll20' });
    const rolled = tryRoll(formula, { notation: 'roll20', table });
    const spent = performance.now() - started;
    // Far more than it takes, for a busy computer; a search from each `[` would take minutes.
    assert.ok(spent < 10_000, `${formula.slice(0, 20)}... (${formula.length} characters) took ${Math.round(spent)} ms`);
    // Whatever the answer, it is a message and not a crash.
    assert.ok('ok' in result || 'error' in result);
    assert.ok(rolled.ok || 'error' in rolled);
  }
});

test('the column of a table goes up to the largest number of a formula (Safeguard S7)', () => {
  const read = (formula: string) => {
    const result = check(formula, { notation: 'roll20' });
    return result.ok ? 'ok' : result.error.code;
  };
  assert.deepEqual(['[[A|1000000000]]', '[[A|1000000001]]'].map(read), ['ok', 'tableShape']);
});
