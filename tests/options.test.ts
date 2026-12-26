/** The options and the limits of the helpers, and a formula as long as the limits let it be. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { createEngine, findLinks, isInlineRoll, reviewFormula, roll20, tryRoll } from './engine.ts';
import type { RollFunction } from './engine.ts';

const twice: RollFunction = { args: { min: 1, max: 1 }, map: (value) => value * 2 };

test('the helpers take the options they read with, and nothing of an engine', () => {
  assert.throws(() => isInlineRoll('1d6', { limits: { dice: 0 } }), RangeError);
  assert.throws(() => findLinks('[[1d6]]', { functions: { remove: ['nothing'] } }), Error);
  assert.equal(isInlineRoll('1d6'), true);
  assert.equal(isInlineRoll('twice(2)'), false);
  assert.equal(isInlineRoll('twice(2)', { functions: { add: { twice } } }), true);
  assert.equal(findLinks('a [[1d6]] b').length, 1);
  assert.equal(reviewFormula('d6', { defaults: { count: 2 } })?.reason, 'changed');
  assert.throws(() => reviewFormula('d6', { defaults: { count: 0 } }), RangeError);
  // Too long for these limits, so it never worked in the Dice Roller notation.
  assert.equal(reviewFormula('4d6!', { limits: { length: 3 } }), null);
  assert.equal(reviewFormula('4d6!', { limits: { length: 4 } })?.reason, 'changed');
  assert.throws(() => reviewFormula('d6', { limits: { length: 0 } }), RangeError);
});

test('one chain of 4990 terms rolls alone, in a group, in repeat and in a table cell, and the review does not overflow (Safeguard S22)', () => {
  const limits = { length: 10_000 };
  const long = Array.from({ length: 4990 }, () => '1').join('+');
  const table = () => ({ pick: () => ({ text: long }) });
  for (const formula of [long, `{${long}}`, `repeat(2, ${long})`]) assert.ok(tryRoll(formula, { notation: roll20, limits }).ok);
  assert.ok(tryRoll('[[T]]', { notation: roll20, limits, table }).ok);
  assert.equal(reviewFormula(long, { limits }), null);
});

test('a formula of 1 000 000 characters is refused at once, before it is read (Safeguards S5, S21)', () => {
  const engine = createEngine({ notation: 'auto' });
  const started = performance.now();
  for (const text of ['g'.repeat(1_000_000), '1+'.repeat(500_000), ' '.repeat(1_000_000)]) {
    const result = engine.tryRoll(text);
    assert.ok(!result.ok && result.error.code === 'tooLong' && !('otherNotation' in result));
  }
  assert.ok(performance.now() - started < 500);
});
