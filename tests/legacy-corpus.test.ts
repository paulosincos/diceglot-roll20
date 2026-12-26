/**
 * The corpus of formulas: every formula of every fixture, in each of the three
 * notations, with and without the average, with three seeds, rolled with the
 * random numbers of its recorded answers. A frozen file.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { adapter } from './legacy/adapter.ts';
import { assertClean, compareCases } from './legacy/compare.ts';
import type { Case } from './legacy/compare.ts';
import { mulberry32, SEEDS } from './legacy/prng.ts';
import { recorder } from './legacy/recorder.ts';
import type { Notation, Resolved } from './legacy/types-0.1.1.ts';

const FIXTURES = new URL('./fixtures/', import.meta.url);

/** Every `formula` of every fixture, once, and every `names` entry. */
function readFixtures(): { formulas: string[]; names: Record<string, number | string> } {
  const formulas = new Set<string>();
  const names: Record<string, number | string> = {};
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        if (key === 'formula' && typeof inner === 'string') formulas.add(inner);
        else if (key === 'names' && inner && typeof inner === 'object' && !Array.isArray(inner)) {
          for (const [name, given] of Object.entries(inner as Record<string, number | string>)) {
            if (name in names && names[name] !== given) assert.fail(`The name "${name}" has two values in the fixtures.`);
            names[name] = given;
          }
        } else walk(inner);
      }
    }
  };
  for (const file of readdirSync(FIXTURES).filter((f) => f.endsWith('.json'))) walk(JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8')));
  return { formulas: [...formulas], names };
}

const { formulas, names } = readFixtures();
const NOTATIONS: Notation[] = ['roll20', 'diceroller', 'narrative'];

function corpus(): Case[] {
  const cases: Case[] = [];
  for (const formula of formulas) {
    for (const notation of NOTATIONS) {
      const resolve = (name: string): Resolved | undefined => {
        if (!Object.prototype.hasOwnProperty.call(names, name)) return undefined;
        const found = names[name];
        return typeof found === 'string' ? { formula: found, notation } : found;
      };
      for (const average of [false, true]) {
        for (const seed of SEEDS) {
          cases.push({
            id: `corpus:${notation}:${average ? 'average' : 'roll'}:${seed}:${formula}`,
            slice: 'corpus',
            formula,
            notation,
            average,
            defaults: notation === 'diceroller' ? { count: 2, faces: 6 } : undefined,
            random: { factory: () => mulberry32(seed) },
            resolve,
            table: recorder,
          });
        }
      }
    }
  }
  return cases;
}

test('the corpus has the formulas of the fixtures', () => {
  // About 2000 formulas, without repeats.
  assert.ok(formulas.length >= 2000, `only ${formulas.length} formulas`);
});

test('every formula of the fixtures rolls as it was recorded', async () => {
  const cases = corpus();
  assert.equal(cases.length, formulas.length * NOTATIONS.length * 2 * SEEDS.length);
  assert.ok(cases.length >= 2000 * 18);
  const report = await compareCases(cases, { adapter });
  assertClean(report);
  // Every case was checked once and rolled once for each variant.
  assert.equal(report.runs + Object.values(report.inexpressible).reduce((a, b) => a + b, 0), cases.length * (1 + adapter.variants.length));
  console.log(`corpus: ${cases.length} cases, ${report.runs} runs, ${Object.keys(report.inexpressible).length} kinds of inexpressible`);
});
