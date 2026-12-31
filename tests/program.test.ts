/**
 * What a program registers, functions and modifiers, as this notation reads it. They are made for these tests: what each
 * function of the engine does, and all that a function or a modifier can do, is for the tests of diceglot.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { DiceError, check, createEngine, random, roll20 } from './engine.ts';
import type { DiceModifier, DiceNode, ModifierArg, RollFunction } from './engine.ts';
import { faces, rollFormula, script } from './helpers.ts';
import { parse } from './read.ts';

function code(run: () => unknown): string {
  try {
    run();
  } catch (e) {
    if (e instanceof DiceError) return e.code;
    throw e;
  }
  return 'none';
}

// Functions

/** The number of its argument, twice. */
const twice: RollFunction = { args: { min: 1, max: 1 }, evaluate: ([arg]) => ({ items: [arg, arg].flatMap((one) => one.roll().items) }) };

test('a formula calls the functions that the program registers, and only those', () => {
  const functions = { builtIns: false, add: { twice } };
  const out = rollFormula('twice(1d6)+1', { functions, random: script(faces(6, 3, 5)) });
  assert.deepEqual([out.totals, out.breakdown], [[4, 6], 'twice([3]; [5])+1']);
  assert.equal(code(() => rollFormula('max(1, 2)', { functions })), 'unknownFunction');
  assert.equal(code(() => rollFormula('twice(1)')), 'unknownFunction');
  assert.equal(code(() => rollFormula('twice(1, 2)', { functions })), 'functionArgs');
});

test('a function gets the text of each argument as it was written, and its label', () => {
  const seen: [string, string | undefined][] = [];
  const spy: RollFunction = { args: { min: 1, max: null }, evaluate: (args) => (args.forEach(({ text, label }) => seen.push([text, label])), 0) };
  rollFormula('spy(1d6 + 2, {1d8, 3}kh1, 2d6[Fire])', { functions: { add: { spy } } });
  assert.deepEqual(seen, [['1d6 + 2', undefined], ['{1d8, 3}kh1', undefined], ['2d6[Fire]', 'Fire']]);
});

test('a name with no parentheses is a name, also when a function has it', () => {
  const options = { functions: { add: { twice } }, resolve: (name: string) => (name === 'twice' ? 4 : undefined) };
  assert.equal(rollFormula('twice+1', options).total, 5);
});

// Modifiers

const modifier = (parts: Partial<DiceModifier> = {}): DiceModifier => ({ takes: 'nothing', required: false, groups: true, average: false, apply: () => undefined, ...parts });

const registry = (add: Record<string, DiceModifier>) => new Map(Object.entries(add));

const MODIFIERS = { top: modifier({ takes: 'number' }), khx: modifier() };

const steps = (formula: string, add: Record<string, DiceModifier> = MODIFIERS): string[] =>
  (parse(formula, undefined, registry(add)).node as DiceNode).steps.map((step) => (step.type === 'custom' ? step.name : step.type));

test('the names of the modifiers of the notation are taken, and what could be read as two of them is too', () => {
  const engine = (name: string) => createEngine({ notation: roll20, modifiers: { add: { [name]: modifier() } } });
  for (const name of ['kh', 'k', 'ro', 'mt', 'khd', 'sf', 'dd', 'khdl']) assert.throws(() => engine(name), /modifier/, name);
  for (const name of ['top', 'khx', 'sc', 'x', 'again', 'drp']) assert.doesNotThrow(() => engine(name), name);
});

test('a modifier of the program is read by its whole name, and the ones of the notation go on as they were', () => {
  assert.deepEqual(steps('4d6khx'), ['khx']);
  assert.deepEqual(steps('4d6khtop2'), ['keep', 'top']);
  // The steps have the order of the notation, whatever was written first.
  assert.deepEqual(steps('4d6topkh1'), ['keep', 'top']);
  assert.deepEqual(steps('4d6TOP3'), ['top']);
  for (const formula of ['4d6khd1', '4d6kh3', '1d6kh', '4d6dh1kl2', '{4d6, 3d6}kh1', '4d6s', '4d6!>5']) {
    assert.deepEqual(parse(formula, undefined, registry(MODIFIERS)), parse(formula), formula);
  }
  assert.equal(code(() => parse('4d6khx')), 'unknownModifier');
  assert.equal(code(() => parse('4d6top')), 'unknownModifier');
});

test('of two modifiers of the program, the longest name is read, whatever the order they came in', () => {
  const to = modifier();
  const top = modifier();
  for (const add of [{ to, top }, { top, to }]) assert.deepEqual(steps('2d6topkh1', add), ['keep', 'top']);
});

test('a modifier of the program takes nothing, a number or a target', () => {
  const seen: [number | null, boolean[] | null][] = [];
  const apply = (_: unknown, { number, test: passes }: ModifierArg) => void seen.push([number, passes && [3, 4, 5].map(passes)]);
  const add = { nothing: modifier({ apply }), number: modifier({ apply, takes: 'number' }), target: modifier({ apply, takes: 'target' }), must: modifier({ apply, takes: 'target', required: true }) };
  const run = (formula: string) => rollFormula(formula, { modifiers: { add }, random: () => 0 });
  for (const formula of ['2d6nothing', '2d6number', '2d6number3', '2d6target', '2d6target>4', '2d6target4', '2d6target<(1d4)']) run(formula);
  assert.deepEqual(seen, [
    [null, null],
    [null, null],
    [3, null],
    [null, null],
    // `>` includes the target, and so does `<`: the `1d4` shows 1.
    [null, [false, true, true]],
    [null, [false, true, false]],
    [null, [false, false, false]],
  ]);
  assert.equal(code(() => run('2d6nothing3')), 'unknownModifier');
  assert.equal(code(() => run('2d6must')), 'conditionNumber');
  assert.equal(code(() => run('2d6must>')), 'conditionNumber');
});

test('a modifier of the program goes after a group too, unless it says that it does not', () => {
  const modifiers = { add: { any: modifier(), dice: modifier({ groups: false }) } };
  const read = (formula: string) => {
    const result = check(formula, { notation: 'roll20', modifiers });
    return result.ok ? 'ok' : result.error.code;
  };
  assert.deepEqual(['{2d6}any', '{2d6, 1d8}any', '2d6dice', '{2d6}dice'].map(read), ['ok', 'ok', 'ok', 'modifierGroup']);
});

// The tree is one that the rest of the engine takes

test('a roll can be edited, and the dice that fell stay', () => {
  const engine = createEngine({ notation: roll20 });
  for (const formula of ['1d20+1d6', '4d6kh3 + 2', '{2d20kh1+5, 10}kh1', '3d6!>5 - 1', '6d10>=8f1', '2d6r<3 + 1d4', '[[2d6]]+1', '(1d4)d6']) {
    const before = engine.roll(formula, { random: random.seeded(3) });
    const again = engine.roll(engine.edit(before), { random: random.sequence([]) });
    assert.equal(again.total, before.total, formula);
  }
});
