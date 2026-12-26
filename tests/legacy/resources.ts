/**
 * The corpus of features of the parity net (A5): the cases that the corpus of
 * formulas does not reach. Narrative dice, saved formulas, tables, extreme
 * sources, external functions and modifiers, callbacks that fail, and digit
 * dice. Each slice is a list of cases for the comparer. A frozen file.
 *
 * The tags on a case say what it exercises, so an entry of
 * `intended-differences.json` can tell apart cases that share a formula. The
 * tags of slice (e) that start with `kth:` are measured here, and not guessed.
 */
import { readdirSync, readFileSync } from 'node:fs';

import { facade } from './adapter.ts';
import { addRegistries } from './compare.ts';
import type { Case } from './compare.ts';
import { extensionFunctions, extensionModifiers, insideExtension } from './extensions.ts';
import { constant, faulty, mulberry32, SEEDS } from './prng.ts';
import { FIXED_TARGETS, recorder } from './recorder.ts';
import type { Notation, Resolved, RollRequest, TableSource } from './types-0.1.1.ts';

/** The slices of A5, by name. */
export const SLICES = ['narrative', 'saved', 'tables', 'no-loaders', 'sources', 'extensions', 'callbacks', 'digits'] as const;
export type SliceName = (typeof SLICES)[number];

const FIXTURES = new URL('../fixtures/', import.meta.url);

/** Every `names` entry of every fixture: a number, or a formula that is read in the notation of the roll. */
export function fixtureNames(): Record<string, number | string> {
  const names: Record<string, number | string> = {};
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') {
      for (const [key, inner] of Object.entries(value)) {
        if (key === 'names' && inner && typeof inner === 'object' && !Array.isArray(inner)) Object.assign(names, inner);
        else walk(inner);
      }
    }
  };
  for (const file of readdirSync(FIXTURES).filter((f) => f.endsWith('.json'))) walk(JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8')));
  return names;
}

type Loaded = NonNullable<Case['resolve']>;
type TableLoader = NonNullable<Case['table']>;

const source = (seed: number): Case['random'] => ({ factory: () => mulberry32(seed) });

/** The case fields that every slice fills in the same way. */
function base(slice: SliceName, id: string, formula: string, notation: Notation, seed: number, more: Partial<Case> = {}): Case {
  return { id: `${slice}:${id}`, slice, formula, notation, random: source(seed), ...more };
}

const AVERAGES = [false, true] as const;

/** Spreads a list of builders over the seeds and over average on and off. */
function spread(seeds: readonly number[], averages: readonly boolean[], make: (seed: number, average: boolean) => Case | Case[]): Case[] {
  const out: Case[] = [];
  for (const seed of seeds) for (const average of averages) out.push(...[make(seed, average)].flat());
  return out;
}

const otherNotation = (n: Notation): Notation => (n === 'diceroller' ? 'roll20' : 'diceroller');

// (a) Narrative dice ----------------------------------------------------------------

/** The formulas of `tests/narrative.test.ts`, written out once. The narrative parser is the one that reads them. */
const NARRATIVE_FORMULAS = [
  '0g', '0g1y', '1diff', '1g', '1g1d', '1g1g1d', '1g1y', '1g2diff', '1r1g', '1s1b', '1sb', '1y', '1y1d', '1y1r', '1y2diff', '1y3diff',
  '2g', '2g 1d', '2g sb', '2g1y', '2g1y+1', '2w', '2y', '3d', '3pro boo', '3w', 'GgPp', 'Sb1g', 'sblk', 'sboo', 'sbsb', '10000g', '10001g',
  '5000g5000y1b', '1b', '1k', '1p', '2p1d', '1c', '1a1p', 'g', 'gy', 'gg d', 'yyrr', 'bbkk', 'wwff', '2boo3blk', '4diff 2pro', 'pericia', '2*pericia',
];

