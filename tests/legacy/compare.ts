/**
 * The comparer of the parity net. It runs a case on every variant of the
 * adapter, with the same random numbers that the first engine had, and reports
 * every difference from its recorded answer that no entry of
 * `intended-differences.json` authorizes. A frozen file: see `tests/frozen.test.ts`.
 *
 * The case format, every field of `match` and every key of `expect` live here
 * from the start, even the ones only a later sub-phase uses.
 */
import { readFileSync } from 'node:fs';

import type { Adapter, Variant } from './adapter.ts';
import { roll20 } from '../engine.ts';
import { counting, mulberry32, SEEDS } from './prng.ts';
import type { Draws } from './prng.ts';
import { recordedCase } from './recorded.ts';
import type { Recorded } from './recorded.ts';
import type { Defaults, Notation, Resolved, RollFunction, RollRequest, TableSource, DiceModifier } from './types-0.1.1.ts';

/** What the adapter throws for something the current API cannot say (a registry built by hand, for example). */
export class Inexpressible extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Inexpressible';
  }
}

export type Source = { factory: () => () => number } | { raw: unknown };

/** One case: a formula with everything a roll needs. */
export interface Case {
  /** A name for the report. */
  id: string;
  /** The slice of the net it belongs to: `corpus`, `fuzz`, `extra` or one of the slices of A5. */
  slice: string;
  formula: string;
  notation: Notation;
  average?: boolean;
  defaults?: Defaults;
  /** The kind of source (A5 e), for `match.source`. */
  source?: string;
  /** What the case exercises (A5), for `match.tags`. */
  tags?: string[];
  /** The random numbers: a factory of sources, or a raw value given as it is (`5`). */
  random: Source;
  resolve?: (name: string) => Resolved | undefined;
  table?: (target: string) => TableSource | { error: string } | undefined;
  symbolName?: (symbol: string) => string;
  /** The entries of the external functions and modifiers. Each engine builds its own registry from them. */
  functions?: readonly (readonly [string, RollFunction])[];
  modifiers?: readonly (readonly [string, DiceModifier])[];
}

/** The `options` that `extra-cases.json` accepts, and nothing else. */
export interface ExtraOptions {
  average?: boolean;
  defaults?: Defaults;
  names?: Record<string, number | { formula: string; notation: Notation }>;
  tables?: Record<string, (number | string)[]>;
  seed?: number;
}

export interface ExtraCase {
  id: string;
  phase: number;
  formula: string;
  notation: Notation;
  options?: ExtraOptions;
  tags?: string[];
}

const EXTRA_OPTIONS = ['average', 'defaults', 'names', 'tables', 'seed'];

/** Turns the cases of `extra-cases.json` into cases of the net. An unknown option fails, with its name. */
export function extraCases(list: readonly ExtraCase[]): Case[] {
  const out: Case[] = [];
  for (const item of list) {
    const options = item.options ?? {};
    for (const key of Object.keys(options)) if (!EXTRA_OPTIONS.includes(key)) throw new Error(`extra-cases.json, ${item.id}: unknown option "${key}"`);
    const names = options.names;
    const tables = options.tables;
    const seeds = options.seed === undefined ? SEEDS : [options.seed];
    for (const seed of seeds) {
      out.push({
        id: `extra:${item.id}:${seed}`,
        slice: 'extra',
        formula: item.formula,
        notation: item.notation,
        average: options.average,
        defaults: options.defaults,
        tags: item.tags,
        random: { factory: () => mulberry32(seed) },
        resolve: names ? (name) => (Object.prototype.hasOwnProperty.call(names, name) ? names[name] : undefined) : undefined,
        table: tables
          ? (target) => {
              if (!Object.prototype.hasOwnProperty.call(tables, target)) return undefined;
              const cells = tables[target];
              return { pick: (random) => ({ text: String(cells[Math.floor(random() * cells.length)]) }) };
            }
          : undefined,
      });
    }
  }
  return out;
}

// What is seen of one run -------------------------------------------------------

