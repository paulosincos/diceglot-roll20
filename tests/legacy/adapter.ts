/**
 * The only file of the parity net that knows the current API. A phase that
 * changes the API changes this file, in the same commit, and nothing else of
 * the net.
 *
 * Rules of the adapter:
 * - It only renames and reorganizes fields. No deviation may depend on a value
 *   (nothing like `if (code === 'tooLong')`).
 * - What the current API cannot say anymore throws `Inexpressible`. The
 *   comparer counts those cases apart, and each kind becomes a "removed" line
 *   of the feature inventory.
 * - From phase 2 on, it builds a new engine for each request, so a forgotten
 *   `configure` cannot leak from one case to the next.
 */
import * as api from 'diceglot';
import { isNarrative, narrative } from 'diceglot-narrative';
import { findLinks, isInlineRoll, reviewFormula, roll20 } from '../../src/index.ts';
import { createRegistry } from '../engine.ts';
import { Inexpressible } from './compare.ts';
import type { CheckResult, DiceMessage, Defaults, Link, Review, RollRequest, RollResult } from './types-0.1.1.ts';

export { Inexpressible };

export type { Defaults, DiceMessage, Highlight, Notation, Outcome, RollRequest, RollResult } from './types-0.1.1.ts';

/**
 * The engine the net is testing: the exports of the package, and `createRegistry`, which the package does not export anymore
 * (the frozen canary test still builds a registry with it). It is not called `engine`, so it is not mixed with the `DiceEngine` class.
 */
export const current = { ...api, findLinks, isInlineRoll, isNarrative, reviewFormula, createRegistry };

/** One way of rolling on the current engine. It gives the result in the shape of 0.1.1. */
export interface Variant {
  name: string;
  run(formula: string, request: RollRequest): RollResult | Promise<RollResult>;
  /** What this variant knows besides the result. It is given a copy of the request, with a new source of the case. */
  extra?(formula: string, request: RollRequest): Record<string, unknown> | Promise<Record<string, unknown>>;
  /** False when the variant calls the loaders in another order on purpose (the preload of `rollAsync`). True by default. */
  comparesLoaderCalls?: boolean;
}

/** What the comparer needs from an adapter. */
export interface Adapter {
  current: unknown;
  facade: Facade;
  variants: Variant[];
  pure: Pure;
}

/** The API in the shape of 0.1.1, for the parity tests. */
export interface Facade {
  roll(formula: string, request: RollRequest): RollResult;
  rollFormula(formula: string, request: RollRequest): import('./types-0.1.1.ts').Outcome;
  check(formula: string, request: RollRequest): CheckResult;
  message(code: string, vars?: Record<string, unknown>): DiceMessage;
  DiceError: new (detail: DiceMessage | string) => Error & { detail: DiceMessage };
}

/** The exports that do not roll, in the shape of 0.1.1. */
export interface Pure {
  findLinks(text: string, request?: Pick<RollRequest, 'functions' | 'modifiers'>): Link[];
  isInlineRoll(inside: string, request?: Pick<RollRequest, 'functions' | 'modifiers'>): boolean;
  reviewFormula(formula: string, defaults?: Defaults): Review;
  isNarrative(formula: string): boolean;
  isName(name: string): boolean;
  formatNumber(n: number): string;
  message(code: string, vars?: Record<string, unknown>): DiceMessage;
}

const hasApply = (modifier: unknown): boolean => typeof modifier === 'object' && modifier !== null && 'apply' in modifier;

/** A default of the Dice Roller notation that the current configuration accepts. */
const goodDefault = (value: unknown): boolean => value === undefined || (typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 1_000_000_000);

/** `defaults` of 0.1.1 as the ones of the notation of Dice Roller. A value that was quietly the usual one is an error now, so it cannot be said. */
function defaultsOf(defaults: Defaults | undefined): api.DicerollerDefaults | undefined {
  if (defaults === undefined) return undefined;
  if (!goodDefault(defaults.count) || !goodDefault(defaults.faces)) throw new Inexpressible('defaults that are not a whole number from 1 up: the configuration throws a RangeError');
  return defaults as api.DicerollerDefaults;
}