function narrative(): Case[] {
  const out: Case[] = [];
  const symbolName = (symbol: string): string => `<${symbol}>`;
  for (const formula of NARRATIVE_FORMULAS) {
    out.push(...spread(SEEDS, AVERAGES, (seed, average) => base('narrative', `${formula}:${average}:${seed}`, formula, 'narrative', seed, { average })));
    out.push(base('narrative', `${formula}:roll20`, formula, 'roll20', 1));
    out.push(base('narrative', `${formula}:diceroller`, formula, 'diceroller', 1));
    out.push(base('narrative', `${formula}:symbols`, formula, 'narrative', 2, { symbolName, tags: ['callback:symbolName'] }));
  }
  // The length limit sits right here: the formulas of 999, 1000, 1001 and 1200 characters.
  for (const length of [999, 1000, 1001, 1200]) {
    for (const seed of SEEDS) {
      out.push(base('narrative', `long:${length}:${seed}`, 'g'.repeat(length), 'narrative', seed));
      out.push(base('narrative', `long:spaced:${length}:${seed}`, 'g '.repeat(Math.ceil(length / 2)).slice(0, length), 'narrative', seed));
    }
  }
  return out;
}

// (b) Saved formulas ----------------------------------------------------------------

/** The formulas that the names stand for, in turn. Each one is valid in both notations. */
const SAVED = ['1d6', '2d6+3', '4d6kh3', '1d20+5', '2d6!', '3d6>4', 'max(1d6, 1d8)', '5', '1d6+1d4', '2d10r<3', '(2+3)*2', '1d%'];
/** Formulas that do not read, so the name fails with `savedFormula`. */
const BROKEN = ['1d', '(1+', '2d6+', 'x y z', '1d6 )'];
/** The ways a name is used in a formula. */
const USES = ['@', '@+1', '1d6+@', '@+@', '2*@'];

/** A `resolve` that gives each name its own formula: valid ones, then broken ones for the last names. */
function savedResolver(names: string[], notation: Notation, own: boolean): Loaded {
  return (name) => {
    const index = names.indexOf(name);
    if (index < 0) return undefined;
    const formula = index < names.length - 2 ? SAVED[index % SAVED.length] : BROKEN[index % BROKEN.length];
    return { formula, notation: own ? notation : otherNotation(notation) };
  };
}

/** A chain of `length` names: `c1` is `c2`, and so on, and the last one is a die. */
function chain(length: number): Loaded {
  return (name) => {
    const match = /^c(\d+)$/.exec(name);
    if (!match) return undefined;
    const n = Number(match[1]);
    if (n > length) return undefined;
    return { formula: n === length ? '1d6' : `c${n + 1}`, notation: 'roll20' };
  };
}

