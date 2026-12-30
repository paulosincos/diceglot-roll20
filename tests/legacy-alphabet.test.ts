/**
 * The alphabet of the fuzz (`tests/legacy/generate.ts`) has to hold every key of the tables of the
 * code: the modifiers of the Roll20 notation, the functions of the package and the comparisons of
 * the Dice Roller. A phase that adds one adds it to the fuzz too.
 *
 * This file is not frozen: when a phase moves the tables, it changes only the imports here.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { BUILT_IN } from './engine.ts';
import { ROLL20_MODIFIERS } from '../src/modifiers.ts';
import { COMPARATOR_TOKENS, DICEROLLER_MODIFIER_TOKENS, FUNCTION_TOKENS, ROLL20_MODIFIER_TOKENS, TOKENS } from './legacy/generate.ts';

/** The parser of Dice Roller, in the repository of diceglot beside this one. The package on npm has no `src/`. */
const DICE_ROLLER = new URL('../node_modules/diceglot/src/diceroller/parser.ts', import.meta.url);
const needsSource = existsSync(DICE_ROLLER) ? {} : { skip: 'the source of diceglot is not here' };

test('the fuzz has every modifier of the Roll20 notation', () => {
  const missing = ROLL20_MODIFIERS.map(([name]) => name).filter((name) => !TOKENS.roll20.includes(name));
  assert.deepEqual(missing, []);
  assert.deepEqual([...ROLL20_MODIFIER_TOKENS].sort(), ROLL20_MODIFIERS.map(([name]) => name).sort());
});

/** The functions that are newer than the first engine, which the fuzz compares with. `tests/percentile.test.ts` and `tests/hunger.test.ts` have their tests. */
const NEWER = ['bonus', 'penalty', 'hunger'];
const functions = [...BUILT_IN.keys()].filter((name) => !NEWER.includes(name));

test('the fuzz has every function of the package that the first engine had', () => {
  const missing = functions.filter((name) => !TOKENS.roll20.includes(name));
  assert.deepEqual(missing, []);
  assert.deepEqual([...FUNCTION_TOKENS].sort(), functions.sort());
});

test('the fuzz has every comparison of the Dice Roller', needsSource, () => {
  // The parser keeps the ways to write each comparison in a table of its own, so they are read from its text.
  const [, table = ''] = /^const SPELLINGS\b[^{]*\{\n([^}]*)\}/m.exec(readFileSync(DICE_ROLLER, 'utf8')) ?? [];
  const listed = [...table.matchAll(/\[(.*)\]/g)].flatMap(([, ways]) => ways.split(', ').map((way) => way.slice(1, -1)));
  assert.deepEqual(listed.filter((op) => !/^[-<>=!]+$/.test(op)), []);
  assert.ok(listed.length >= 10, `only ${listed.length} comparisons found in the parser`);
  const missing = listed.filter((op) => !TOKENS.diceroller.includes(op));
  assert.deepEqual(missing, []);
  // The spec lists these too (`!=` is read as an explosion with a target, and the fuzz keeps it).
  for (const op of ['>=', '<=', '!=', '=>', '=<', '=!']) assert.ok(COMPARATOR_TOKENS.includes(op), op);
});

test('the fuzz has every modifier of the Dice Roller that its parser reads', needsSource, () => {
  const text = readFileSync(DICE_ROLLER, 'utf8');
  // They are the first words of a table: `['kh', { type: 'keep', ...`.
  const listed = [...text.matchAll(/^\s+\['([a-z]+|!+)', \{/gm)].map((m) => m[1]);
  assert.ok(listed.length >= 12, `only ${listed.length} modifiers found in the parser`);
  assert.deepEqual(listed.filter((name) => !DICEROLLER_MODIFIER_TOKENS.includes(name)), []);
  for (const token of ['!i', 'ri']) assert.ok(DICEROLLER_MODIFIER_TOKENS.includes(token), token);
});
