/** The narrative dice beside this notation: as saved formulas, and in `'auto'`. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { isNarrative, readContext, roll20, tryRoll } from './engine.ts';
import type { Resolved } from './engine.ts';
import { faces, rollFormula, script } from './helpers.ts';

const saved = (formula: string) => (name: string): Resolved | undefined => (name === 'skill' ? { formula, notation: 'narrative' } : undefined);

test('a narrative saved formula gives a list in repeat, and is an error where a number is needed', () => {
  const resolve = saved('2g1y');
  // Three rolls of three dice: a triumph, only blank faces, and two successes with advantages.
  const three = script(faces(8, 4), faces(8, 4), faces(12, 12), faces(8, 1), faces(8, 1), faces(12, 1), faces(8, 7), faces(8, 7), faces(12, 5));
  const list = rollFormula('repeat(3, skill)', { resolve, random: three });
  assert.ok(list.value.kind === 'list');
  assert.deepEqual(list.value.items.map((item) => item.value.kind), ['tally', 'tally', 'tally']);
  assert.deepEqual(list.value.items.map((item) => item.highlight), ['max', null, null]);
  assert.equal(list.highlight, null);
  assert.equal(rollFormula('skill', { resolve, random: script(faces(8, 4), faces(8, 4), faces(12, 12)) }).highlight, 'max');
  for (const formula of ['skill+1', '2*skill', '{skill, 1d6}kh1', 'max(skill, 1)']) {
    assert.throws(() => rollFormula(formula, { resolve, random: () => 0 }), { message: 'This result is not a number and cannot be used here.' }, formula);
  }
});

test('its dice count toward the limit of the formula that uses them, and an error says which saved formula it is', () => {
  assert.throws(() => rollFormula('repeat(2, skill)', { resolve: saved('9000g'), random: () => 0 }), { message: 'A roll has at most 10000 dice.' });
  assert.throws(() => rollFormula('repeat(2, skill)', { resolve: saved('2g1y+1') }), { message: 'In the saved formula "skill": "+" does not fit at position 5.' });
});

test('narrative dice are not a formula here, and nothing is suggested', () => {
  for (const formula of ['2g1y', '2g', '1w', '3pro boo', '2g1y1p']) {
    const result = tryRoll(formula, { notation: 'roll20' });
    assert.ok(!result.ok && !('otherNotation' in result), formula);
  }
});

test('no text of up to 3 characters is both narrative dice and a formula of this notation', () => {
  const alphabet = [...'GgAaYyPpRrCcBbSsKkWwFfoOiIlLdD0123456789 '];
  const context = readContext();
  const both: string[] = [];
  let narrative = 0;
  const walk = (text: string): void => {
    if (isNarrative(text)) {
      narrative++;
      try {
        if (roll20.read(text, context).tree.type !== 'name') both.push(text);
      } catch {
        /* not a formula of this notation */
      }
    }
    if (text.length < 3) for (const c of alphabet) walk(text + c);
  };
  walk('');
  assert.ok(narrative > 10_000);
  assert.deepEqual(both, []);
});