function saved(): Case[] {
  const out: Case[] = [];
  const names = Object.keys(fixtureNames());
  const notations: Notation[] = ['roll20', 'diceroller'];
  for (const notation of notations) {
    for (const own of [true, false]) {
      const resolve = savedResolver(names, notation, own);
      for (const name of names) {
        for (const use of USES) {
          const formula = use.replaceAll('@', name);
          out.push(
            ...spread([1, 2], AVERAGES, (seed, average) =>
              base('saved', `${notation}:${own ? 'own' : 'other'}:${formula}:${average}:${seed}`, formula, notation, seed, { average, resolve, defaults: notation === 'diceroller' ? { count: 2, faces: 6 } : undefined }),
            ),
          );
        }
      }
    }
    const numbers: Loaded = (name) => (name === 'n' ? 4 : undefined);
    const errors: Loaded = (name) => (name === 'n' || name === 'm' ? { error: 'a broken name' } : undefined);
    const nothing: Loaded = () => undefined;
    const noText: Loaded = (name) => (name === 'n' ? ({ notation: 'roll20' } as unknown as Resolved) : undefined);
    for (const formula of ['n', 'n+1', '1d6+n', 'n+m', 'm', 'repeat(2, n)']) {
      for (const seed of [1, 2]) {
        out.push(base('saved', `${notation}:number:${formula}:${seed}`, formula, notation, seed, { resolve: numbers }));
        out.push(base('saved', `${notation}:error:${formula}:${seed}`, formula, notation, seed, { resolve: errors }));
        out.push(base('saved', `${notation}:undefined:${formula}:${seed}`, formula, notation, seed, { resolve: nothing }));
        out.push(base('saved', `${notation}:no-text:${formula}:${seed}`, formula, notation, seed, { resolve: noText, tags: ['callback:resolve', 'defect:bad-return'] }));
      }
    }
    // The chain of 10 names rolls, the one of 11 is a loop; a name that uses itself is one too.
    for (const length of [9, 10, 11, 12]) {
      for (const seed of SEEDS) out.push(base('saved', `${notation}:chain:${length}:${seed}`, 'c1', notation, seed, { resolve: chain(length) }));
    }
    const loop: Loaded = (name) => (name === 'loop' ? { formula: 'loop+1', notation } : undefined);
    out.push(base('saved', `${notation}:loop`, 'loop', notation, 1, { resolve: loop }));
    // More than 1000 uses of names: x is 100 y, and each y is `z` several times.
    for (const zs of [8, 9]) {
      const many: Loaded = (name) => {
        if (name === 'x') return { formula: Array(100).fill('y').join('+'), notation };
        if (name === 'y') return { formula: Array(zs).fill('z').join('+'), notation };
        return name === 'z' ? { formula: '1', notation } : undefined;
      };
      for (const seed of [1, 2]) out.push(base('saved', `${notation}:many:${zs}:${seed}`, 'x', notation, seed, { resolve: many }));
    }
  }
  return out;
}

// (c) The recorder table -------------------------------------------------------------

/** The targets: every fixed one of the recorder and three simple ones. */
const TARGETS = [...FIXED_TARGETS, 'Armas', 'Itens', 'Tesouro'];

function tableFormulas(): string[] {
  const formulas: string[] = [];
  for (const target of TARGETS) formulas.push(`[[${target}]]`, `[[${target}|2]]`, `2d6+[[${target}]]`, `[[${target}|1]]+1`);
  // Tables that cite tables, the column, and tables in functions and in text.
  formulas.push('[[Armas]] [[Itens]]', 'repeat(3, [[Armas]])', 'max([[Num]], 3)', 'each([[Armas]])', '[[ Armas ]]', '[[Armas|0]]', '[[Armas|x]]', '[[Armas|99]]', '[[Armas#Parte]]', '[[Armas#Parte|2]]');
  return formulas;
}

function tables(): Case[] {
  const out: Case[] = [];
  for (const formula of tableFormulas()) {
    out.push(...spread(SEEDS, AVERAGES, (seed, average) => base('tables', `roll20:${formula}:${average}:${seed}`, formula, 'roll20', seed, { average, table: recorder })));
    for (const notation of ['diceroller', 'narrative'] as Notation[]) out.push(base('tables', `${notation}:${formula}`, formula, notation, 1, { table: recorder }));
  }
  return out;
}

// (d) No loaders ---------------------------------------------------------------------

function noLoaders(): Case[] {
  const out: Case[] = [];
  const names = Object.keys(fixtureNames());
  const formulas = [...names.flatMap((name) => USES.map((use) => use.replaceAll('@', name))), ...tableFormulas()];
  const notations: Notation[] = ['roll20', 'diceroller'];
  for (const formula of formulas) {
    for (const notation of notations) {
      out.push(...spread([1, 2], AVERAGES, (seed, average) => base('no-loaders', `${notation}:${formula}:${average}:${seed}`, formula, notation, seed, { average })));
    }
  }
  return out;
}

// (e) Extreme sources ----------------------------------------------------------------

type Where = 'none' | 'engine' | 'extension';

const functions = extensionFunctions;
const modifiers = extensionModifiers;

/**
 * Where does the `k`-th draw of the case fall? The case runs with the same numbers and
 * without the defect, and the draw asks `insideExtension()`.
 */