/** The modifiers of 0.1.1 as `modifiers.add`: only the external ones. A registry without a modifier of the notation cannot be said. */
function modifiersOf(registry: NonNullable<RollRequest['modifiers']>): api.ModifiersConfig {
  const add: Record<string, api.DiceModifier> = {};
  for (const [name, modifier] of registry) if (hasApply(modifier)) add[name] = modifier as unknown as api.DiceModifier;
  for (const name of roll20.modifierNames ?? []) {
    if (!registry.has(name)) throw new Inexpressible(`a registry of modifiers without "${name}", a modifier of the notation`);
  }
  return { add };
}

/** The notation of the plugin Dice Roller, as 0.1.1 called it and as the package calls it now (D65). The frozen files keep the old name. */
const OLD_NAME = 'diceroller';
const NEW_NAME = 'obsidiandiceroller';

/** A notation of 0.1.1 with its name of today. */
export const currentNotation = (notation: string): string => (notation === OLD_NAME ? NEW_NAME : notation);

/** The notations of 0.1.1, which had them all with no import. */
const NOTATIONS = [roll20, api.obsidiandiceroller, narrative];

/** What a `resolve` of 0.1.1 gave, with the name of today in the notation of a saved formula. Anything else goes as it is. */
function currentSaved(saved: unknown): unknown {
  return typeof saved === 'object' && saved !== null && (saved as { notation?: unknown }).notation === OLD_NAME ? { ...saved, notation: NEW_NAME } : saved;
}

/** A `resolve` of 0.1.1 as the package takes it now. */
export function currentResolve(resolve: unknown): api.RollOptions['resolve'] {
  if (typeof resolve !== 'function') return resolve as api.RollOptions['resolve'];
  return ((...args: unknown[]) => currentSaved((resolve as (...args: unknown[]) => unknown)(...args))) as api.RollOptions['resolve'];
}

/** What a `table` of 0.1.1 gave, with the name of today in the notation of a cell that is a formula. Anything else goes as it is. */
function currentTable(found: unknown): unknown {
  const pick = typeof found === 'object' && found !== null ? (found as { pick?: unknown }).pick : undefined;
  if (typeof pick !== 'function') return found;
  return {
    pick: (...args: unknown[]) => {
      const cell: unknown = pick.apply(found, args);
      return typeof cell === 'object' && cell !== null && 'formula' in cell ? { ...cell, formula: currentSaved(cell.formula) } : cell;
    },
  };
}

/** A `table` of 0.1.1 as the package takes it now. */
export function currentTables(table: unknown): api.RollOptions['table'] {
  if (typeof table !== 'function') return table as api.RollOptions['table'];
  return ((...args: unknown[]) => currentTable((table as (...args: unknown[]) => unknown)(...args))) as api.RollOptions['table'];
}

/** The request of 0.1.1 as the options of the current API. It only renames and reorganizes. */
function optionsOf(request: RollRequest): api.RollOptions {
  const options: api.RollOptions = {
    notation: request.notation === undefined ? undefined : currentNotation(request.notation),
    average: request.average,
    random: request.random as api.RollOptions['random'],
    resolve: currentResolve(request.resolve),
    table: currentTables(request.table),
    symbolName: request.symbolName,
  };
  // In 0.1.1 the registry of the request took the place of the one of the package.
  if (request.functions) options.functions = { builtIns: false, add: Object.fromEntries(request.functions) as Record<string, api.RollFunction> };
  if (request.modifiers) options.modifiers = modifiersOf(request.modifiers);
  return options;
}

/** One engine for each request, so nothing leaks from one case to the next. */
const engineFor = (request: RollRequest): api.DiceEngine => engineWith(request, optionsOf(request));

function engineWith(request: RollRequest, options: api.RollOptions): api.DiceEngine {
  const defaults = defaultsOf(request.defaults);
  const engine = api.createEngine({ notation: NOTATIONS });
  return (defaults ? engine.with({ notation: [roll20, api.obsidiandiceroller.with(defaults)] }) : engine).with(options);
}

