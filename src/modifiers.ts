/**
 * The modifiers of the Roll20 notation, such as `kh`, `r` or `s`. Each one
 * says what it reads after its name and fills in the parts of a die or a
 * group; the parser does the reading, so it never asks for a name. The ones of
 * the program are read in the same way.
 */
import type { DiceModifier, Comparison, Explode, Reroll, StepInput, Target } from 'diceglot';

export type Modifier = BuiltInModifier | DiceModifier;

export const isExternal = (modifier: Modifier): modifier is DiceModifier => 'apply' in modifier;

/** A comparison as it is written: `>=`, `<=`, `>`, `<` and `=`. */
export type WrittenComparison = '>=' | '<=' | '>' | '<' | '=';

/** Only one modifier of each class can be on a die: explosion, success, sort, and `m`/`mt`. */
export type ModifierClass = 'explode' | 'success' | 'sort' | 'match';

/** What a built-in modifier reads after its name. */
export interface BuiltInArg {
  /** The number written after the name, or null. */
  number: number | null;
  /** The target written after the name, or null. */
  target: Target | null;
}

/** The modifiers of the notation. They fill in the parts of a die or of a group. */
export interface BuiltInModifier {
  takes: 'nothing' | 'number' | 'target' | 'numberAndTarget';
  /** A missing number or target is an error. */
  required: boolean;
  /** The target may come without a comparison: `r1`, `cs20`, `f1`. Without it, the comparison is needed: in `m3>4`, the 3 is the number. */
  bare: boolean;
  /** It is also valid after a group. */
  groups: boolean;
  /** The name is itself a comparison, such as `>`: a symbol that reads a target. */
  comparison?: WrittenComparison;
  once?: ModifierClass;
  /** It is only valid after a success (`f`). */
  after?: 'success';
  /** Two modifiers can fill in the same part: `>4` and `f1` make one count. */
  build(parts: DiceParts, arg: BuiltInArg): void;
}

/** What the modifiers of a die or a group add up. The parser puts them in order at the end. */
export interface DiceParts {
  draw: { explode: Explode | null; rerolls: Reroll[] };
  critical: { successes: Target[]; failures: Target[] };
  keep: StepInput[];
  drop: StepInput[];
  custom: StepInput[];
  successes: Target[];
  failures: Target[];
  match: StepInput | null;
  sort: StepInput | null;
}

/** The comparisons, longest first. */
export const COMPARISONS: WrittenComparison[] = ['>=', '<=', '>', '<', '='];

/** In Roll20, `>` and `<` include the target. */
export const OPS: Record<WrittenComparison, Comparison> = { '>=': '>=', '<=': '<=', '>': '>=', '<': '<=', '=': '=' };

/** The targets of a modifier that may have one. */
const targetsOf = ({ target }: BuiltInArg): Target[] => (target ? [target] : []);

/** The target of a modifier that is not read without one. */
function required(arg: BuiltInArg): Target {
  if (!arg.target) throw new Error('A required target is missing.');
  return arg.target;
}

const explode = (how: 'merge' | 'penetrate' | null): BuiltInModifier => ({
  takes: 'target',
  required: false,
  bare: true,
  groups: false,
  once: 'explode',
  build: (parts, arg) => {
    parts.draw.explode = { merge: how === 'merge', penetrate: how === 'penetrate', times: Infinity, targets: targetsOf(arg) };
  },
});

const reroll = (once: boolean): BuiltInModifier => ({
  takes: 'target',
  required: false,
  bare: true,
  groups: false,
  build: (parts, arg) => {
    parts.draw.rerolls.push({ times: once ? 1 : Infinity, targets: targetsOf(arg) });
  },
});

const critical = (kind: 'successes' | 'failures'): BuiltInModifier => ({
  takes: 'target',
  required: true,
  bare: true,
  groups: false,
  build: (parts, arg) => {
    parts.critical[kind].push(required(arg));
  },
});

const sort = (order: 'asc' | 'desc'): BuiltInModifier => ({
  takes: 'nothing',
  required: false,
  bare: false,
  groups: false,
  once: 'sort',
  build: (parts) => {
    parts.sort = { type: 'sort', order };
  },
});

const match = (gives: 'sum' | 'matches'): BuiltInModifier => ({
  takes: 'numberAndTarget',
  required: false,
  bare: false,
  groups: false,
  once: 'match',
  build: (parts, arg) => {
    parts.match = { type: 'match', gives, count: arg.number ?? 2, target: arg.target };
  },
});

const keep = (which: 'high' | 'low'): BuiltInModifier => ({
  takes: 'number',
  required: false,
  bare: false,
  groups: true,
  build: (parts, arg) => {
    parts.keep.push({ type: 'keep', which, count: arg.number ?? 1, ties: 'first', skipLone: false });
  },
});

const drop = (which: 'high' | 'low'): BuiltInModifier => ({
  takes: 'number',
  required: false,
  bare: false,
  groups: true,
  build: (parts, arg) => {
    parts.drop.push({ type: 'drop', which, count: arg.number ?? 1, ties: 'first', skipLone: false });
  },
});

/** A success, such as `>4`: the name is the comparison, and the target is what comes after it. */
const success = (comparison: WrittenComparison): BuiltInModifier => ({
  takes: 'target',
  required: true,
  bare: true,
  groups: true,
  comparison,
  once: 'success',
  build: (parts, arg) => {
    parts.successes.push(required(arg));
  },
});

/** A failure, such as `f1`, after a success. */
const failure: BuiltInModifier = {
  takes: 'target',
  required: true,
  bare: true,
  groups: true,
  after: 'success',
  build: (parts, arg) => {
    parts.failures.push(required(arg));
  },
};

export const ROLL20_MODIFIERS: [string, BuiltInModifier][] = [
  ['!!', explode('merge')],
  ['!p', explode('penetrate')],
  ['!', explode(null)],
  ['ro', reroll(true)],
  ['r', reroll(false)],
  ['cs', critical('successes')],
  ['cf', critical('failures')],
  ['sa', sort('asc')],
  ['sd', sort('desc')],
  ['s', sort('asc')],
  ['mt', match('matches')],
  ['m', match('sum')],
  ['kh', keep('high')],
  ['kl', keep('low')],
  ['k', keep('high')],
  ['dh', drop('high')],
  ['dl', drop('low')],
  ['d', drop('low')],
  ['f', failure],
  ...COMPARISONS.map((comparison): [string, BuiltInModifier] => [comparison, success(comparison)]),
];

/** The modifiers of the program. */
type Externals = ReadonlyMap<string, DiceModifier>;

/** What the parser needs to find a modifier, put in order once. */
export interface Lookup {
  /** The ones of the notation that a die can have, and the ones that a group can have, longest name first. */
  die: [string, BuiltInModifier][];
  group: [string, BuiltInModifier][];
  /** The external ones, longest name first. */
  external: [string, DiceModifier][];
}

const lookups = /* @__PURE__ */ new WeakMap<Externals, Lookup>();

const longestFirst = <T>(a: [string, T], b: [string, T]): number => b[0].length - a[0].length;

const OF_DIE = /* @__PURE__ */ [...ROLL20_MODIFIERS].sort(longestFirst);
const OF_GROUP = /* @__PURE__ */ OF_DIE.filter(([, modifier]) => modifier.groups);

export function lookupOf(registry: Externals): Lookup {
  let lookup = lookups.get(registry);
  if (!lookup) {
    lookup = { die: OF_DIE, group: OF_GROUP, external: [...registry].sort(longestFirst) };
    lookups.set(registry, lookup);
  }
  return lookup;
}