function whereIsDraw(c: Case, seed: number, k: number): Where {
  const inner = mulberry32(seed);
  let n = 0;
  let where: Where = 'none';
  const request: RollRequest = { notation: c.notation };
  request.random = () => {
    const value = inner();
    if (n++ === k) where = insideExtension() ? 'extension' : 'engine';
    return value;
  };
  addRegistries(c, request);
  if (c.table) request.table = c.table;
  if (c.resolve) request.resolve = c.resolve;
  try {
    facade.roll(c.formula, request);
  } catch {
    // Only where the draw fell matters here.
  }
  return where;
}

interface Shape {
  place: string;
  formulas: string[];
  more?: Partial<Case>;
  extra?: string[];
}

/** The places of a draw. Each case has exactly one `inside:*` tag, and nothing is nested. */
const PLACES: Shape[] = [
  { place: 'top', formulas: ['1d6', '2d6', '4d6kh3', '1d20+5', '3d6+2d8', '2d6>3', '1d%', '{2d6, 1d8}kh1'] },
  { place: 'repeat', formulas: ['repeat(2, 1d6)', 'repeat(3, 2d6)', 'repeat(2, 1d20)', 'repeat(4, 1d4)'] },
  { place: 'package-modifier', formulas: ['2d6!', '3d6r<3', '3d6ro1', '2d6!!', '2d6!p', '4d6r1kh3'] },
  { place: 'custom-function', formulas: ['twice(1d6)', 'bonus(2d6)', 'bestof(1d6, 1d8)', 'howmany(3)', 'howmany(5)', 'parts(3d6)', 'said(1d6)'], more: { functions } },
  { place: 'custom-modifier', formulas: ['3d6xx', '2d6xx', '1d20xx', '3d6xy', '2d6xy', '4d6xy'], more: { modifiers } },
  { place: 'table', formulas: ['[[Num]]', '[[Armas]]', '[[Num]]+1d6', '[[Formula]]', '[[Outra]]'], more: { table: recorder } },
];

const KS = [0, 1, 2, 3];

function sources(): Case[] {
  const out: Case[] = [];
  for (const shape of PLACES) {
    for (const formula of shape.formulas) {
      const tags = [`inside:${shape.place}`];
      if (shape.place === 'custom-modifier') tags.push(formula.endsWith('xy') ? 'try:yes' : 'try:no');
      const make = (id: string, seed: number, kind: string, random: Case['random'], extra: string[] = []): Case =>
        base('sources', `${shape.place}:${formula}:${id}`, formula, 'roll20', seed, { source: kind, random, ...shape.more, tags: [...tags, ...extra] });
      out.push(make('zero', 1, 'zero', { factory: () => constant(0) }));
      out.push(make('almost-one', 1, 'almost-one', { factory: () => constant(0.9999999) }));
      for (const seed of [1, 2]) {
        for (const k of KS) {
          const probe = base('sources', 'probe', formula, 'roll20', seed, { ...shape.more });
          const where = whereIsDraw(probe, seed, k);
          const kth = [`kth:${where === 'none' ? 'none' : where}`];
          for (const [name, how] of [['value-1', { value: 1 }], ['value-nan', { value: NaN }], ['throws', { throws: true }]] as const) {
            const kind = name === 'throws' ? 'throws' : 'bad-value';
            out.push(make(`${name}:k${k}:${seed}`, seed, kind, { factory: () => faulty(mulberry32(seed), k, how as { value: number } | { throws: true }) }, kth));
          }
        }
      }
      // A `random` that is not a function goes to both engines as it is.
      out.push(make('five', 1, 'not-a-source', { raw: 5 }));
      out.push(make('object', 1, 'not-a-source', { raw: {} }));
    }
  }
  // No dice at all: the source is never drawn from.
  out.push(base('sources', 'five:1+2', '1+2', 'roll20', 1, { source: 'not-a-source', random: { raw: 5 }, tags: ['inside:top'] }));
  out.push(base('sources', 'object:1+2', '1+2', 'roll20', 1, { source: 'not-a-source', random: { raw: {} }, tags: ['inside:top'] }));
  // Dice Roller too, for the top and the repeat.
  for (const formula of ['2d6', '1d20+5', '1d%', '3d6!', '3d6r1']) {
    const place = /[!r]/.test(formula) ? 'package-modifier' : 'top';
    for (const k of KS) {
      const probe = base('sources', 'probe', formula, 'diceroller', 1);
      const where = whereIsDraw(probe, 1, k);
      for (const [name, how] of [['value-1', { value: 1 }], ['throws', { throws: true }]] as const) {
        out.push(
          base('sources', `diceroller:${formula}:${name}:k${k}`, formula, 'diceroller', 1, {
            source: name === 'throws' ? 'throws' : 'bad-value',
            random: { factory: () => faulty(mulberry32(1), k, how as { value: number } | { throws: true }) },
            tags: [`inside:${place}`, `kth:${where}`],
          }),
        );
      }
    }
  }
  return out;
}

