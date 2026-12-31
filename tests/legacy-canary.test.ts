/**
 * Canaries: they prove that the parity net sees a regression. Each one runs a
 * small set of cases through an adapter that is wrong on purpose, and the net
 * has to find the difference. Two of them say the opposite on purpose: the
 * entry for another slice and the positive `extra` have to pass clean.
 *
 * The canaries give their entries straight to the comparer, and never touch
 * `intended-differences.json`. A frozen file.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { adapter, current } from './legacy/adapter.ts';
import type { Adapter, Variant } from './legacy/adapter.ts';
import { compareCases, describe, same } from './legacy/compare.ts';
import type { Case, Entry } from './legacy/compare.ts';
import { mulberry32, SEEDS } from './legacy/prng.ts';
import { recorder } from './legacy/recorder.ts';
import type { Notation, Resolved, RollRequest } from './legacy/types-0.1.1.ts';

const NAMES: Record<string, number | string> = { atq: '1d20+5', forca: 3 };

/** A few formulas that between them use dice, functions, names, tables, explosions and a failure. */
const FORMULAS = ['1d6', '2d6', '2d6!', '4d6kh3', 'max(1d8, 1d6)', 'floor(1d6/2)', '[[Armas]]', '1d20+forca', 'atq+1', '2d6+', '3d6>4', '1+2'];

function small(slice = 'corpus'): Case[] {
  const cases: Case[] = [];
  for (const formula of FORMULAS) {
    for (const notation of ['roll20'] as Notation[]) {
      for (const seed of SEEDS) {
        const resolve = (name: string): Resolved | undefined => {
          if (!Object.prototype.hasOwnProperty.call(NAMES, name)) return undefined;
          const found = NAMES[name];
          return typeof found === 'string' ? { formula: found, notation } : found;
        };
        cases.push({ id: `canary:${notation}:${seed}:${formula}`, slice, formula, notation, random: { factory: () => mulberry32(seed) }, resolve, table: recorder });
      }
    }
  }
  return cases;
}

/** The adapter with some parts changed. */
const changed = (parts: Partial<Adapter>): Adapter => ({ ...adapter, ...parts });

const base: Variant = adapter.variants[0];

/** A variant that runs the current engine with its request changed. */
const through = (name: string, change: (request: RollRequest) => RollRequest, after: (r: ReturnType<typeof current.roll>) => unknown = (r) => r): Variant => ({
  name,
  run: (formula, request) => after(base.run(formula, change(request)) as ReturnType<typeof current.roll>) as ReturnType<Variant['run']>,
});

const entry = (id: string, parts: Partial<Entry>): Entry => ({
  id,
  phase: 1,
  match: { slice: ['corpus'] },
  expect: { roll: { legacy: '*', current: '*' } },
  reason: 'A canary.',
  changelog: 'Nothing.',
  ...parts,
});

async function run(adapterUnderTest: Adapter, cases: Case[] = small(), entries: Entry[] = []) {
  return compareCases(cases, { adapter: adapterUnderTest, entries });
}

test('the net is quiet when nothing is wrong', async () => {
  const report = await run(adapter);
  assert.equal(describe(report), '');
  // One check, one roll and one `rollAsync` for each case.
  assert.equal(report.runs, FORMULAS.length * SEEDS.length * 3);
});

test('a source that skips a draw is seen', async () => {
  const skipping = through('skip', (request) => {
    const inner = request.random as () => number;
    let first = true;
    return { ...request, random: () => (first ? ((first = false), inner(), inner()) : inner()) };
  });
  const report = await run(changed({ variants: [skipping] }));
  assert.ok(report.differences.length > 0);
});

test('a breakdown that is replaced by nothing is seen', async () => {
  const empty = through('empty', (request) => request, (result) => ('outcome' in result ? { outcome: { ...result.outcome, breakdown: '' } } : result));
  const report = await run(changed({ variants: [empty] }));
  assert.ok(report.differences.some((d) => d.field === 'breakdown'));
});

test('a registry without a function of the package is seen', async () => {
  const fake = through('fake', (request) => ({
    ...request,
    functions: current.createRegistry([['max', { args: { min: 1, max: null }, evaluate: () => { throw new Error('fake'); } }]]) as unknown as RollRequest['functions'],
  }));
  const report = await run(changed({ variants: [fake] }));
  assert.ok(report.differences.some((d) => d.formula === 'max(1d8, 1d6)'));
});

test('a case with no recorded answer is refused', async () => {
  await assert.rejects(() => run(adapter, [{ ...small()[0], id: 'canary:new' }]), /canary:new has no recorded answer/);
});

test('an extra that gives a wrong length of draws is seen', async () => {
  const wrong: Variant = {
    ...base,
    name: 'wrong-extra',
    extra: (formula, request) => {
      let n = 0;
      const inner = request.random as () => number;
      base.run(formula, { ...request, random: () => (n++, inner()) });
      return { drawsLength: n + 1 };
    },
  };
  const report = await run(changed({ variants: [wrong] }));
  assert.ok(report.differences.some((d) => d.field === 'extra.drawsLength'));
});

