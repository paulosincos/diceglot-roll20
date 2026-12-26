/**
 * The `rollAsync` variant of the parity net (phase 5, T4): the adapter rolls every case a second time with `rollAsync`,
 * with loaders that answer with a Promise, and the recorded answers are the judge. These tests prove the variant is in the
 * net, and that the net sees it when it is wrong. Nothing here touches a frozen file.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { adapter } from './legacy/adapter.ts';
import type { Adapter, Variant } from './legacy/adapter.ts';
import { compareCases, describe } from './legacy/compare.ts';
import type { Case } from './legacy/compare.ts';
import { mulberry32, SEEDS } from './legacy/prng.ts';
import { recorder } from './legacy/recorder.ts';
import type { Notation, Resolved, RollRequest } from './legacy/types-0.1.1.ts';

const [rolling, asynchronous] = adapter.variants;

/** Cases with tables and saved formulas, so the loaders are used. */
function cases(): Case[] {
  const names: Record<string, number | string> = { atq: '1d20+[[Num]]', forca: 3, alvo: 'forca+1d4' };
  const out: Case[] = [];
  for (const formula of ['1d6+[[Num]]', 'atq+forca', 'alvo+[[Formula]]', 'repeat(3, [[Outra]])', '[[Quebrada]]', '[[Ausente]]+1', 'x+1', '2d6', '3d6+']) {
    for (const notation of ['roll20', 'diceroller'] as Notation[]) {
      for (const seed of SEEDS) {
        const resolve = (name: string): Resolved | undefined => {
          if (!Object.prototype.hasOwnProperty.call(names, name)) return undefined;
          const found = names[name];
          return typeof found === 'string' ? { formula: found, notation } : found;
        };
        out.push({ id: `async:${notation}:${seed}:${formula}`, slice: 'corpus', formula, notation, random: { factory: () => mulberry32(seed) }, resolve, table: recorder });
      }
    }
  }
  return out;
}

const only = (variant: Variant): Adapter => ({ ...adapter, variants: [variant] });

test('the adapter has the variants roll and rollAsync, and only rollAsync does not compare the calls of the loaders', () => {
  assert.deepEqual(adapter.variants.map((v) => v.name), ['roll', 'rollAsync']);
  assert.equal(rolling.comparesLoaderCalls, undefined);
  assert.equal(asynchronous.comparesLoaderCalls, false);
});

test('rollAsync gives what was recorded, for names and tables that answer with a Promise', async () => {
  const report = await compareCases(cases(), { adapter: only(asynchronous), entries: [] });
  assert.equal(describe(report), '');
  assert.ok(report.runs >= cases().length);
});

test('the net sees a rollAsync that is wrong, in the result and in the numbers it takes', async () => {
  const average: Variant = { ...asynchronous, name: 'wrong-result', run: (formula, request) => asynchronous.run(formula, { ...request, average: !request.average }) };
  const wrongResult = await compareCases(cases(), { adapter: only(average), entries: [] });
  assert.ok(wrongResult.differences.length > 0);
  const skipping: Variant = {
    ...asynchronous,
    name: 'wrong-draws',
    run: (formula, request) => {
      const inner = request.random as () => number;
      let first = true;
      const random = (): number => (first ? ((first = false), inner(), inner()) : inner());
      return asynchronous.run(formula, { ...request, random } as RollRequest);
    },
  };
  const wrongDraws = await compareCases(cases(), { adapter: only(skipping), entries: [] });
  assert.ok(wrongDraws.differences.some((d) => d.field === 'draws' || d.field === 'value'));
});
