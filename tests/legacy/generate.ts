/**
 * The fuzz of the parity net (A6): it makes formulas with one grammar for each
 * notation, and rolls each one with the random numbers of its recorded answer.
 * A frozen file: with another generator, the answers would be of other formulas.
 *
 * Why one grammar for each notation: a single one gave 43 % of valid formulas
 * in Roll20, 37 % in the Dice Roller and 11 % in the narrative notation.
 *
 * The alphabets below are copied from the tables of the code at the reference
 * commit. `tests/legacy-alphabet.test.ts` (not frozen) imports those tables
 * from `src` and fails when a key is missing here, so a phase that adds a
 * modifier or a function has to add it to the fuzz too.
 */
import { facade } from './adapter.ts';
import type { Adapter } from './adapter.ts';
import { compareCases } from './compare.ts';
import type { Case, Report } from './compare.ts';
import { mulberry32, SEEDS } from './prng.ts';
import { recorder } from './recorder.ts';
import { fixtureNames } from './resources.ts';
import type { Notation, Resolved, RollRequest } from './types-0.1.1.ts';

export type FuzzNotation = 'roll20' | 'diceroller' | 'narrative';
export const FUZZ_NOTATIONS: readonly FuzzNotation[] = ['roll20', 'diceroller', 'narrative'];

// The alphabets ----------------------------------------------------------------------

/** The modifiers of the Roll20 notation, as the keys of `ROLL20_MODIFIERS`. */
export const ROLL20_MODIFIER_TOKENS = ['!!', '!p', '!', 'ro', 'r', 'cs', 'cf', 'sa', 'sd', 's', 'mt', 'm', 'kh', 'kl', 'k', 'dh', 'dl', 'd', 'f', '>=', '<=', '>', '<', '='];
/** The functions of the package, as the keys of `BUILT_IN`. */
export const FUNCTION_TOKENS = ['floor', 'ceil', 'round', 'abs', 'max', 'min', 'each', 'repeat', 'wild'];
/** The comparisons of the Dice Roller (`condition` in its parser). */
export const COMPARATOR_TOKENS = ['>=', '=>', '<=', '=<', '!=', '=!', '=-', '-=', '>', '<', '='];
/** The modifiers of the Dice Roller. */
export const DICEROLLER_MODIFIER_TOKENS = ['k', 'kh', 'kl', 'dh', 'dl', '!', '!!', '!i', 'r', 'ri', 's', 'sa', 'sd', 'u'];
/** The words and letters of the narrative dice, and `d` (a die after another one). */
export const NARRATIVE_TOKENS = ['g', 'a', 'y', 'p', 'r', 'c', 'b', 'k', 's', 'w', 'f', 'pro', 'diff', 'boo', 'blk', 'sb', 'd'];

/** Every token the generator can put in a formula, by notation. A token is a piece of the notation, or a kind of piece. */
export const TOKENS: Record<FuzzNotation, readonly string[]> = {
  roll20: [
    ...ROLL20_MODIFIER_TOKENS,
    ...FUNCTION_TOKENS,
    'NdX', 'd%', 'dF', '(1d4)d6', 'dNN%',
    'group', 'paren', 'name', 'inline', 'table', 'column', 'label', 'text', 'unary', 'decimal', '**', '%',
  ],
  diceroller: [
    ...DICEROLLER_MODIFIER_TOKENS,
    ...COMPARATOR_TOKENS,
    'NdX', 'd%', 'dF', 'd[1,3,5]', 'd[3-5]', '(1d4)d6', 'dNN%', 'dS',
    'paren', 'name', 'unary', 'decimal', '^', '/',
  ],
  narrative: [...NARRATIVE_TOKENS, 'count', 'space', 'upper'],
};

// The random numbers of the generator -----------------------------------------------

type Rng = () => number;
const int = (r: Rng, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)];
const chance = (r: Rng, p: number): boolean => r() < p;

/** The names a formula can use: the names of the fixtures. */
const FIXTURE_NAMES = fixtureNames();
const NAMES = Object.keys(FIXTURE_NAMES);
/** The tables a Roll20 formula can cite: some fixed ones of the recorder and some simple ones. */
const TABLES = ['Armas', 'Itens', 'Num', 'Texto', 'Formula', 'FormulaSolta', 'Outra', 'Tesouro'];
const WORDS = ['Initiative', 'para atacar', 'Roll for Damage', 'fogo', 'Perception check'];

