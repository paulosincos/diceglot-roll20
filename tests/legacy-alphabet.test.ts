/**
 * The alphabet of the fuzz (`tests/legacy/generate.ts`) has to hold every modifier of the notation. A change
 * that adds one adds it to the fuzz too.
 *
 * This file is not frozen: when a phase moves the tables, it changes only the imports here.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { ROLL20_MODIFIERS } from '../src/modifiers.ts';
import { ROLL20_MODIFIER_TOKENS, TOKENS } from './legacy/generate.ts';

test('the fuzz has every modifier of the Roll20 notation', () => {
  const missing = ROLL20_MODIFIERS.map(([name]) => name).filter((name) => !TOKENS.roll20.includes(name));
  assert.deepEqual(missing, []);
  assert.deepEqual([...ROLL20_MODIFIER_TOKENS].sort(), ROLL20_MODIFIERS.map(([name]) => name).sort());
});
