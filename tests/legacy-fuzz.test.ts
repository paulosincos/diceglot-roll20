/**
 * The fuzz (A6): 3000 formulas from a fixed seed, one grammar for each
 * notation, rolled with the random numbers of their recorded answers. A frozen
 * file.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { adapter } from './legacy/adapter.ts';
import { describe } from './legacy/compare.ts';
import { FUZZ_NOTATIONS, generateAll, measure, runFuzz, TOKENS } from './legacy/generate.ts';

/** The seed of the generator in the tests, fixed so a run is the same every time. */
const SEED = 20260101;
const COUNT = 3000;

const list = generateAll(COUNT, SEED);

test('the fuzz makes at least 60 % of valid formulas in each notation, and every token shows up valid at least 20 times', () => {
  assert.equal(list.length, COUNT);
  const result = measure(list);
  const rows: string[] = [];
  for (const notation of FUZZ_NOTATIONS) {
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
  const report = await runFuzz(adapter, list);
  assert.equal(describe(report), '');
  console.log(`fuzz: ${report.cases} formulas, ${report.runs} runs, entries: ${JSON.stringify(report.coverage)}`);
});