/** A `resolve` for the names of the fixtures: a number, or a formula in the notation of the roll. */
function resolver(notation: Notation): (name: string) => Resolved | undefined {
  const names = FIXTURE_NAMES;
  return (name) => {
    if (!Object.prototype.hasOwnProperty.call(names, name)) return undefined;
    const found = names[name];
    return typeof found === 'string' ? { formula: found, notation } : found;
  };
}

// The grammars -----------------------------------------------------------------------

/** What one grammar needs to build a formula: the numbers, and a way to say which tokens it used. */
interface Ctx {
  r: Rng;
  use: (token: string) => void;
}


const target = (ctx: Ctx, comparators: readonly string[], bare = true): string => {
  const { r } = ctx;
  const op = bare && chance(r, 0.25) ? '' : pick(r, comparators);
  return `${op}${int(r, 1, 6)}`;
};

// Roll20 ---

const R20_CMP = ['>=', '<=', '>', '<', '='];

/** The text of one Roll20 modifier, for a die (`die`) or after a group. */
const ROLL20_MODIFIER_TEXT: Record<string, (ctx: Ctx) => string> = {
  '!!': (c) => `!!${chance(c.r, 0.5) ? target(c, R20_CMP) : ''}`,
  '!p': (c) => `!p${chance(c.r, 0.5) ? target(c, R20_CMP) : ''}`,
  '!': (c) => `!${chance(c.r, 0.5) ? target(c, R20_CMP) : ''}`,
  ro: (c) => `ro${target(c, R20_CMP)}`,
  r: (c) => `r${target(c, R20_CMP)}`,
  cs: (c) => `cs${target(c, R20_CMP)}`,
  cf: (c) => `cf${target(c, R20_CMP)}`,
  sa: () => 'sa',
  sd: () => 'sd',
  s: () => 's',
  mt: (c) => `mt${chance(c.r, 0.5) ? int(c.r, 2, 3) : ''}${chance(c.r, 0.5) ? target(c, R20_CMP, false) : ''}`,
  m: (c) => `m${chance(c.r, 0.5) ? int(c.r, 2, 3) : ''}${chance(c.r, 0.5) ? target(c, R20_CMP, false) : ''}`,
  kh: (c) => `kh${int(c.r, 1, 3)}`,
  kl: (c) => `kl${int(c.r, 1, 3)}`,
  k: (c) => `k${int(c.r, 1, 3)}`,
  dh: (c) => `dh${int(c.r, 1, 2)}`,
  dl: (c) => `dl${int(c.r, 1, 2)}`,
  d: (c) => `d${int(c.r, 1, 2)}`,
  f: (c) => `>${int(c.r, 2, 5)}f${target(c, R20_CMP)}`,
  '>=': (c) => `>=${int(c.r, 1, 6)}`,
  '<=': (c) => `<=${int(c.r, 1, 6)}`,
  '>': (c) => `>${int(c.r, 1, 6)}`,
  '<': (c) => `<${int(c.r, 1, 6)}`,
  '=': (c) => `=${int(c.r, 1, 6)}`,
};
/** The modifiers that a group takes (`groups: true` in the registry). */
const R20_GROUP_MODIFIERS = ['kh', 'kl', 'k', 'dh', 'dl', 'd', '>=', '<=', '>', '<', '=', 'f'];
/** The modifiers that are only for a die and are not repeated in a formula. */
const R20_DIE_MODIFIERS = ROLL20_MODIFIER_TOKENS.filter((t) => t !== 'f');

function modifier(ctx: Ctx, token: string): string {
  ctx.use(token);
  return ROLL20_MODIFIER_TEXT[token](ctx);
}

