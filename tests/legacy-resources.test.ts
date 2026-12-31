/**
 * The corpus of features (A5), in the Roll20 notation: saved formulas, tables, extreme
 * sources, external functions and modifiers, callbacks that fail and digit
 * dice, each slice rolled with the random numbers of its recorded answers. A
 * frozen file.
 *
 * Each slice runs the comparer on its own, as the rules of the entries of
 * `intended-differences.json` say. The minimum of each slice is written here:
 * a slice that runs fewer cases fails.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { adapter } from './legacy/adapter.ts';
import { assertClean, compareCases, extraCases } from './legacy/compare.ts';
import type { Case, ExtraCase } from './legacy/compare.ts';
import { ofRoll20 } from './legacy/cases.ts';
import { SLICES, sliceCases as everyCase } from './legacy/resources.ts';
import type { SliceName } from './legacy/resources.ts';
import { mulberry32 } from './legacy/prng.ts';

/** The slices of this package: every one but the narrative dice. */
const OWN = SLICES.filter((slice) => slice !== 'narrative') as Exclude<SliceName, 'narrative'>[];

const sliceCases = (slice: SliceName): Case[] => ofRoll20(everyCase(slice));

/** The fewest cases each slice runs. */
const MINIMUM: Record<(typeof OWN)[number], number> = {
  saved: 905,
  tables: 396,
  'no-loaders': 684,
  sources: 1010,
  extensions: 360,
  callbacks: 34,
  digits: 96,
};

for (const slice of OWN) {
  test(`the slice "${slice}" rolls as it was recorded`, async () => {
    const cases = sliceCases(slice);
    assert.ok(cases.length >= MINIMUM[slice], `the slice ${slice} has ${cases.length} cases, and the minimum is ${MINIMUM[slice]}`);
    const ids = new Set(cases.map((c) => c.id));
    assert.equal(ids.size, cases.length, `the slice ${slice} has two cases with the same id`);
    const report = await compareCases(cases, { adapter });
    assertClean(report);
    console.log(`${slice}: ${cases.length} cases, ${report.runs} runs, ${Object.values(report.inexpressible).reduce((a, b) => a + b, 0)} inexpressible`);
  });
}

test('the cases of extra-cases.json roll as they were recorded', async () => {
  const list = JSON.parse(readFileSync(new URL('./legacy/extra-cases.json', import.meta.url), 'utf8')) as ExtraCase[];
  const cases: Case[] = extraCases(list);
  const report = await compareCases(cases, { adapter });
  assertClean(report);
});

test('the slice of sources tags where the k-th draw falls', () => {
  const cases = sliceCases('sources');
  const count = (tag: string): number => cases.filter((c) => c.tags?.includes(tag)).length;
  // Each kind of place is there, and every `kth` tag shows up in the slice.
  for (const tag of ['kth:none', 'kth:engine', 'kth:extension', 'try:yes', 'try:no', 'inside:top', 'inside:repeat', 'inside:custom-function', 'inside:package-modifier', 'inside:custom-modifier', 'inside:table']) {
    assert.ok(count(tag) > 0, `no case has the tag ${tag}`);
  }
  for (const c of cases) {
    const tags = c.tags ?? [];
    assert.equal(tags.filter((t) => t.startsWith('inside:')).length, 1, `${c.id} needs exactly one inside tag`);
    const kth = tags.filter((t) => t.startsWith('kth:'));
    const hasK = c.source === 'bad-value' || c.source === 'throws';
    assert.equal(kth.length, hasK ? 1 : 0, `${c.id}: kth tags ${JSON.stringify(kth)}`);
  }
});

test('the callbacks carry the tags of the callback, the defect and the place', () => {
  for (const c of sliceCases('callbacks')) {
    const tags = c.tags ?? [];
    assert.equal(tags.filter((t) => t.startsWith('callback:')).length, 1, c.id);
    assert.equal(tags.filter((t) => t.startsWith('defect:')).length, 1, c.id);
    assert.equal(tags.filter((t) => t.startsWith('inside:')).length, 1, c.id);
  }
});

// The d66 (A5 h).

/** What a formula gives, as short text: the error code, or the breakdown. */
function answer(formula: string, average = false): string {
  const rolled = adapter.facade.roll(formula, { notation: 'roll20', random: mulberry32(1), average });
  return 'error' in rolled ? rolled.error.code : `rolled: ${rolled.outcome.breakdown}`;
}

test('d66 is a die of 66 faces, and the percent after it is a remainder with its number missing', () => {
  assert.match(answer('d66'), /^rolled: .*\[\d+\]/);
  assert.match(answer('1d66', true), /33\.5/);
  for (const formula of ['d66%', 'd606%']) assert.equal(answer(formula), 'endsEarly', formula);
  assert.equal(answer('1d66%', true), 'endsEarly');
});
