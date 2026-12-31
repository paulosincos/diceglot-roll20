/**
 * The exports that do not roll, against their recorded answers:
 * `findLinks`, `isInlineRoll`, `reviewFormula`, `isNarrative`, `isName`,
 * `formatNumber` and `message`. A frozen file.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { adapter } from './legacy/adapter.ts';
import { addRegistries, same } from './legacy/compare.ts';
import { extensionFunctions, extensionModifiers } from './legacy/extensions.ts';
import { mulberry32 } from './legacy/prng.ts';
import { recordedPure } from './legacy/recorded.ts';
import type { DiceMessage, MessageCode, RollRequest } from './legacy/types-0.1.1.ts';

const { pure } = adapter;
const FIXTURES = new URL('./fixtures/', import.meta.url);

const formulas = new Set<string>();
const names = new Set<string>();
const walk = (value: unknown): void => {
  if (Array.isArray(value)) value.forEach(walk);
  else if (value && typeof value === 'object') {
    for (const [key, inner] of Object.entries(value)) {
      if (key === 'formula' && typeof inner === 'string') formulas.add(inner);
      else if (key === 'names' && inner && typeof inner === 'object' && !Array.isArray(inner)) Object.keys(inner).forEach((name) => names.add(name));
      else walk(inner);
    }
  }
};
for (const file of readdirSync(FIXTURES).filter((f) => f.endsWith('.json'))) walk(JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8')));

/** What a call gives, or the exception it throws, so it can be compared. */
function seen(fn: () => unknown): unknown {
  try {
    return { value: fn() };
  } catch (e) {
    return { exception: e instanceof Error ? { name: e.name, message: e.message } : String(e) };
  }
}

/** An answer that was recorded wrong, and the right one. */
interface Intended {
  recorded: unknown;
  current: unknown;
}

/**
 * The formulas whose recorded review was a mistake (decision DR9). An entry passes only with these two answers, and one
 * that no input uses is an error.
 */
const INTENDED_REVIEWS: ReadonlyMap<string, Intended> = new Map([
  // The Dice Roller notation rolls two dice, and the Roll20 one rolls three.
  ['(2.5)d6', { recorded: { value: null }, current: { value: { reason: 'changed' } } }],
]);

/** Compares one call with its recorded answer for every input and fails with the first differences. */
function assertSame<T>(label: string, inputs: Iterable<T>, onCurrent: (input: T) => unknown, intended: ReadonlyMap<T, Intended> = new Map()): number {
  const recorded = recordedPure(label);
  const differences: string[] = [];
  const used = new Set<T>();
  let count = 0;
  for (const input of inputs) {
    const l = recorded[count++];
    const c = seen(() => onCurrent(input));
    const entry = intended.get(input);
    if (entry && same(l, entry.recorded) && same(c, entry.current)) used.add(input);
    else if (entry || !same(l, c)) differences.push(`${JSON.stringify(input)}: recorded ${JSON.stringify(l)} but now ${JSON.stringify(c)}`);
  }
  assert.equal(count, recorded.length, `${label}: the inputs are not the recorded ones`);
  assert.deepEqual(differences.slice(0, 20), [], `${label}: ${differences.length} differences in ${count} inputs`);
  assert.equal(used.size, intended.size, `${label}: an intended difference was not used`);
  return count;
}

/** The texts: the formulas, the text between the brackets of each, and the names. */
function texts(): string[] {
  const out = new Set<string>(formulas);
  for (const formula of formulas) for (const m of formula.matchAll(/\[\[(.*?)\]\]/g)) out.add(m[1]);
  for (const name of names) out.add(name);
  return [...out];
}

/** 200 texts made of the pieces of the notations, from a fixed seed. */
function generated(): string[] {
  const random = mulberry32(2024);
  const pieces = ['d', 'D', 'F', 'f', 'S', '6', '20', '66', '%', '1', ' ', '[', ']', '(', ')', '+', '-', '*', '_', 'a', 'x', 'kh', '!', 'g', 'y', 'b', '.', 'é', '\\n'];
  const out: string[] = [];
  for (let i = 0; i < 200; i++) {
    let text = '';
    const length = 1 + Math.floor(random() * 8);
    for (let j = 0; j < length; j++) text += pieces[Math.floor(random() * pieces.length)];
    out.push(text);
  }
  return out;
}

