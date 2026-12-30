/** `hunger`, a function of diceglot 2.3.0, in this notation. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { createEngine, random } from 'diceglot';

import { roll20 } from '../src/index.ts';

const engine = createEngine({ notation: roll20 });
/** The faces that the d10 show. */
const showing = (...faces: number[]) => random.sequence(faces.map((face) => (face - 0.5) / 10));
const said = (formula: string, ...faces: number[]) => {
  const { total, highlight, notes } = engine.roll(formula, { random: showing(...faces) });
  return [total, highlight, notes.map(({ code }) => code)];
};

test('hunger counts the successes of the two kinds of dice, and says what they did', () => {
  const out = engine.roll('hunger(4d10>=6, 2d10>=6)', { random: showing(10, 7, 3, 2, 10, 4) });
  assert.deepEqual([out.total, out.breakdown], [5, 'hunger([10*, 7*, 3, 2], [10*, 4])']);
  assert.deepEqual(said('hunger(4d10>=6, 2d10>=6)', 10, 7, 3, 2, 10, 4), [5, 'mixed', ['messyCritical']]);
  assert.deepEqual(said('hunger(4d10, 2d10)', 10, 7, 3, 2, 10, 4), [5, 'mixed', ['messyCritical']]);
  assert.deepEqual(said('hunger(2d10, 1d10)+1', 10, 10, 3), [5, 'max', ['criticalSuccess']]);
  assert.deepEqual(said('hunger(2d10>=6, 1d10>=6, 3)', 6, 7, 1), [2, 'min', ['bestialFailure']]);
  assert.deepEqual(said('hunger(2d10>=6, 1d10>=6)', 6, 7, 1), [2, null, []]);
  assert.deepEqual(said('hunger(2d10, 0d10)', 6, 1), [1, null, []]);
});

test('it refuses other dice and the average', () => {
  const code = (formula: string, average = false) => {
    const out = engine.tryRoll(formula, { random: () => 0, average });
    return out.ok ? null : out.error.code;
  };
  assert.equal(code('hunger(2d6, 1d10)'), 'onlyD10');
  assert.equal(code('hunger(2d10, 1d10)', true), 'noAverage');
});

test('the word with no parentheses is still a name', () => {
  assert.equal(engine.roll('1d20+hunger', { random: random.sequence([0]), resolve: (name) => (name === 'hunger' ? 4 : undefined) }).total, 5);
});
