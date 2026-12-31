/** This notation beside another one. The other is made for these tests, so nothing here depends on a real one. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { DiceError, createEngine, message, roll20 } from './engine.ts';
import type { Notation } from './engine.ts';
import { faces, script } from './helpers.ts';

/** `3w` is three dice of six faces, and there is nothing else. */
const other: Notation = {
  name: 'other',
  read(text, { build }) {
    const [, count] = /^(\d+)w$/.exec(text) ?? [];
    if (count === undefined) throw new DiceError(message('empty'));
    const end = text.length;
    return { tree: build.dice({ count: build.number({ value: Number(count), start: 0, end: end - 1 }), faces: { type: 'range', min: 1, max: 6 }, start: 0, end }) };
  },
  suggestsOthers: true,
  canBeSuggested: true,
};

const engine = createEngine({ notation: [roll20, other] });

const suggested = (formula: string, notation: string): string | null | undefined => {
  const result = engine.tryRoll(formula, { notation });
  return result.ok ? null : result.otherNotation;
};

test('an error suggests the other notation when it reads the formula, and the other one suggests this', () => {
  assert.equal(suggested('3w', 'roll20'), 'other');
  assert.equal(suggested('3w+', 'roll20'), undefined);
  for (const formula of ['{1d6, 1d8}kh1', 'repeat(2, 1d6)', '[[2d6]]', '1d6+[[Table]]']) assert.equal(suggested(formula, 'other'), 'roll20', formula);
  assert.equal(suggested('2+', 'other'), undefined);
});

test('a saved formula of another notation is a value here, and one of this notation is a value there', () => {
  const resolve = (name: string) => (name === 'pool' ? { formula: '2w', notation: 'other' } : name === 'best' ? { formula: '{2d6}kh1', notation: 'roll20' } : undefined);
  const out = engine.roll('{pool}kh1 + best', { resolve, random: script(faces(6, 2, 5), faces(6, 4, 1)) });
  assert.deepEqual([out.total, out.breakdown], [9, '{[2d, 5]} + {[4, 1d]}']);
  assert.equal(engine.roll('pool*2', { resolve, random: script(faces(6, 2, 5)) }).total, 14);
});