function roll20Die(ctx: Ctx, modifiers: string[] = []): string {
  const { r } = ctx;
  let count: string;
  let faces: string;
  const kind = r();
  if (kind < 0.1) {
    ctx.use('(1d4)d6');
    count = `(1d${pick(r, [4, 6])})`;
    faces = '6';
  } else {
    count = String(int(r, 1, 6));
    if (kind < 0.15) {
      ctx.use('d%');
      faces = '%';
    } else if (kind < 0.2) {
      ctx.use('dF');
      faces = 'F';
    } else {
      ctx.use('NdX');
      faces = String(pick(r, [4, 6, 6, 8, 10, 12, 20]));
    }
  }
  let text = `${count}d${faces}`;
  const chosen = [...modifiers];
  // Some random modifiers on the way, in an order the parser accepts (the success and the failure last).
  while (chosen.length < 3 && chance(r, chosen.length === 0 ? 0.55 : 0.3)) chosen.push(pick(r, R20_DIE_MODIFIERS.filter((m) => !/^[<>=]/.test(m))));
  const seen = new Set<string>();
  for (const m of chosen) {
    // `repeatedModifier`: a kind of modifier is written once. The text is built, and the parser says.
    if (seen.has(m)) continue;
    seen.add(m);
    text += modifier(ctx, m);
  }
  return text;
}

function roll20Group(ctx: Ctx, depth: number, modifiers: string[] = []): string {
  const { r } = ctx;
  ctx.use('group');
  const parts: string[] = [];
  for (let i = int(r, 1, 3); i > 0; i--) parts.push(roll20Expr(ctx, depth + 1, 2));
  let text = `{${parts.join(', ')}}`;
  const chosen = modifiers.length > 0 ? modifiers : chance(r, 0.8) ? [pick(r, R20_GROUP_MODIFIERS.filter((m) => m !== 'f'))] : [];
  for (const m of chosen) text += modifier(ctx, m);
  return text;
}

function roll20Function(ctx: Ctx, depth: number, name = pick(ctx.r, FUNCTION_TOKENS)): string {
  const { r } = ctx;
  ctx.use(name);
  const expr = (): string => roll20Expr(ctx, depth + 1, 1);
  switch (name) {
    case 'max':
    case 'min':
      return `${name}(${expr()}, ${expr()}${chance(r, 0.2) ? `, ${expr()}` : ''})`;
    case 'each':
      return `each(${int(r, 2, 4)}d${pick(r, [4, 6, 8])}${chance(r, 0.4) ? '!' : ''})${chance(r, 0.3) ? `+${int(r, 1, 3)}` : ''}`;
    case 'repeat':
      return `repeat(${int(r, 1, 3)}, ${int(r, 1, 3)}d${pick(r, [4, 6, 20])})`;
    case 'wild':
      return `wild(${int(r, 1, 3)}d${pick(r, [4, 6, 8])}, 1d6${chance(r, 0.5) ? '!' : ''})`;
    default:
      return `${name}(${expr()}${chance(r, 0.3) ? `/${int(r, 2, 3)}` : ''})`;
  }
}

function roll20Term(ctx: Ctx, depth: number): string {
  const { r } = ctx;
  const deep = depth >= 3;
  const k = r();
  if (k < 0.5 || deep) return roll20Die(ctx);
  if (k < 0.58) return String(int(r, 0, 30));
  if (k < 0.62) {
    ctx.use('decimal');
    return `${int(r, 0, 3)}.${int(r, 1, 9)}`;
  }
  if (k < 0.72) return roll20Function(ctx, depth);
  if (k < 0.8) {
    ctx.use('paren');
    return `(${roll20Expr(ctx, depth + 1, 2)})`;
  }
  if (k < 0.86) return roll20Group(ctx, depth);
  if (k < 0.92) {
    ctx.use('name');
    return pick(r, NAMES);
  }
  if (k < 0.95) {
    ctx.use('unary');
    return `-${roll20Die(ctx)}`;
  }
  if (k < 0.97) {
    ctx.use('inline');
    return `[[${roll20Expr(ctx, depth + 1, 2)}]]`;
  }
  ctx.use('table');
  const table = pick(r, TABLES);
  if (chance(r, 0.4)) {
    ctx.use('column');
    return `[[${table}|${int(r, 1, 3)}]]`;
  }
  return `[[${table}]]`;
}

const R20_OPS = ['+', '+', '+', '-', '-', '*', '/', '%', '**'];