test('a transition entry for one API does not hide a difference of the other', async () => {
  const sneaky = changed({
    variants: [
      {
        name: 'one',
        run: (formula, request) => {
          const result = base.run(formula, request) as ReturnType<typeof current.roll>;
          return (formula === '1d6' && 'outcome' in result ? { outcome: { ...result.outcome, breakdown: 'changed' } } : result) as ReturnType<Variant['run']>;
        },
      },
    ],
    facade: { ...adapter.facade, check: (formula, request) => (formula === '2d6' ? { ok: true, end: 99 } : adapter.facade.check(formula, request)) },
  });
  const entries = [entry('only-1d6', { match: { slice: ['corpus'], formulaRegex: '^1d6$' } })];
  const report = await run(sneaky, small(), entries);
  assert.deepEqual(report.problems, []);
  assert.ok(report.differences.length > 0);
  assert.ok(report.differences.every((d) => d.api === 'check' && d.formula === '2d6'), describe(report));
});

test('two entries on the same case are refused, with both ids', async () => {
  const report = await run(adapter, small(), [entry('first', {}), entry('second', {})]);
  const text = report.problems.join('\n');
  assert.ok(text.includes('first') && text.includes('second'), text);
});

test('an entry for another slice is not dead in a run that has no such case', async () => {
  const report = await run(adapter, small(), [entry('elsewhere', { match: { slice: ['callbacks'] }, matches: { min: 1, max: 5 } })]);
  assert.deepEqual(report.problems, []);
  assert.equal(describe(report), '');
});

test('an entry that covers no case of its slice is dead', async () => {
  const report = await run(adapter, small(), [entry('dead', { match: { slice: ['corpus'], formulaRegex: '^no such formula$' } })]);
  assert.ok(report.problems.some((p) => p.includes('dead')));
});

test('a source that is not a function is not wrapped', async () => {
  const strict = through('strict', (request) => {
    if (typeof request.random !== 'function') throw new TypeError('the source is not a function');
    return request;
  });
  const cases: Case[] = [{ id: 'raw', slice: 'corpus', formula: '1+2', notation: 'roll20', random: { raw: 5 } }];
  const report = await run(changed({ variants: [strict] }), cases);
  assert.ok(report.differences.length > 0);
});

test('an entry that recognizes a case the adapter does not change is refused', async () => {
  const declared = entry('nothing-changes', {
    match: { slice: ['corpus'], formulaRegex: '^1d6$', notation: 'roll20' },
    expect: { roll: { legacy: { error: { code: 'tooLong' } }, current: { error: { code: 'tooLong' } } } },
  });
  const report = await run(adapter, small(), [declared]);
  assert.ok(report.problems.some((p) => p.includes('nothing-changes')), report.problems.join('\n'));
});

test('an entry with an unknown key is refused', async () => {
  await assert.rejects(() => run(adapter, small(), [entry('typo', { match: { slice: ['corpus'], nation: 'roll20' } as unknown as Entry['match'] })]), /unknown key "match.nation"/);
});

/** A variant whose `extra` is right only if it got the same numbers as the roll of the case. */
function positive(): Variant {
  let main: number[] = [];
  const spy = (request: RollRequest, into: number[]): RollRequest => {
    const inner = request.random as () => number;
    return { ...request, random: () => { const n = inner(); into.push(n); return n; } };
  };
  return {
    name: 'positive',
    run(formula, request) {
      main = [];
      return base.run(formula, spy(request, main)) as ReturnType<Variant['run']>;
    },
    extra(formula, request) {
      const got: number[] = [];
      base.run(formula, spy(request, got));
      const equal = got.length === main.length && got.every((n, i) => n === main[i]);
      return { drawsLength: equal ? got.length : got.length + 1 };
    },
  };
}

test('an extra that is right is not seen as a difference, with names, a table and an explosion', async () => {
  const explode: Case[] = [];
  for (const formula of ['2d6!', '4d6!', '3d6!!']) {
    for (let seed = 1; seed <= 20; seed++) {
      explode.push({ id: `explode:${formula}:${seed}`, slice: 'corpus', formula, notation: 'roll20', random: { factory: () => mulberry32(seed) } });
    }
  }
  const scripted = (): (() => number) => {
    const list = [0.99, 0.99, 0.1, 0.3, 0.5];
    let i = 0;
    return () => list[i++ % list.length];
  };
  explode.push({ id: 'explode:scripted', slice: 'corpus', formula: '2d6!', notation: 'roll20', random: { factory: scripted } });
  const report = await run(changed({ variants: [positive()] }), [...small(), ...explode]);
  assert.equal(describe(report), '');
  assert.ok(report.runs > 0);
});

test('only the last digits of a number that is not whole can be another, as in a power of another system', () => {
  const pairs: [unknown, unknown, boolean][] = [
    [4.223820743710239e250, 4.223820743710238e250, true],
    [0.000002843028802992967, 0.0000028430288029929676, true],
    [665416609183179800, 665416609183179900, true],
    [{ value: [1.52179177320021] }, { value: [1.5217917732002098] }, true],
    [1.52179177, 1.52179178, false],
    [9007199254740991, 9007199254740990, false],
    [18, 19, false],
    [0, -0, false],
    [0, 1e-300, false],
    [1.5, -1.5, false],
    [NaN, 1.5, false],
    [Infinity, 1e308, false],
    ['1.52179177320021', '1.5217917732002098', false],
  ];
  for (const [a, b, equal] of pairs) assert.equal(same(a, b), equal, `${JSON.stringify(a)} and ${JSON.stringify(b)}`);
});