// (f) External functions and modifiers ------------------------------------------------

const EXTENSION_FORMULAS = [
  'twice(1d6)', 'twice(3)', 'twice(2d6+1)', 'twice()', 'twice(1, 2)', 'bonus(2d6)', 'bonus(1d6 [force])', 'bonus(3)', 'bestof(1d6, 1d8)', 'bestof(1d6, 1d8, 1d10)', 'bestof(1d6)',
  'parts(3d6)', 'parts(1d6+1d8)', 'parts(5)', 'parts(2d6!)', 'howmany(3)', 'howmany(9)', 'howmany(0)', 'said(1d6)', 'said(Hello)', 'tallyof()', 'listof()', 'refuse()', 'refusemessage()',
  'boom()', 'later()', 'infinite()', 'garbage()', '1+twice(2)', 'max(bestof(1d6, 1d8), 3)', 'each(parts(3d6))', 'repeat(2, twice(1d6))', '[[twice(1d6)]]', '[[Armas]] twice(2)',
  '4d6top2', '4d6top', '4d6only>3', '4d6only<3', '2d6xx', '2d6xy', '4d6points', '3d6dieonly', '2d6badmod', '2d6throwmod', '2d6laterm', '{2d6, 1d8}only>3', '{4d6}top2',
  '{3d6}dieonly', '{2d6}xx', '4d6!top2', '4d6kh3xx', '4d6xxkh3', '3d6xyxy', '3d6top1points', '1d20only>=10', '{2d6+3d8}only>5', '2d6!xx', 'top', 'twice', '2d6twice',
];

function extensions(): Case[] {
  const out: Case[] = [];
  for (const formula of EXTENSION_FORMULAS) {
    out.push(
      ...spread(SEEDS, AVERAGES, (seed, average) =>
        base('extensions', `roll20:${formula}:${average}:${seed}`, formula, 'roll20', seed, { average, functions, modifiers, table: recorder }),
      ),
    );
    out.push(base('extensions', `diceroller:${formula}`, formula, 'diceroller', 1, { functions, modifiers }));
    out.push(base('extensions', `diceroller:${formula}:average`, formula, 'diceroller', 2, { functions, modifiers, average: true }));
  }
  return out;
}

// (g) Callbacks that fail -------------------------------------------------------------