function roll20Expr(ctx: Ctx, depth: number, terms: number, focus: string[] = []): string {
  const { r } = ctx;
  const list: string[] = [...focus];
  const total = Math.max(terms, focus.length);
  while (list.length < total) list.push(roll20Term(ctx, depth));
  // The focus terms sit among the others, in a random place.
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(r, 0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  let text = list[0];
  for (let i = 1; i < list.length; i++) {
    const op = pick(r, R20_OPS);
    if (op === '%' || op === '**') ctx.use(op);
    text += (chance(r, 0.15) ? ` ${op} ` : op) + list[i];
  }
  return text;
}

/** A term that holds `token`, for the focus of the formula. */
function roll20Focus(ctx: Ctx, token: string): string {
  const { r } = ctx;
  if (ROLL20_MODIFIER_TEXT[token]) {
    if (R20_GROUP_MODIFIERS.includes(token) && token !== 'f' && chance(r, 0.35)) return roll20Group(ctx, 1, [token]);
    // `f` is a failure after a success, written whole by its text; the others join a die.
    return roll20Die(ctx, [token]);
  }
  if (FUNCTION_TOKENS.includes(token)) return roll20Function(ctx, 1, token);
  switch (token) {
    case 'NdX':
    case 'd%':
    case 'dF':
    case '(1d4)d6': {
      // The die is drawn until it has the kind asked for.
      for (let i = 0; i < 100; i++) {
        const used: string[] = [];
        const text = roll20Die({ r, use: (t) => used.push(t) });
        if (used.includes(token)) {
          used.forEach(ctx.use);
          return text;
        }
      }
      return roll20Die(ctx);
    }
    case 'dNN%':
      ctx.use('dNN%');
      return `${int(r, 1, 3)}d${pick(r, [10, 20, 66])}%${int(r, 2, 5)}`;
    case 'group':
      return roll20Group(ctx, 1);
    case 'paren':
      ctx.use('paren');
      return `(${roll20Expr(ctx, 2, 2)})`;
    case 'name':
      ctx.use('name');
      return pick(r, NAMES);
    case 'inline':
      ctx.use('inline');
      return `[[${roll20Expr(ctx, 2, 2)}]]`;
    case 'table':
      ctx.use('table');
      return `[[${pick(r, TABLES)}]]`;
    case 'column':
      ctx.use('table');
      ctx.use('column');
      return `[[${pick(r, TABLES)}|${int(r, 1, 3)}]]`;
    case 'unary':
      ctx.use('unary');
      return `-${roll20Die(ctx)}`;
    case 'decimal':
      ctx.use('decimal');
      return `${int(r, 0, 3)}.${int(r, 1, 9)}`;
    case 'label':
      ctx.use('label');
      return `${roll20Die(ctx)} [${pick(r, ['fire', 'cold', 'force'])}]`;
    case 'text':
      return roll20Die(ctx);
    case '%':
    case '**':
      ctx.use(token);
      return `${int(r, 5, 20)}${token}${int(r, 2, 5)}`;
    default:
      return roll20Die(ctx);
  }
}

// The Dice Roller ---

const DR_CMP = ['>=', '=>', '<=', '=<', '!=', '=!', '=-', '-=', '>', '<', '='];

function drCondition(ctx: Ctx, token?: string): string {
  const op = token ?? pick(ctx.r, DR_CMP);
  ctx.use(op);
  return `${op}${int(ctx.r, 1, 5)}`;
}

function drModifier(ctx: Ctx, token: string): string {
  const { r } = ctx;
  ctx.use(token);
  switch (token) {
    case 'k':
    case 'kh':
    case 'kl':
    case 'dh':
    case 'dl':
      return `${token}${chance(r, 0.7) ? int(r, 1, 3) : ''}`;
    case '!':
    case '!!':
      return `${token}${chance(r, 0.4) ? drCondition(ctx) : ''}`;
    case '!i':
      return '!i';
    case 'r':
      return `r${chance(r, 0.6) ? drCondition(ctx) : int(r, 1, 3)}`;
    case 'ri':
      return `ri${chance(r, 0.6) ? drCondition(ctx) : int(r, 1, 3)}`;
    default:
      return token;
  }
}

function drDie(ctx: Ctx, modifiers: string[] = [], conditions: string[] = []): string {
  const { r } = ctx;
  let count: string;
  const kindOfCount = r();
  if (kindOfCount < 0.1) {
    ctx.use('(1d4)d6');
    count = `(1d${pick(r, [4, 6])})`;
  } else if (kindOfCount < 0.15) {
    count = `(${int(r, 1, 3)}+${int(r, 1, 2)})`;
    ctx.use('paren');
  } else {
    count = String(int(r, 1, 6));
  }
  const kind = r();
  let faces: string;
  if (kind < 0.07) {
    ctx.use('d%');
    faces = '%';
  } else if (kind < 0.14) {
    ctx.use('dF');
    faces = 'F';
  } else if (kind < 0.2) {
    ctx.use('d[1,3,5]');
    faces = '[1,3,5]';
  } else if (kind < 0.26) {
    ctx.use('d[3-5]');
    faces = '[3-5]';
  } else if (kind < 0.32) {
    ctx.use('dNN%');
    faces = pick(r, ['66%', '606%', '10%']);
  } else if (kind < 0.36) {
    ctx.use('dS');
    return `1dS${chance(r, 0.3) ? '>=3' : ''}`;
  } else {
    ctx.use('NdX');
    faces = String(pick(r, [4, 6, 6, 8, 10, 12, 20]));
  }
  let text = `${count}d${faces}`;
  const chosen = [...modifiers];
  while (chosen.length < 3 && chance(r, chosen.length === 0 ? 0.55 : 0.3)) chosen.push(pick(r, DICEROLLER_MODIFIER_TOKENS));
  const seen = new Set<string>();
  for (const m of chosen) {
    if (seen.has(m)) continue;
    seen.add(m);
    text += drModifier(ctx, m);
  }
  for (const c of conditions) text += drCondition(ctx, c);
  if (conditions.length === 0 && chance(r, 0.25)) text += drCondition(ctx);
  return text;
}

function drTerm(ctx: Ctx, depth: number): string {
  const { r } = ctx;
  const k = r();
  if (k < 0.62 || depth >= 3) return drDie(ctx);
  if (k < 0.72) return String(int(r, 0, 30));
  if (k < 0.76) {
    ctx.use('decimal');
    return `${int(r, 0, 3)}.${int(r, 1, 9)}`;
  }
  if (k < 0.86) {
    ctx.use('paren');
    return `(${drExpr(ctx, depth + 1, 2)})`;
  }
  if (k < 0.94) {
    ctx.use('name');
    return pick(r, NAMES);
  }
  ctx.use('unary');
  return `-${drDie(ctx)}`;
}

const DR_OPS = ['+', '+', '+', '-', '-', '*', '/', '^'];

function drExpr(ctx: Ctx, depth: number, terms: number, focus: string[] = []): string {
  const { r } = ctx;
  const list: string[] = [...focus];
  const total = Math.max(terms, focus.length);
  while (list.length < total) list.push(drTerm(ctx, depth));
  for (let i = list.length - 1; i > 0; i--) {
    const j = int(r, 0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  let text = list[0];
  for (let i = 1; i < list.length; i++) {
    const op = pick(r, DR_OPS);
    if (op === '/' || op === '^') ctx.use(op);
    text += (chance(r, 0.15) ? ` ${op} ` : op) + (op === '^' ? String(int(r, 1, 2)) : list[i]);
  }
  return text;
}

function drFocus(ctx: Ctx, token: string): string {
  const { r } = ctx;
  if (DICEROLLER_MODIFIER_TOKENS.includes(token)) return drDie(ctx, [token]);
  if (COMPARATOR_TOKENS.includes(token)) return drDie(ctx, [], [token]);
  switch (token) {
    case 'paren':
      ctx.use('paren');
      return `(${drExpr(ctx, 2, 2)})`;
    case 'name':
      ctx.use('name');
      return pick(r, NAMES);
    case 'unary':
      ctx.use('unary');
      return `-${drDie(ctx)}`;
    case 'decimal':
      ctx.use('decimal');
      return `${int(r, 0, 3)}.${int(r, 1, 9)}`;
    case '/':
    case '^':
      return drDie(ctx);
    default: {
      // A kind of die: draw until the die has it.
      for (let i = 0; i < 200; i++) {
        const used: string[] = [];
        const text = drDie({ r, use: (t) => used.push(t) });
        if (used.includes(token)) {
          used.forEach(ctx.use);
          return text;
        }
      }
      return drDie(ctx);
    }
  }
}

// Narrative ---

const NARRATIVE_WORDS = ['pro', 'diff', 'boo', 'blk', 'sb'];
const NARRATIVE_LETTERS = ['g', 'a', 'y', 'p', 'r', 'c', 'b', 'k', 's', 'w', 'f'];

function narrativeFormula(ctx: Ctx, focus: string[]): string {
  const { r } = ctx;
  const dice: string[] = [];
  const pieces = [...focus];
  const total = Math.max(int(r, 2, 5), pieces.length);
  while (pieces.length < total) pieces.push(chance(r, 0.25) ? pick(r, NARRATIVE_WORDS) : pick(r, NARRATIVE_LETTERS));
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = int(r, 0, i);
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  let counted = false;
  let text = '';
  for (let i = 0; i < pieces.length; i++) {
    let piece = pieces[i];
    // `d` is only a die after another die, and `d` cannot be the first one.
    if (piece === 'd' && i === 0) piece = pick(r, NARRATIVE_LETTERS);
    ctx.use(piece);
    let die = piece;
    if (chance(r, 0.5)) {
      ctx.use('count');
      counted = true;
      die = `${int(r, 1, 4)}${die}`;
    }
    if (chance(r, 0.08) && piece.length === 1 && piece !== 'd') {
      ctx.use('upper');
      die = die.replace(piece, piece.toUpperCase());
    }
    if (i > 0 && chance(r, 0.3)) {
      ctx.use('space');
      text += ' ';
    }
    dice.push(die);
    text += die;
  }
  // A single die needs a number (`1w`, and not `w`).
  if (pieces.length === 1 && !counted) text = `1${text}`;
  return text;
}

// Making a formula --------------------------------------------------------------------

/** One generated formula. */
export interface Generated {
  formula: string;
  notation: FuzzNotation;
  /** Was a character added, removed or changed on purpose? */
  corrupted: boolean;
  /** The tokens the formula was built with, before any corruption. */
  tokens: string[];
  average: boolean;
  defaults?: { count: number; faces: number };
  seed: number;
}

const CORRUPTION_CHARS = [...'dD0123456789+-*/%()[]{},.!<>=khlrfsmtx @#|:_;\'"gypbw'];

/** A character more, a character less or a character changed, in a random place. */
function corrupt(r: Rng, formula: string): string {
  if (formula.length === 0) return pick(r, CORRUPTION_CHARS);
  const at = int(r, 0, formula.length - 1);
  const c = pick(r, CORRUPTION_CHARS);
  switch (int(r, 0, 2)) {
    case 0:
      return formula.slice(0, at) + c + formula.slice(at);
    case 1:
      return formula.slice(0, at) + formula.slice(at + 1);
    default:
      return formula.slice(0, at) + c + formula.slice(at + 1);
  }
}

/**
 * The `index`-th formula of a notation. A few tokens are chosen by `index`, going round the whole
 * alphabet, so that every token shows up; the rest of the formula is random.
 */
export function generate(notation: FuzzNotation, r: Rng, index: number): Generated {
  const tokens = new Set<string>();
  const ctx: Ctx = { r, use: (t) => tokens.add(t) };
  const alphabet = TOKENS[notation];
  const focusTokens = [alphabet[index % alphabet.length], alphabet[(index * 7 + 3) % alphabet.length], alphabet[(index * 13 + 5) % alphabet.length]];
  let formula: string;
  if (notation === 'roll20') {
    const focus = focusTokens.filter((t) => t !== 'text' && t !== 'label').map((t) => roll20Focus(ctx, t)).slice(0, 2 + (index % 2));
    formula = roll20Expr(ctx, 0, int(r, 1, 3), focus);
    if (focusTokens.includes('label') || chance(r, 0.05)) {
      ctx.use('label');
      formula += ` [${pick(r, ['fire', 'cold', 'force'])}]`;
    }
    if (focusTokens.includes('text') || chance(r, 0.08)) {
      ctx.use('text');
      formula += ` ${pick(r, WORDS)}`;
    }
  } else if (notation === 'diceroller') {
    const focus = focusTokens.map((t) => drFocus(ctx, t)).slice(0, 2 + (index % 2));
    formula = drExpr(ctx, 0, int(r, 1, 3), focus);
  } else {
    const focus = focusTokens.filter((t) => NARRATIVE_TOKENS.includes(t));
    formula = narrativeFormula(ctx, focus);
  }
  // Tokens that are not letters of the notation are not "used" by a corrupted formula, but they were built with it.
  const corrupted = chance(r, 0.3);
  if (corrupted) formula = corrupt(r, formula);
  const average = notation !== 'narrative' && chance(r, 0.2);
  const defaults = notation === 'diceroller' && chance(r, 0.3) ? { count: 2, faces: 6 } : undefined;
  return { formula, notation, corrupted, tokens: [...tokens], average, defaults, seed: SEEDS[index % SEEDS.length] };
}

/** The case of the net for one formula: the names of the fixtures and the recorder table. */
export function fuzzCase(id: string, spec: Pick<Generated, 'formula' | 'notation' | 'average' | 'defaults' | 'seed'>): Case {
  const { notation, seed } = spec;
  return {
    id: `fuzz:${id}`,
    slice: 'fuzz',
    formula: spec.formula,
    notation,
    average: spec.average,
    defaults: spec.defaults,
    random: { factory: () => mulberry32(seed) },
    resolve: resolver(notation),
    table: recorder,
  };
}

/** `count` formulas, a third for each notation, from a seed. */
export function generateAll(count: number, seed: number): Generated[] {
  const r = mulberry32(seed);
  const out: Generated[] = [];
  const counters: Record<FuzzNotation, number> = { roll20: 0, diceroller: 0, narrative: 0 };
  for (let i = 0; i < count; i++) {
    const notation = FUZZ_NOTATIONS[i % FUZZ_NOTATIONS.length];
    out.push(generate(notation, r, counters[notation]++));
  }
  return out;
}

// Validity ---------------------------------------------------------------------------

export interface Validity {
  /** By notation: how many formulas, how many were not corrupted, and how many of those can be read. */
  byNotation: Record<FuzzNotation, { total: number; clean: number; valid: number }>;
  /** By notation and token: how many clean, valid formulas have it. */
  tokens: Record<FuzzNotation, Record<string, number>>;
}

/** Can the formula be read (`check`)? */
export function readsAsFormula(g: Pick<Generated, 'formula' | 'notation' | 'defaults' | 'seed' | 'average'>): boolean {
  const request: RollRequest = { notation: g.notation, resolve: resolver(g.notation), table: recorder, random: mulberry32(g.seed) };
  if (g.defaults) request.defaults = g.defaults;
  return 'ok' in facade.check(g.formula, request);
}

/** The share of valid formulas in each notation, and how often each token shows up in a valid one. */
export function measure(list: readonly Generated[]): Validity {
  const empty = (): { total: number; clean: number; valid: number } => ({ total: 0, clean: 0, valid: 0 });
  const result: Validity = {
    byNotation: { roll20: empty(), diceroller: empty(), narrative: empty() },
    tokens: { roll20: {}, diceroller: {}, narrative: {} },
  };
  for (const t of FUZZ_NOTATIONS) for (const token of TOKENS[t]) result.tokens[t][token] = 0;
  for (const g of list) {
    const row = result.byNotation[g.notation];
    row.total++;
    if (g.corrupted) continue;
    row.clean++;
    if (!readsAsFormula(g)) continue;
    row.valid++;
    for (const token of g.tokens) result.tokens[g.notation][token] = (result.tokens[g.notation][token] ?? 0) + 1;
  }
  return result;
}

// The run -----------------------------------------------------------------------------

/** Compares `list`, whose ids say the place of each formula in it. */
export const runFuzz = (adapter: Adapter, list: readonly Generated[]): Promise<Report> => compareCases(list.map((g, i) => fuzzCase(`${g.notation}:${i}`, g)), { adapter, fuzz: true });