/** What one API (`check` or `roll`) gave, in a form that two engines can be compared on. */
interface Side {
  /** `value`, `breakdown`, `highlight`, `notes`, `average`, `end`, `error` or `exception`. */
  fields: Record<string, unknown>;
  /** The numbers drawn, in order; null when the source is not a function. */
  draws: Draws | null;
  loaderCalls: string[];
  /** What a variant's `extra` gave, with what it should have been. */
  extra?: { drawsLength: unknown; expected: number };
}

type Api = 'check' | 'roll';

function failureFields(failure: { error: unknown; otherNotation?: string }): Record<string, unknown> {
  const e = failure.error as { code: string; vars: unknown; text: string };
  const error: Record<string, unknown> = { code: e.code, vars: e.vars, text: e.text };
  if (failure.otherNotation !== undefined) error.otherNotation = failure.otherNotation;
  return { error };
}

/** Reads a result of `check` or `roll`, by its shape (not its class). */
function fieldsOf(result: unknown): Record<string, unknown> {
  const r = result as Record<string, unknown>;
  if ('outcome' in r) {
    const { value, breakdown, highlight, notes, average } = r.outcome as Record<string, unknown>;
    return { value, breakdown, highlight, notes, average };
  }
  if ('end' in r) return { end: r.end };
  return failureFields(r as { error: unknown; otherNotation?: string });
}

function exceptionFields(e: unknown): Record<string, unknown> {
  if (e instanceof Error) return { exception: { name: e.name, message: e.message } };
  return { exception: { name: typeof e, message: String(e) } };
}

// The registries are built once for each list of entries.
const registries = new WeakMap<object, unknown>();
function registryFor<T>(entries: object, build: () => T): T {
  if (!registries.has(entries)) registries.set(entries, build());
  return registries.get(entries) as T;
}

interface Built {
  request: RollRequest;
  draws: Draws | null;
  loaderCalls: string[];
}

/** The request of a case, with the loaders that record their calls and a counting source. */
function build(c: Case, wrap: boolean): Built {
  const loaderCalls: string[] = [];
  let draws: Draws | null = null;
  const request: RollRequest = { notation: c.notation };
  if (c.average !== undefined) request.average = c.average;
  if (c.defaults) request.defaults = c.defaults;
  if ('raw' in c.random) {
    (request as { random?: unknown }).random = c.random.raw;
  } else {
    draws = [];
    request.random = wrap ? counting(c.random.factory(), draws) : c.random.factory();
  }
  const { resolve, table, symbolName } = c;
  if (resolve) {
    request.resolve = wrap
      ? (name) => {
          loaderCalls.push(`resolve:${name}`);
          return resolve(name);
        }
      : resolve;
  }
  if (table) {
    request.table = wrap
      ? (target) => {
          loaderCalls.push(`table:${target}`);
          const source = table(target);
          if (source === undefined || 'error' in source) return source;
          return {
            pick(random, column) {
              loaderCalls.push(`pick:${column}`);
              return source.pick(random, column);
            },
          };
        }
      : table;
  }
  if (symbolName) request.symbolName = symbolName;
  return { request, draws, loaderCalls };
}

/** The registries of 0.1.1: the functions given and no other, and the modifiers given with the ones of the notation, of which the adapter only looks at the names. */
export function addRegistries(c: Case, request: RollRequest): void {
  if (c.functions) request.functions = registryFor(c.functions, () => new Map(c.functions!));
  if (c.modifiers) request.modifiers = registryFor(c.modifiers, () => new Map([...(roll20.modifierNames ?? []).map((name) => [name, {} as DiceModifier] as const), ...c.modifiers!]));
}

/** A recorded answer, with the numbers that the source of the case gives again. */
function recordedSide(c: Case, { fields, draws, loaderCalls }: Recorded): Side {
  if (draws === null || 'raw' in c.random) return { fields, draws: null, loaderCalls };
  const numbers: Draws = [];
  const next = counting(c.random.factory(), numbers);
  for (let i = 0; i < draws; i++) {
    try {
      next();
    } catch {
      // A source that fails: it is in the list.
    }
  }
  return { fields, draws: numbers, loaderCalls };
}

