/** `bonus` and `penalty`, functions of diceglot 2.1.0, in this notation. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { createEngine, random } from 'diceglot';

import { roll20 } from '../src/index.ts';

const engine = createEngine({ notation: roll20 });
const tenths = (...positions: number[]) => random.sequence(positions.map((position) => position / 10 + 0.05));

test('bonus and penalty roll a d100 with more tens', () => {
  const low = engine.roll('bonus(1)+5', { random: tenths(7, 4, 3) });
  assert.deepEqual([low.total, low.breakdown], [48, 'bonus(1)[70d, 40, 3]+5']);
  assert.equal(engine.roll('penalty(1)', { random: tenths(7, 4, 3) }).total, 73);
  assert.equal(engine.roll('repeat(2, bonus(1))', { random: tenths(7, 4, 3, 1, 2, 5) }).totals.join(), '43,15');
});

test('the word with no parentheses is still a name', () => {
  assert.equal(engine.roll('1d20+bonus', { random: random.sequence([0]), resolve: (name) => (name === 'bonus' ? 4 : undefined) }).total, 5);
});
