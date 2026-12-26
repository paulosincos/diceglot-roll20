/**
 * Editing a roll over thousands of formulas of the three notations, with names, tables, functions and modifiers:
 *
 * - the parts of a result, with no change, give the same result again, and take no random number;
 * - after any change, in each of the four modes, the roll does what `preview` said, no die is used twice, a die only goes
 *   where the mode lets it, and the program is asked only for the dice that are missing;
 * - `rollAsync`, a `rollDice` that answers null and a replay of `draws` give the same roll;
 * - the result of an edited roll can be edited again.
 *
 * `FUZZ_COUNT` and `FUZZ_SEED` in the environment make a bigger run, with other formulas.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { createEngine, random, withDefaults } from './engine.ts';
import type { DiceConfig, DiceEngine, DieRequest, Outcome, PartDie, PreviewDie, Redistribute, Resolved, RollPart, TableSource } from './engine.ts';
import { DiceError } from './engine.ts';
import { currentNotation, currentResolve, currentTables } from './legacy/adapter.ts';
import { extensionFunctions, extensionModifiers } from './legacy/extensions.ts';
import { fuzzCase, generateAll } from './legacy/generate.ts';
import { mulberry32 } from './legacy/prng.ts';
import { sliceCases } from './legacy/resources.ts';
import { unnamed } from './helpers.ts';

interface Case {
  id: string;
  formula: string;
  config: DiceConfig;
  seed: number;
}

const MODES: readonly Redistribute[] = ['none', 'samePart', 'removed', 'all'];

/** Formulas written here: sums with everything that the parts have to keep. */
const WRITTEN = [
  '4d6!+5-1d8',
  '6d6!!+2d6!p-1d6',
  '3d6r<3+4d10ro1kh2-2',
  'repeat(3,4d6!)+1d8',
  'max(2d6!,1d10r1)-3d6',
  'each(5d6!)',
  '{4d6!,2d8r<3}kh1+floor(1d6/2)+2d6',
  'twice(2d6!p)+[[1d4!]]d6+1d6',
  '(1d4)d6!!+4dF!+4dF',
  '5d6!>(1d4)+3d8>(1d6)f1+2d6',
  '3d6ro<3!>4+1d1+2d6',
  '2d(1d6)!+2d6[fire + cold]-1d6[ice]',
  '-2d6+(1d8-1d4)*2-(-3d6)',
];

const generated = (count: number, seed: number): Case[] =>
  generateAll(count, seed)
    .filter((g) => !g.average)
    .map((g, i) => {
      const { resolve, table } = fuzzCase(String(i), g);
      const config = { notation: currentNotation(g.notation), resolve: currentResolve(resolve), table: currentTables(table) } as DiceConfig;
      if (g.defaults) config.notation = withDefaults(currentNotation(g.notation), g.defaults);
      return { id: `${g.notation} ${JSON.stringify(g.formula)}`, formula: g.formula, config, seed: i + 1 };
    });

function extended(): Case[] {
  const functions = { add: Object.fromEntries(extensionFunctions) } as DiceConfig['functions'];
  const modifiers = { add: Object.fromEntries(extensionModifiers) } as DiceConfig['modifiers'];
  const formulas = new Set([...sliceCases('extensions').map((c) => c.formula), ...WRITTEN]);
  return [...formulas].flatMap((formula, i) => [1, 2, 3].map((n) => ({ id: `extensions ${JSON.stringify(formula)}`, formula, config: { functions, modifiers }, seed: 1000 * n + i })));
}

const CASES = [...generated(Number(process.env.FUZZ_COUNT ?? 3000), Number(process.env.FUZZ_SEED ?? 20261222)), ...extended()];