async function observe(c: Case, run: (formula: string, request: RollRequest) => unknown): Promise<Side> {
  const built = build(c, true);
  addRegistries(c, built.request);
  let fields: Record<string, unknown>;
  try {
    fields = fieldsOf(await run(c.formula, built.request));
  } catch (e) {
    if (e instanceof Inexpressible) throw e;
    fields = exceptionFields(e);
  }
  return { fields, draws: built.draws, loaderCalls: built.loaderCalls };
}

// Deep equality ----------------------------------------------------------------

/**
 * The answers were recorded on one computer. A power gives another last digit on another system (JavaScript lets it), so
 * two numbers with that small a difference are the same answer. Whole numbers that a double holds exactly have no such excuse.
 */
function sameNumber(a: number, b: number): boolean {
  if (Object.is(a, b)) return true;
  if (!Number.isFinite(a) || !Number.isFinite(b) || (Number.isSafeInteger(a) && Number.isSafeInteger(b))) return false;
  return Math.abs(a - b) <= 2 ** -46 * Math.max(Math.abs(a), Math.abs(b));
}

export function same(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return sameNumber(a, b);
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a).filter((k) => (a as Record<string, unknown>)[k] !== undefined);
  const kb = Object.keys(b).filter((k) => (b as Record<string, unknown>)[k] !== undefined);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

// Intended differences (A8) -----------------------------------------------------

export interface Entry {
  id: string;
  phase: number;
  match: {
    notation?: string;
    api?: Api;
    variant?: string;
    minLength?: number;
    formulaRegex?: string;
    slice?: string | string[];
    source?: string;
    tags?: string[];
  };
  expect: Record<string, { legacy: unknown; current: unknown }>;
  matches?: { min: number; max: number } | Record<string, { min: number; max: number }>;
  reason: string;
  changelog: string;
}

const ENTRY_KEYS = ['id', 'phase', 'match', 'expect', 'matches', 'reason', 'changelog'];
const MATCH_KEYS = ['notation', 'api', 'variant', 'minLength', 'formulaRegex', 'slice', 'source', 'tags'];
const EXPECT_KEYS = ['roll', 'check', 'roll.value', 'roll.breakdown', 'roll.highlight', 'roll.notes', 'roll.average', 'roll.error', 'check.end', 'check.error', 'draws', 'loaderCalls'];

/** Loads `intended-differences.json`. */
export function loadEntries(): Entry[] {
  return JSON.parse(readFileSync(new URL('./intended-differences.json', import.meta.url), 'utf8')) as Entry[];
}

/** Checks the schema of the entries. Anything unknown fails, with its name. */
export function validateEntries(entries: readonly Entry[]): void {
  const ids = new Set<string>();
  for (const entry of entries) {
    for (const key of Object.keys(entry)) if (!ENTRY_KEYS.includes(key)) throw new Error(`intended-differences: unknown key "${key}" in ${entry.id}`);
    for (const key of ['id', 'phase', 'match', 'expect', 'reason', 'changelog'] as const) {
      if (entry[key] === undefined || entry[key] === '') throw new Error(`intended-differences: ${entry.id ?? '?'} has no "${key}"`);
    }
    if (ids.has(entry.id)) throw new Error(`intended-differences: the id ${entry.id} is used twice`);
    ids.add(entry.id);
    for (const key of Object.keys(entry.match)) if (!MATCH_KEYS.includes(key)) throw new Error(`intended-differences: unknown key "match.${key}" in ${entry.id}`);
    if (entry.match.slice === undefined) throw new Error(`intended-differences: ${entry.id} has no "match.slice"`);
    for (const key of Object.keys(entry.expect)) if (!EXPECT_KEYS.includes(key)) throw new Error(`intended-differences: unknown key "expect.${key}" in ${entry.id}`);
    for (const [key, value] of Object.entries(entry.expect)) {
      if (!('legacy' in value) || !('current' in value)) throw new Error(`intended-differences: expect.${key} of ${entry.id} needs "legacy" and "current"`);
    }
  }
}

const slicesOf = (entry: Entry): string[] => (Array.isArray(entry.match.slice) ? entry.match.slice : [entry.match.slice as string]);

