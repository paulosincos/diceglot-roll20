/**
 * The corpus of features (A5): narrative dice, saved formulas, tables, extreme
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
import type { Facade } from './legacy/adapter.ts';
import { assertClean, compareCases, extraCases } from './legacy/compare.ts';
import type { Case, ExtraCase } from './legacy/compare.ts';
import { sliceCases, SLICES } from './legacy/resources.ts';
import type { SliceName } from './legacy/resources.ts';
import { mulberry32 } from './legacy/prng.ts';
import type { Notation, RollRequest } from './legacy/types-0.1.1.ts';

/** The fewest cases each slice runs. */
const MINIMUM: Record<SliceName, number> = {
  narrative: 474,
  saved: 1810,
  tables: 528,
  'no-loaders': 1368,
  sources: 1050,
  extensions: 480,
  callbacks: 48,
  digits: 384,
};

for (const slice of SLICES) {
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

// The d66 of each notation (A5 h).

type Answer = { check: string; roll: string };

/** What a formula gives in a notation, as short text: the error code, or the breakdown. */
function answer(engine: Pick<Facade, 'check' | 'roll'>, formula: string, notation: Notation, average = false): Answer {
  const request: RollRequest = { notation, random: mulberry32(1), average };
  const checked = engine.check(formula, { ...request, random: mulberry32(1) });
  const rolled = engine.roll(formula, { ...request, random: mulberry32(1) });
  const text = (r: { error?: { code: string }; otherNotation?: string; outcome?: { breakdown: string } }): string =>
    r.error ? `${r.error.code}${r.otherNotation ? `, ${r.otherNotation}` : ''}` : `rolled: ${r.outcome!.breakdown}`;
  return { check: 'error' in checked ? text(checked) : `ok ${checked.end}`, roll: text(rolled) };
}

test('digit dice and d66 read in each notation as the table of the plan says', () => {
  const engines = { current: adapter.facade };
  const auto = 'auto' as Notation;
  for (const [label, engine] of Object.entries(engines)) {
    const at = (formula: string, notation: Notation, average = false): Answer => answer(engine, formula, notation, average);
    // d66 is a die of 66 faces, with one draw, in the Roll20 and Dice Roller notations; the narrative notation does not read it.
    for (const notation of ['roll20', 'diceroller', auto] as Notation[]) {
      assert.match(at('d66', notation).roll, /^rolled: .*\[\d+\]/, `${label}: d66 in ${notation}`);
    }
    assert.equal(at('d66', 'narrative').roll, 'unexpected', `${label}: d66 in narrative`);
    // d66%: the percent is a remainder in Roll20 (and the number after it is missing); digit dice in the Dice Roller.
    assert.match(at('d66%', 'roll20').roll, /^endsEarly/ , `${label}: d66% in roll20`);
    assert.match(at('d66%', 'diceroller').roll, /^rolled: .*\[\d,\d\]/, `${label}: d66% in diceroller`);
    assert.equal(at('d66%', 'narrative').roll, 'unexpected', `${label}: d66% in narrative`);
    assert.equal(at('d66%', auto).roll, 'endsEarly, diceroller', `${label}: d66% in auto`);
    // d606%: three digits, and the 0 gives 0 without a draw.
    assert.match(at('d606%', 'roll20').roll, /^endsEarly/ , `${label}: d606% in roll20`);
    assert.match(at('d606%', 'diceroller').roll, /^rolled: .*\[\d,0,\d\]/, `${label}: d606% in diceroller`);
    assert.equal(at('d606%', auto).roll, 'endsEarly, diceroller', `${label}: d606% in auto`);
    // With the average on.
    assert.match(at('1d66', 'roll20', true).roll, /33\.5/, `${label}: 1d66 average, roll20`);
    assert.match(at('1d66', 'diceroller', true).roll, /33\.5/, `${label}: 1d66 average, diceroller`);
    assert.equal(at('1d66', 'narrative', true).roll, 'unexpected');
    assert.match(at('1d66', auto, true).roll, /33\.5/, `${label}: 1d66 average, auto`);
    assert.match(at('1d66%', 'roll20', true).roll, /^endsEarly/);
    assert.match(at('1d66%', 'diceroller', true).roll, /38\.5/, `${label}: 1d66% average, diceroller`);
    assert.equal(at('1d66%', 'narrative', true).roll, 'unexpected');
    assert.equal(at('1d66%', auto, true).roll, 'endsEarly, diceroller');
  }
});
