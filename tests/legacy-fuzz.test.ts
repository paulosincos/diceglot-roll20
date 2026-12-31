/**
 * The fuzz (A6): the formulas of the Roll20 notation among 3000 from a fixed
 * seed, rolled with the random numbers of their recorded answers. A frozen file.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { adapter } from './legacy/adapter.ts';
import { ofRoll20 } from './legacy/cases.ts';
import { compareCases, describe } from './legacy/compare.ts';
import { fuzzCase, generateAll, measure, TOKENS } from './legacy/generate.ts';

/** The seed of the generator in the tests, fixed so a run is the same every time. */
const SEED = 20260101;
/** A third of them is of this notation. */
const COUNT = 3000;

/** Each formula with its place in the list of all, which is in the id of its recorded answer. */
const list = generateAll(COUNT, SEED).map((made, i) => ({ made, id: `${made.notation}:${i}` })).filter(({ made }) => made.notation === 'roll20');

test('the fuzz makes at least 60 % of valid formulas, and every token shows up valid at least 20 times', () => {
  assert.equal(list.length, COUNT / 3);
  const result = measure(list.map(({ made }) => made));
  const rows: string[] = [];
  {
    const notation = 'roll20';
    const row = result.byNotation[notation];
    const share = (100 * row.valid) / row.clean;
    rows.push(`${notation}: ${row.total} formulas, ${row.clean} not corrupted, ${row.valid} valid (${share.toFixed(1)} %)`);
    assert.ok(share >= 60, `only ${share.toFixed(1)} % of the ${notation} formulas are valid`);
    const rare = Object.entries(result.tokens[notation]).filter(([, n]) => n < 20);
    assert.deepEqual(rare, [], `${notation}: tokens with fewer than 20 valid formulas`);
    assert.equal(Object.keys(result.tokens[notation]).length, TOKENS[notation].length);
  }
  console.log(`fuzz validity:\n  ${rows.join('\n  ')}`);
});

test('the fuzz formulas roll as they were recorded', async () => {
  const cases = ofRoll20(list.map(({ id, made }) => fuzzCase(id, made)));
  assert.ok(cases.length >= 900, `only ${cases.length} cases`);
  const report = await compareCases(cases, { adapter, fuzz: true });
  assert.equal(describe(report), '');
  console.log(`fuzz: ${report.cases} formulas, ${report.runs} runs, entries: ${JSON.stringify(report.coverage)}`);
});