/** Which API does an entry speak about? */
function governs(entry: Entry, api: Api): boolean {
  if (entry.match.api && entry.match.api !== api) return false;
  const keys = Object.keys(entry.expect);
  const specific = keys.filter((k) => k === 'roll' || k === 'check' || k.startsWith('roll.') || k.startsWith('check.'));
  if (specific.length === 0) return true;
  return specific.some((k) => k === api || k.startsWith(`${api}.`));
}

function matches(entry: Entry, c: Case, variant: string): boolean {
  const m = entry.match;
  if (!slicesOf(entry).includes(c.slice)) return false;
  if (m.notation !== undefined && m.notation !== c.notation) return false;
  if (m.variant !== undefined && m.variant !== variant) return false;
  if (m.minLength !== undefined && c.formula.length < m.minLength) return false;
  if (m.formulaRegex !== undefined && !new RegExp(m.formulaRegex).test(c.formula)) return false;
  if (m.source !== undefined && m.source !== c.source) return false;
  if (m.tags !== undefined && !m.tags.every((t) => c.tags?.includes(t))) return false;
  return true;
}

/** Does `side` have the shape that an entry declares for it? Returns the text of the problem, or null. */
function shapeProblem(declared: unknown, side: Side): string | null {
  if (declared === '*') return null;
  const d = declared as { outcome?: unknown; error?: { code: string; vars?: unknown }; exception?: { name: string; message?: string | { includes: string } } };
  const f = side.fields;
  if (d.outcome !== undefined) return 'error' in f || 'exception' in f ? 'it did not roll' : null;
  if (d.error) {
    const e = f.error as { code: string; vars: unknown } | undefined;
    if (!e) return 'it has no message';
    if (e.code !== d.error.code) return `its message is ${e.code}`;
    if (d.error.vars !== undefined && !same(e.vars, d.error.vars)) return `its message has other values: ${JSON.stringify(e.vars)}`;
    return null;
  }
  if (d.exception) {
    const x = f.exception as { name: string; message: string } | undefined;
    if (!x) return 'it did not throw';
    if (x.name !== d.exception.name) return `it threw ${x.name}`;
    const want = d.exception.message;
    if (typeof want === 'string' && x.message !== want) return `its text is ${JSON.stringify(x.message)}`;
    if (typeof want === 'object' && !x.message.includes(want.includes)) return `its text is ${JSON.stringify(x.message)}`;
    return null;
  }
  return 'its shape is not known';
}

// The run ----------------------------------------------------------------------

export interface Difference {
  caseId: string;
  slice: string;
  formula: string;
  notation: string;
  average?: boolean;
  variant: string;
  api: Api;
  field: string;
  legacy: unknown;
  current: unknown;
}

export interface Report {
  cases: number;
  runs: number;
  differences: Difference[];
  /** Problems with the entries (unknown key, two entries on a case, wrong shape, dead entry). */
  problems: string[];
  /** What the adapter could not say, by variant and reason. */
  inexpressible: Record<string, number>;
  /** How many cases each entry covered. */
  coverage: Record<string, number>;
}

export interface Options {
  adapter: Adapter;
  /** The entries to apply; `intended-differences.json` when absent. */
  entries?: readonly Entry[];
  /** A run of the fuzz has no dead-entry rule and no `matches`. */
  fuzz?: boolean;
}

const FIELDS_OF_API: Record<Api, string[]> = {
  roll: ['value', 'breakdown', 'highlight', 'notes', 'average', 'error', 'exception'],
  check: ['end', 'error', 'exception'],
};

function compareSides(api: Api, l: Side, c: Side, freed: Set<string>, variant: Variant | null): { field: string; legacy: unknown; current: unknown }[] {
  const out: { field: string; legacy: unknown; current: unknown }[] = [];
  const whole = freed.has('*');
  if (whole) return out;
  const keys = new Set([...Object.keys(l.fields), ...Object.keys(c.fields)]);
  for (const key of FIELDS_OF_API[api]) keys.add(key);
  for (const key of keys) {
    if (freed.has(key)) continue;
    if (!same(wordless(l.fields[key]), wordless(c.fields[key]))) out.push({ field: key, legacy: l.fields[key], current: c.fields[key] });
  }
  if (c.extra && c.extra.drawsLength !== c.extra.expected) out.push({ field: 'extra.drawsLength', legacy: c.extra.expected, current: c.extra.drawsLength });
  if (!freed.has('draws') && !same(l.draws, c.draws)) out.push({ field: 'draws', legacy: l.draws, current: c.draws });
  if (!freed.has('loaderCalls') && variant?.comparesLoaderCalls !== false && !same(l.loaderCalls, c.loaderCalls)) {
    out.push({ field: 'loaderCalls', legacy: l.loaderCalls, current: c.loaderCalls });
  }
  return out;
}