interface Rolled extends Case {
  engine: DiceEngine;
  outcome: Outcome;
  /** As a program gets them from where it kept them. */
  parts: RollPart[];
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Every case that rolls, with its parts. A case that does not roll, or that `edit` refuses, is counted. */
const refused = new Map<string, string[]>();
const ROLLED: Rolled[] = CASES.flatMap((one) => {
  const engine = createEngine({ ...one.config, random: mulberry32(one.seed) });
  let got: ReturnType<DiceEngine['tryRoll']>;
  try {
    got = engine.tryRoll(one.formula);
  } catch {
    return [];
  }
  if (!got.ok) return [];
  try {
    return { ...one, engine, outcome: got, parts: copy(engine.edit(got)) };
  } catch (e) {
    if (!(e instanceof TypeError)) throw e;
    refused.set(e.message, [...(refused.get(e.message) ?? []), one.id]);
    return [];
  }
});

/** A source for a roll that must not need one. */
const NONE = (): number => {
  throw new Error('a die was rolled');
};

/** What a roll of the same parts must give again. The text of the formula may have lost some spaces. */
const essence = (outcome: Outcome): object => {
  const { value, total, draws, notes, successes, dice, symbols } = outcome as Outcome & Record<string, unknown>;
  return { value, total, draws, notes, successes, symbols, dice: (dice as Outcome['dice']).map((die) => ({ ...die, reused: null })) };
};

test('edit takes the results of the fuzz: only a few cannot be told in parts', () => {
  const count = [...refused.values()].reduce((sum, ids) => sum + ids.length, 0);
  assert.ok(ROLLED.length > 1500, `only ${ROLLED.length} results`);
  assert.ok(count < ROLLED.length / 50, `${count} refused: ${JSON.stringify([...refused].map(([why, ids]) => [why, ids.length, ids.slice(0, 3)]))}`);
});

/** Runs a check over every result, and tells how many of them fail with the first ones. */
async function every(check: (one: Rolled) => void | Promise<void>): Promise<void> {
  const wrong: string[] = [];
  for (const one of ROLLED) {
    try {
      await check(one);
    } catch (e) {
      wrong.push(`${one.id}, seed ${one.seed}: ${(e as Error).message}`);
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} of ${ROLLED.length} are wrong:\n${wrong.slice(0, 8).map((text) => text.slice(0, 900)).join('\n\n')}`);
}

for (const redistribute of MODES) {
  test(`with no change, the parts give the same result and roll nothing (${redistribute})`, async () => {
    await every(({ id, engine, outcome, parts, seed }) => {
      const again = engine.roll(parts, { random: NONE, redistribute });
      assert.deepEqual(essence(again), essence(outcome), `${id}, seed ${seed}`);
      assert.ok(again.dice.every((die) => die.reused), id);
      for (const part of engine.preview(parts, { redistribute })) assert.ok(part.dice.every((die) => die.state === 'kept') && !part.unknown, id);
    });
  });
}

// Changes

/** New texts for a part, by notation. */
const TEXTS: Record<string, readonly string[]> = {
  roll20: ['1d6', '3d6', '2d6!', '4d6kh3', '2d8', '1d20', '2d6r1', '3d6!!', '4dF', '7', '(2d6+1)*2', '{2d6,1d8}kh1', 'floor(2d6/2)', '-2d6', '2d6+1d8-1', ''],
  obsidiandiceroller: ['1d6', '3d6', '2d6!', '4d6kh3', '2d8', '1d20', '2d6r=1', '3d6!!', '4dF', 'd66%', '2d10', '7', '(2d6+1)*2', 'floor(2d6/2)', '-2d6', '2d6+1d8-1', ''],
  narrative: ['aapd', 'a', 'pppdd', 'bbs', 'aaaappddddss', 'cc', 'ff', ''],
};

/** Changes a list, the way a person does: another text, another count, another sign, a part in or out, a die taken out. */
function change(parts: readonly RollPart[], next: () => number): RollPart[] {
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)];
  const list = copy(parts) as RollPart[];
  const texts = TEXTS[parts[0].rolled?.notation ?? 'roll20'];
  for (let n = 1 + Math.floor(next() * 3); n > 0; n--) {
    const at = Math.floor(next() * list.length);
    const what = next();
    const part = list[at] as RollPart | undefined;
    if (!part || what < 0.2) list.splice(at, 0, { op: pick(['+', '-', undefined]), text: pick(texts) });
    else if (what < 0.45) part.text = pick(texts);
    else if (what < 0.65) part.text = part.text.replace(/\d+(?=d)/, String(1 + Math.floor(next() * 5)));
    else if (what < 0.75) part.op = part.op === '-' ? '+' : '-';
    else if (what < 0.85) list.splice(at, 1);
    else if (part.dice?.length) (pick(part.dice) as PartDie).out = true;
  }
  if (parts[0].rolled?.notation === 'narrative') for (const part of list) part.op = '+';
  return copy(list);
}

/** The faces of a die with its explosions, in an order that does not matter. */
const facesOf = ({ rolls, explosions }: Pick<PreviewDie, 'rolls' | 'explosions'>): string => JSON.stringify([rolls, ...explosions.map((one) => one.rolls)]);

const tally = { edits: 0, failed: 0, kept: 0, moved: 0, made: 0, discarded: 0, unknown: 0 };

for (const redistribute of MODES) {
  test(`after a change, the roll does what preview said (${redistribute})`, async () => {
    let edits = 0;
    let failed = 0;
    await every(async ({ id, engine, outcome, parts, seed, config }) => {
      const list = change(parts, mulberry32(seed ^ 0x2545f491));
      const why = `${id}, seed ${seed}, to ${JSON.stringify(list.map((part) => [part.op, part.text, part.dice?.map((die) => die.out)]))}`;
      const before = copy(list);
      const options = { redistribute };

      // The formula may be wrong: then every way of rolling says the same.
      const checked = engine.check(list, options);
      if (!checked.ok) {
        assert.throws(() => engine.preview(list, options), DiceError, why);
        assert.throws(() => engine.roll(list, options), DiceError, why);
        failed++;
        return;
      }
      const said = engine.preview(list, options);
      assert.deepEqual(engine.preview(list, options), said, why);
      assert.deepEqual(list, before, `the list does not change: ${why}`);

      // What preview says of the dice that fell.
      const fell = list.flatMap((part) => part.dice ?? []);
      const told = said.flatMap((part) => part.dice).filter((die) => die.state !== 'new');
      const faces = (dice: readonly Pick<PreviewDie, 'rolls' | 'explosions' | 'die'>[]): string[] => dice.flatMap((die) => [die.rolls, ...die.explosions.map((one) => one.rolls)].map((rolls) => `${die.die} ${rolls.join()}`)).sort();
      assert.deepEqual(faces(told), faces(fell), `each die that fell is in one place: ${why}`);
      said.forEach((part, i) => {
        for (const die of part.dice) {
          if (die.state === 'kept' || die.state === 'discarded') assert.equal(die.from, i, why);
          if (die.state === 'moved' && redistribute === 'samePart') assert.equal(die.from, i, why);
          assert.ok(die.state !== 'moved' || redistribute !== 'none', why);
        }
      });
      if (redistribute === 'removed' || redistribute === 'all') {
        const open = new Set(said.flatMap((part) => part.dice.filter((die) => die.state === 'new').map((die) => die.die)));
        const out = new Set(list.flatMap((part) => (part.dice ?? []).filter((die) => die.out || die.term === null).map(facesOf)));
        for (const die of said.flatMap((part) => part.dice)) assert.ok(die.state !== 'discarded' || !open.has(die.die) || out.has(facesOf(die)), `a die is left and its place is rolled: ${why}`);
      }

      const toRoll = (list: ReturnType<DiceEngine['preview']>): number => list.reduce((sum, part) => sum + part.dice.filter((die) => die.state === 'new').length, 0);
      assert.ok(toRoll(said) <= toRoll(engine.preview(list, { redistribute: 'none' })), `to give the dice again never leaves more to roll: ${why}`);

      // The roll, and the same roll in the other ways.
      const next = (): (() => number) => mulberry32(seed ^ 0x1b873593);
      let taken = 0;
      const source = next();
      const got = engine.tryRoll(list, { ...options, random: () => (taken++, source()) });
      const asked: DieRequest[] = [];
      const rollDice = (dice: readonly DieRequest[]): null[] => {
        asked.push(...dice);
        return dice.map(() => null);
      };
      const outside = engine.tryRoll(list, { ...options, random: next(), rollDice });
      const { resolve, table } = config;
      const late = await engine.tryRollAsync(list, {
        ...options,
        random: next(),
        ...(resolve && { resolve: (name, context) => Promise.resolve(resolve(name, context) as Resolved | undefined) }),
        ...(table && { table: (target, context) => Promise.resolve(table(target, context) as TableSource | undefined) }),
      });
      // A chain of explosions with hundreds of rounds costs more steps with `rollDice`: Safeguard S34 (docs/safeguards.md) stops it, as it does with a text.
      if (got.ok && !outside.ok && outside.error.code === 'tooManySteps') return;
      assert.deepEqual(unnamed(outside), unnamed(got), `with rollDice: ${why}`);
      assert.deepEqual(unnamed(late), unnamed(got), `rollAsync: ${why}`);
      if (!got.ok) {
        failed++;
        return;
      }
      edits++;

      const ids = got.dice.flatMap((die) => die.thrownIds);
      assert.equal(new Set(ids).size, ids.length, `no die is used twice: ${why}`);
      const old = new Set(outcome.dice.flatMap((die) => die.thrownIds));
      assert.ok(!list.some((part) => part.rolled) || asked.every((die) => die.reason === 'reroll' || !old.has(die.thrownId)), `a new die has a new number: ${why}`);
      for (const die of got.dice) {
        assert.equal(typeof die.reused, 'boolean', why);
        if (die.reused) assert.ok(die.thrownIds.every((n) => old.has(n)), why);
      }
      const known = !said.some((part) => part.unknown);
      const fresh = toRoll(said);
      if (known) {
        assert.equal(asked.filter((die) => die.reason === 'throw').length >= fresh, true, why);
        const each = said.flatMap((part) => part.dice).some((die) => die.die.endsWith('%'));
        if (!each) assert.equal(asked.filter((die) => die.reason === 'throw').length, fresh, `it rolls the dice preview said: ${why}`);
        // A die with one face takes a number that changes nothing, and is not asked for.
        const oneFace = got.dice.some((die) => die.thrownIds.length === 0) || each;
        assert.ok(oneFace ? taken >= asked.length : taken === asked.length, `the source gives only what is missing, ${taken} and ${asked.length}: ${why}`);
      }
      const replay = engine.roll(got.formula, { notation: got.notation, random: random.sequence(got.draws) });
      assert.deepEqual([replay.value, replay.text], [got.value, got.text], `replay: ${why}`);

      // The result of an edited roll can be edited too.
      const again = copy(engine.edit(got));
      assert.deepEqual(essence(engine.roll(again, { ...options, random: NONE })), essence(got), `edited again: ${why}`);
      for (const { dice, unknown } of said) {
        if (unknown) tally.unknown++;
        for (const die of dice) tally[die.state === 'new' ? 'made' : die.state]++;
      }
    });
    tally.edits += edits;
    tally.failed += failed;
    assert.ok(edits > 1200, `only ${edits} edits rolled, ${failed} failed`);
  });
}

test('the changes of the fuzz cover every state', () => {
  assert.ok(tally.kept > 5000 && tally.moved > 1000 && tally.made > 3000 && tally.discarded > 1000 && tally.unknown > 100, JSON.stringify(tally));
});