const withExtensions: RollRequest = { notation: 'roll20' };
addRegistries({ id: '', slice: '', formula: '', notation: 'roll20', random: { raw: null }, functions: extensionFunctions, modifiers: extensionModifiers }, withExtensions);

test('findLinks and isInlineRoll read every text the same, with and without extensions', () => {
  const inputs = [...texts(), ...generated()];
  for (const [label, request] of [['no request', undefined], ['no extensions', {}], ['extensions', withExtensions]] as const) {
    const n = assertSame(`findLinks, ${label}`, inputs, (t) => pure.findLinks(t, request));
    assert.ok(n >= 2000);
    assertSame(`isInlineRoll, ${label}`, inputs, (t) => pure.isInlineRoll(t, request));
  }
  // Links the formulas of the fixtures do not have, with an extension inside.
  const own = ['[[2d6top1]] and [[Armas]]', '[[bonus(1d6)]] [[ 3d6 ]] [[x]', '[[[[1d6]]d6]]', '[[2d6xx]]'];
  assertSame('findLinks, own', own, (t) => pure.findLinks(t, withExtensions));
});

test('reviewFormula reads every formula the same', () => {
  const list = [...formulas];
  assert.ok(list.length >= 2000);
  assertSame('reviewFormula', list, (f) => pure.reviewFormula(f), INTENDED_REVIEWS);
  assertSame('reviewFormula with defaults', list, (f) => pure.reviewFormula(f, { count: 2, faces: 6 }), INTENDED_REVIEWS);
});

test('isNarrative and isName read every text the same', () => {
  const inputs = [...texts(), ...generated()];
  assertSame('isNarrative', inputs, (t) => pure.isNarrative(t));
  assertSame('isName', inputs, (t) => pure.isName(t));
  // isName has to say yes to some and no to others, or the comparison proves nothing.
  assert.ok(inputs.some((t) => pure.isName(t)) && inputs.some((t) => !pure.isName(t)));
});

test('formatNumber writes every number the same', () => {
  const numbers: number[] = [0, -0, 1, -1, 0.5, -0.5, 1 / 3, 2 / 3, 0.005, 0.015, 1.005, 1e21, 1e-7, 123456789.987, Number.MAX_SAFE_INTEGER, Number.MIN_VALUE, Infinity, -Infinity, NaN];
  for (let i = -300; i <= 300; i++) numbers.push(i, i / 7, i / 100, i * 1.1);
  assertSame('formatNumber', numbers, (n) => pure.formatNumber(n));
});

const CODES: MessageCode[] = ["empty","unmatchedClose","unexpected","endsEarly","missingClose","wholeDice","tooLarge","modifiersRegular","conditionsRegular","unknownModifier","stuntOne","missingBracket","facesShape","unknownCondition","conditionNumber","divZero","unknownName","selfRef","savedFormula","tooManyDice","tooManyNames","noFaces","faceTooLarge","missing","missingFaces","usePower","repeatedModifier","failureAlone","textLooksLikeDice","unknownFunction","functionArgs","tooDeep","tooLong","notFinite","notNumber","listHere","listSizes","tooManyResults","groupShape","noAverage","averageSymbols","argInteger","notParts","oneWildDie","needsDice","functionFailed","functionResult","modifierGroup","tableShape","noTables","tableNotLoaded","tableCell","averageTable","text","stuntPoints","criticalFailure"];

test('message gives every code the same text', () => {
  const inner: DiceMessage = pure.message('divZero');
  const samples: Record<string, unknown>[] = [
    {},
    { char: '$', pos: 4, number: '99999999999', name: 'x', inside: '3,', condition: '>', max: 5, close: ')', text: 'a text', a: 2, b: 3, index: 1, min: 1, message: inner, target: 'Armas', points: 2 },
    { name: 'y', message: 'a plain text', target: 'T', text: '', max: 0 },
  ];
  const inputs = CODES.flatMap((code) => samples.map((vars) => ({ code, vars })));
  assertSame('message', inputs, ({ code, vars }) => pure.message(code, vars));
  assert.ok(CODES.length >= 50);
  assert.equal(new Set(CODES).size, CODES.length);
  // textMessage and isMessage are not exports the facade needs, but the message of a text is one more code.
  assert.equal(pure.message('text', { text: 'hi' }).text, 'hi');
});