/**
 * A message of an error without its English text: the words are the engine's, and may change in a minor version, so what is
 * compared is the code and the values (decision DR13). A value can be a message too, as in `savedFormula`.
 */
function wordless(value: unknown): unknown {
  if (typeof value !== 'object' || value === null || !('code' in value && 'vars' in value)) return value;
  const { vars, ...rest } = value as Record<string, unknown>;
  return { ...rest, text: undefined, vars: vars && Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, wordless(v)])) };
}

/** The parts an entry frees on `api`. */
function freedBy(entry: Entry, api: Api): Set<string> {
  const freed = new Set<string>();
  for (const key of Object.keys(entry.expect)) {
    if (key === api) freed.add('*');
    else if (key.startsWith(`${api}.`)) freed.add(key.slice(api.length + 1));
    else if (key === 'draws' || key === 'loaderCalls') freed.add(key);
  }
  return freed;
}

function inRange(n: number, range: { min: number; max: number }): boolean {
  return n >= range.min && n <= range.max;
}

/** Runs the cases through the adapter and gathers every difference from the recorded answers. */
export async function compareCases(cases: readonly Case[], options: Options): Promise<Report> {
  const { adapter } = options;
  const entries = options.entries ?? loadEntries();
  validateEntries(entries);
  const present = new Set(cases.map((c) => c.slice));
  const live = entries.filter((e) => slicesOf(e).some((s) => present.has(s)));

  const report: Report = { cases: cases.length, runs: 0, differences: [], problems: [], inexpressible: {}, coverage: {} };
  const covered = new Map<string, Map<string, Set<string>>>(); // entry -> slice -> case ids
  for (const entry of entries) {
    report.coverage[entry.id] = 0;
    covered.set(entry.id, new Map());
  }

  const settle = (c: Case, variantName: string, api: Api, l: Side, cur: Side, variant: Variant | null): void => {
    const hit = live.filter((e) => governs(e, api) && matches(e, c, variantName));
    let freed = new Set<string>();
    if (hit.length > 1) {
      report.problems.push(`Two entries recognize the case ${c.id} (${api}, ${variantName}): ${hit.map((e) => e.id).join(' and ')}.`);
    } else if (hit.length === 1) {
      const [entry] = hit;
      const slices = covered.get(entry.id)!;
      if (!slices.has(c.slice)) slices.set(c.slice, new Set());
      slices.get(c.slice)!.add(c.id);
      freed = freedBy(entry, api);
      for (const [key, value] of Object.entries(entry.expect)) {
        if (!(key === api || key.startsWith(`${api}.`) || key === 'draws' || key === 'loaderCalls')) continue;
        for (const [which, side] of [['legacy', l], ['current', cur]] as const) {
          const declared = (value as Record<string, unknown>)[which];
          let problem: string | null = null;
          if (key === api) problem = shapeProblem(declared, side);
          else if (declared !== '*') {
            const found = key === 'draws' ? side.draws : key === 'loaderCalls' ? side.loaderCalls : side.fields[key.slice(api.length + 1)];
            if (!same(found, declared)) problem = `its value is ${JSON.stringify(found)}`;
          }
          if (problem) report.problems.push(`The entry ${entry.id} recognizes ${c.id} (${api}, ${variantName}), but on the ${which} side ${problem}.`);
        }
      }
    }
    for (const d of compareSides(api, l, cur, freed, variant)) {
      report.differences.push({ caseId: c.id, slice: c.slice, formula: c.formula, notation: c.notation, average: c.average, variant: variantName, api, ...d });
    }
  };

  for (const c of cases) {
    const recorded = recordedCase(c.id);
    // check
    const checked = recordedSide(c, recorded.check);
    try {
      const built = build(c, true);
      addRegistries(c, built.request);
      let fields: Record<string, unknown>;
      try {
        fields = fieldsOf(adapter.facade.check(c.formula, built.request));
      } catch (e) {
        if (e instanceof Inexpressible) throw e;
        fields = exceptionFields(e);
      }
      settle(c, 'facade', 'check', checked, { fields, draws: built.draws, loaderCalls: built.loaderCalls }, null);
      report.runs++;
    } catch (e) {
      if (!(e instanceof Inexpressible)) throw e;
      report.inexpressible[`facade: ${e.message}`] = (report.inexpressible[`facade: ${e.message}`] ?? 0) + 1;
    }
    // roll
    const rolled = recordedSide(c, recorded.roll);
    for (const variant of adapter.variants) {
      try {
        const cur = await observe(c, (f, r) => variant.run(f, r));
        if (variant.extra && !('raw' in c.random)) {
          const copy = build(c, false);
          addRegistries(c, copy.request);
          const fresh: Draws = [];
          copy.request.random = counting(c.random.factory(), fresh);
          let extra: Record<string, unknown> | null = null;
          try {
            extra = await variant.extra(c.formula, copy.request);
          } catch (e) {
            if (e instanceof Inexpressible) throw e;
            // A failing roll has no draws to compare.
          }
          for (const key of Object.keys(extra ?? {})) if (key !== 'drawsLength') throw new Error(`The variant ${variant.name} gave the unknown extra "${key}".`);
          if (extra && 'drawsLength' in extra) cur.extra = { drawsLength: extra.drawsLength, expected: fresh.length };
        }
        settle(c, variant.name, 'roll', rolled, cur, variant);
        report.runs++;
      } catch (e) {
        if (!(e instanceof Inexpressible)) throw e;
        const key = `${variant.name}: ${e.message}`;
        report.inexpressible[key] = (report.inexpressible[key] ?? 0) + 1;
      }
    }
  }

  // Coverage, and the rule of the dead entry.
  for (const entry of entries) {
    const slices = covered.get(entry.id)!;
    let total = 0;
    for (const ids of slices.values()) total += ids.size;
    report.coverage[entry.id] = total;
    if (options.fuzz || !live.includes(entry)) continue;
    if (entry.matches === undefined) {
      if (total === 0) report.problems.push(`The entry ${entry.id} is dead: it covers no case.`);
      continue;
    }
    if ('min' in entry.matches && typeof entry.matches.min === 'number') {
      if (!inRange(total, entry.matches as { min: number; max: number })) report.problems.push(`The entry ${entry.id} covers ${total} cases, outside ${JSON.stringify(entry.matches)}.`);
    } else {
      for (const [slice, range] of Object.entries(entry.matches as Record<string, { min: number; max: number }>)) {
        if (!present.has(slice)) continue;
        const n = slices.get(slice)?.size ?? 0;
        if (!inRange(n, range)) report.problems.push(`The entry ${entry.id} covers ${n} cases of ${slice}, outside ${JSON.stringify(range)}.`);
      }
    }
  }
  return report;
}

/** The text of a report: the first `limit` differences and every problem. Empty when all is well. */
export function describe(report: Report, limit = 20): string {
  const lines: string[] = [...report.problems];
  for (const d of report.differences.slice(0, limit)) {
    lines.push(`${d.slice} | ${d.notation}${d.average ? ' average' : ''} | ${JSON.stringify(d.formula)} | ${d.caseId} | ${d.variant}/${d.api} | ${d.field}: legacy ${JSON.stringify(d.legacy)} but current ${JSON.stringify(d.current)}`);
  }
  if (report.differences.length > limit) lines.push(`... and ${report.differences.length - limit} more differences (${report.differences.length} in all).`);
  return lines.join('\n');
}

/** Throws when the report has a difference or a problem. */
export function assertClean(report: Report): void {
  const text = describe(report);
  if (text) throw new Error(`The parity net found differences:\n${text}`);
}