function callbacks(): Case[] {
  const out: Case[] = [];
  const boom = (): never => {
    throw new Error('a callback failed');
  };
  type Spec = { n: number; callback: string; defect: string; formula: (place: string) => string; notation: Notation; more: Partial<Case> };
  const wrap = (place: string, inner: string): string => (place === 'repeat' ? `repeat(2, ${inner})` : inner);
  const specs: Spec[] = [];
  const add = (callback: string, defect: string, inner: string, more: Partial<Case>, notations: Notation[] = ['roll20']): void => {
    for (const notation of notations) specs.push({ n: specs.length, callback, defect, formula: (place) => wrap(place, inner), notation, more });
  };
  add('resolve', 'throws', 'forca+1', { resolve: boom }, ['roll20', 'diceroller']);
  add('table', 'throws', '[[Armas]]', { table: boom });
  add('pick', 'throws', '[[Armas]]', { table: () => ({ pick: boom }) as TableSource });
  add('table', 'bad-return', '[[Armas]]', { table: (() => 5) as unknown as TableLoader });
  add('pick', 'bad-return', '[[Armas]]', { table: () => ({ pick: () => 7 }) as unknown as TableSource });
  add('resolve', 'bad-return', 'forca+1', { resolve: (() => ({ notation: 'roll20' })) as unknown as Loaded }, ['roll20', 'diceroller']);
  add('resolve', 'bad-return', 'forca+1', { resolve: (() => '1d6') as unknown as Loaded }, ['roll20', 'diceroller']);
  add('resolve', 'number', 'forca+1', { resolve: (() => 42) as Loaded }, ['roll20', 'diceroller']);
  for (const spec of specs) {
    const defect = `defect:${spec.defect}`;
    // The Dice Roller notation has no functions, so `repeat` is only for Roll20.
    for (const place of spec.notation === 'diceroller' ? ['top'] : ['top', 'repeat']) {
      for (const seed of [1, 2]) {
        const formula = spec.formula(place);
        out.push(base('callbacks', `${spec.notation}:${spec.callback}:${spec.defect}:${spec.n}:${place}:${formula}:${seed}`, formula, spec.notation, seed, { ...spec.more, tags: [`callback:${spec.callback}`, defect, `inside:${place}`] }));
      }
    }
  }
  // `symbolName` only on top of a narrative formula: that notation has no functions.
  for (const formula of ['2g1y', '1w', '3pro boo']) {
    for (const seed of [1, 2]) {
      out.push(base('callbacks', `narrative:symbolName:throws:${formula}:${seed}`, formula, 'narrative', seed, { symbolName: boom, tags: ['callback:symbolName', 'defect:throws', 'inside:top'] }));
    }
  }
  // A callback that fails inside a table cell, and one that fails after a table was read.
  for (const seed of [1, 2]) {
    out.push(base('callbacks', `table-cell:${seed}`, '[[Outra]]', 'roll20', seed, { table: recorder, resolve: boom, tags: ['callback:resolve', 'defect:throws', 'inside:top'] }));
  }
  return out;
}

// (h) Digit dice and d66 --------------------------------------------------------------

const DIGIT_FORMULAS = ['d66', '1d66', '2d66', 'd66+1', 'd66*1', '3d6>d66', 'd66%', '1d66%', '2d66%', 'd606%', 'd60%', 'd66%+1', '3d6>d66%', 'd66%kh1', 'd66%>3', 'd66%!'];

function digits(): Case[] {
  const out: Case[] = [];
  // `auto` is a notation of phase 2. In 0.1.1 it goes to the parser of the Roll20 notation (see `readFormula`), and it is the reference of the `'auto'` of phase 2.
  const notations: Notation[] = ['roll20', 'diceroller', 'narrative', 'auto' as Notation];
  for (const formula of DIGIT_FORMULAS) {
    for (const notation of notations) {
      out.push(...spread(SEEDS, AVERAGES, (seed, average) => base('digits', `${notation}:${formula}:${average}:${seed}`, formula, notation, seed, { average })));
    }
  }
  return out;
}

/** The cases of one slice. */
export function sliceCases(slice: SliceName): Case[] {
  switch (slice) {
    case 'narrative':
      return narrative();
    case 'saved':
      return saved();
    case 'tables':
      return tables();
    case 'no-loaders':
      return noLoaders();
    case 'sources':
      return sources();
    case 'extensions':
      return extensions();
    case 'callbacks':
      return callbacks();
    case 'digits':
      return digits();
  }
}

export { DIGIT_FORMULAS };