/** The request of 0.1.1 with loaders that answer with a Promise, as `rollAsync` takes them: the same answers, a turn later. */
function asyncOptionsOf(request: RollRequest): api.RollOptions {
  const options = optionsOf(request);
  const { resolve, table } = request;
  if (resolve) options.resolve = (name) => Promise.resolve(currentSaved(resolve(name))) as ReturnType<NonNullable<api.RollOptions['resolve']>>;
  if (table) options.table = (target) => Promise.resolve(currentTable(table(target))) as ReturnType<NonNullable<api.RollOptions['table']>>;
  return options;
}

function linkOptions(request: Pick<RollRequest, 'functions' | 'modifiers'> | undefined): api.ReadOptions {
  const { functions, modifiers } = request ? optionsOf({ notation: 'roll20', ...request }) : {};
  return { functions, modifiers };
}

/** The result of 0.1.1 from the one of today: the same five fields, with no `ok`, no `notation` and no shortcut. */
function legacyOutcome(outcome: api.Outcome): import('./types-0.1.1.ts').Outcome {
  const { value, breakdown, highlight, notes, average } = outcome;
  return { value, breakdown, highlight, notes, average } as unknown as import('./types-0.1.1.ts').Outcome;
}

/** A failure of today as it was in 0.1.1: without `ok` and `notation`. */
function legacyFailure(failure: api.Failure): { error: DiceMessage; otherNotation?: string } {
  const old: { error: DiceMessage; otherNotation?: string } = { error: failure.error as unknown as DiceMessage };
  if (failure.otherNotation !== undefined) old.otherNotation = failure.otherNotation === NEW_NAME ? OLD_NAME : failure.otherNotation;
  return old;
}

export const facade: Facade = {
  roll: (formula, request) => {
    const result = engineFor(request).tryRoll(formula);
    return (result.ok ? { outcome: legacyOutcome(result) } : legacyFailure(result)) as unknown as RollResult;
  },
  rollFormula: (formula, request) => legacyOutcome(engineFor(request).roll(formula)),
  check: (formula, request) => {
    const result = engineFor(request).check(formula);
    return (result.ok ? { ok: true, end: result.end } : legacyFailure(result)) as unknown as CheckResult;
  },
  message: (code, vars) => (api.message as (code: string, vars?: Record<string, unknown>) => DiceMessage)(code, vars),
  DiceError: api.DiceError as unknown as Facade['DiceError'],
};

export const variants: Variant[] = [
  {
    name: 'roll',
    run: (formula, request) => facade.roll(formula, request),
    // The comparer checks that the draws of the result are as many as the numbers the source counted.
    extra: (formula, request) => {
      const result = engineFor(request).tryRoll(formula);
      // A failing roll has no draws to compare.
      if (!result.ok) throw new Error('This roll failed.');
      return { drawsLength: result.draws.length };
    },
  },
];

// `rollAsync` calls the loaders in another order and asks for more names than the roll needs (the preload), so the
// list of calls is not compared. What the roll gives, and the numbers it takes, must be the ones of the engine of 0.1.1.
variants.push({
  name: 'rollAsync',
  comparesLoaderCalls: false,
  run: async (formula, request) => {
    const result = await engineWith(request, asyncOptionsOf(request)).tryRollAsync(formula);
    return (result.ok ? { outcome: legacyOutcome(result) } : legacyFailure(result)) as unknown as RollResult;
  },
  extra: async (formula, request) => {
    const result = await engineWith(request, asyncOptionsOf(request)).tryRollAsync(formula);
    // A failing roll has no draws to compare.
    if (!result.ok) throw new Error('This roll failed.');
    return { drawsLength: result.draws.length };
  },
});

export const pure: Pure = {
  findLinks: (text, request) => findLinks(text, linkOptions(request)) as unknown as Link[],
  isInlineRoll: (inside, request) => isInlineRoll(inside, linkOptions(request)),
  reviewFormula: (formula, defaults) => reviewFormula(formula, { defaults: defaultsOf(defaults) }) as unknown as Review,
  isNarrative,
  isName: api.isName,
  formatNumber: api.formatNumber,
  message: facade.message,
};

/** The adapter as the comparer takes it. */
export const adapter: Adapter = { current, facade, variants, pure };
