/**
 * The types of version 0.1.1, copied here so that this file imports nothing
 * from `src/`. The frozen tests use these types through the adapter, so a
 * later phase can change `src/` without touching a frozen file. Never edited.
 */

/** One entry for each message, with the values it carries. */
export interface MessageVars {
  empty: Record<string, never>;
  unmatchedClose: Record<string, never>;
  unexpected: { char: string; pos: number };
  endsEarly: Record<string, never>;
  missingClose: Record<string, never>;
  wholeDice: Record<string, never>;
  tooLarge: { number: string };
  modifiersRegular: Record<string, never>;
  conditionsRegular: Record<string, never>;
  unknownModifier: { name: string; pos: number };
  stuntOne: Record<string, never>;
  missingBracket: Record<string, never>;
  facesShape: { inside: string };
  unknownCondition: { pos: number };
  conditionNumber: { condition: string };
  divZero: Record<string, never>;
  /** Only the engine knows the name; where it can be found is for the program to say. */
  unknownName: { name: string };
  selfRef: { name: string };
  /** A message inside another one: the saved formula that failed, and why. */
  savedFormula: { name: string; message: DiceMessage };
  tooManyDice: { max: number };
  tooManyNames: { max: number };
  noFaces: Record<string, never>;
  faceTooLarge: Record<string, never>;
  missing: { close: string };
  missingFaces: { pos: number };
  usePower: { pos: number };
  repeatedModifier: { name: string; pos: number };
  failureAlone: { pos: number };
  textLooksLikeDice: { text: string; pos: number };
  unknownFunction: { name: string; pos: number };
  functionArgs: { name: string };
  tooDeep: Record<string, never>;
  tooLong: { max: number };
  notFinite: Record<string, never>;
  notNumber: Record<string, never>;
  listHere: Record<string, never>;
  listSizes: { a: number; b: number };
  tooManyResults: { max: number };
  groupShape: Record<string, never>;
  noAverage: Record<string, never>;
  averageSymbols: Record<string, never>;
  argInteger: { index: number; name: string; min: number; max: number };
  notParts: { name: string };
  oneWildDie: { name: string };
  needsDice: { name: string };
  functionFailed: { name: string; message: string };
  functionResult: { name: string };
  modifierGroup: { name: string };
  /** `[[...]]` that is not a table: the text between the brackets, as written. */
  tableShape: { target: string };
  noTables: Record<string, never>;
  /** The program has not read this table yet. It stops the roll, and the program rolls again once it has. */
  tableNotLoaded: { target: string };
  /** An error inside the formula of a table cell, with the table it came from. */
  tableCell: { target: string; message: DiceMessage };
  averageTable: Record<string, never>;
  /** Free text, from a function or modifier that fails with a string, or from the program. */
  text: { text: string };
  /** The notes of a roll are messages too. */
  stuntPoints: { points: number };
  criticalFailure: Record<string, never>;
}

export type MessageCode = keyof MessageVars;

/** A message: the code, its values, and the complete English text. */
export type DiceMessage = {
  [C in MessageCode]: { code: C; vars: MessageVars[C]; text: string };
}[MessageCode];


/** Visual emphasis: is-max, is-min or both at once (is-mixed, only with the Roll20 notation). */
export type Highlight = 'max' | 'min' | 'mixed' | null;

/** The value of a single result. */
export type ItemValue =
  /** A numeric total: "2d6+3" → 10. */
  | { kind: 'number'; value: number }
  /** Ready-made text, from templates or oracles: "Yes, but...". */
  | { kind: 'text'; text: string }
  /** A count of symbols, from narrative dice: 2 successes, 1 threat. A program shows each `symbol` in its own words (see `RollRequest.symbolName`). */
  | { kind: 'tally'; items: { symbol: string; count: number }[] };

export type ResultValue =
  | ItemValue
  /** Several independent results: six attributes, a few attacks. Always two or more. */
  | { kind: 'list'; items: ResultItem[] };

export interface ResultItem {
  label?: string;
  /** No nested lists. */
  value: ItemValue;
  highlight: Highlight;
}

export interface Outcome {
  value: ResultValue;
  /** The formula with its rolls, such as "[3, 5d] + 2"; empty when there is nothing to show. */
  breakdown: string;
  highlight: Highlight;
  /** Extra lines, such as stunt points. */
  notes: DiceMessage[];
  average: boolean;
}

/** The notations a user can choose between and mark a formula with. */
export type SelectableNotation = 'roll20' | 'diceroller';

/**
 * How a formula is read: the Roll20 notation, the Dice Roller one,
 * or the narrative dice (`2g1y`), which a program picks by the look of the formula
 * (see `isNarrative`) and nobody selects.
 */
export type Notation = SelectableNotation | 'narrative';

/**
 * What a row of a table gives for one cell. The text is the cell as the table has it;
 * `formula` is set when the program reads the whole cell as a roll of its own, with the
 * notation that reads it.
 */
export interface TableCell {
  text: string;
  formula?: { formula: string; notation: Notation };
}

/** A table the program has already read. */
export interface TableSource {
  /**
   * Picks a row and gives its cell. It uses `random` exactly once, and `column` is the
   * number written in the link (1 or more), or null when there is none.
   */
  pick(random: () => number, column: number | null): TableCell | { error: string };
}

/** What `resolve` knows about a name. */
export type Resolved =
  /** A number. */
  | number
  /** A saved formula, with its notation already decided. */
  | { formula: string; notation: Notation }
  /** A saved formula that cannot be used; the text is the reason. */
  | { error: string };

/**
 * What a die of the Dice Roller notation has when it omits its count (`d6`, `F`) or its faces (`3d`, `>1d`).
 * Each one is a whole number from 1 up, and anything else is the usual: 1 die and 100 faces. A `%` is always 100.
 */
export interface Defaults {
  count?: number;
  faces?: number;
}

export interface RollRequest {
  /** Which notation reads the formula; the program that calls decides it. */
  notation: Notation;
  /** Every die shows its average instead of being rolled. */
  average?: boolean;
  /** The count and the faces a die of the Dice Roller notation has when it omits them, also in a saved formula. The other notations never read it. */
  defaults?: Defaults;
  /** A name in the formula, or undefined when unknown. */
  resolve?: (name: string) => Resolved | undefined;
  /** Returns a number in [0, 1), like `Math.random`; for tests. Any other value makes the roll throw a `RangeError`. */
  random?: () => number;
  /** The functions the Roll20 notation knows; the built-in ones when absent. */
  functions?: ReadonlyMap<string, RollFunction>;
  /** The modifiers the Roll20 notation knows; the built-in ones when absent. Build it with `createModifiers`. */
  modifiers?: ModifierRegistry;
  /**
   * The table of a `[[...]]` in the formula, by what is written before the `|`. `undefined`: the
   * table is not read yet, and the roll fails with `tableNotLoaded`, so the program can read it
   * and roll again with the same random numbers. An error is shown as it is. Absent: there are no
   * tables here, and a formula that uses one fails with `noTables`.
   */
  table?: (target: string) => TableSource | { error: string } | undefined;
  /** The name of a narrative symbol (`success`, `threat`...) in the breakdown; English when absent. */
  symbolName?: (symbol: string) => string;
}


export type RollFunction = ValueFunction | RollingFunction;

/** A calculation on a number, such as floor. It applies to each result and keeps working inside a group. */
export interface ValueFunction {
  args: { min: 1; max: 1 };
  map(value: number): number;
}

export interface RollingFunction {
  /** Number of arguments; max null = no limit. Checked when the formula is read, without running the function. */
  args: { min: number; max: number | null };
  evaluate(args: FunctionArg[], ctx: FunctionContext): number | FunctionResult;
}

/** An argument that is not rolled yet. */
export interface FunctionArg {
  /** The text as it was written. */
  text: string;
  /** `2d6[Damage]`. */
  label?: string;
  /** Every call is a new roll. */
  roll(): Rolled;
  /** Rolls and requires a whole number in the range, like the n of repeat(n, x). Its dice stay out of the result. */
  integer(min: number, max: number): number;
}

export interface Rolled {
  /** One or more results. */
  items: RolledItem[];
  /** The argument opened in parts, as in each(); null when it cannot be opened. */
  parts: RolledItem[] | null;
}

export interface RolledItem {
  value: ItemValue;
  /** The dice that make up this result. */
  dice: readonly RolledDie[];
  label?: string;
  /** Absent: the automatic rule; null: no highlight. */
  highlight?: Highlight;
}

export interface RolledDie {
  /** -1 on a Fate die. */
  readonly min: number;
  readonly max: number;
  /** What counts in the total. */
  readonly value: number;
  /** The face after the rerolls and before the explosions are added. */
  readonly natural: number;
  readonly kept: boolean;
}

export interface FunctionContext {
  /** The request asked for the average. */
  readonly average: boolean;
  /** The injected random source; counts toward the limit. */
  rollDie(faces: number): number;
  /** A message the user can read. */
  fail(message: string | DiceMessage): never;
}

export interface FunctionResult {
  items: RolledItem[];
  /** Extra lines for the result. A text is the same as a message of the code `text`; equal notes show once. */
  notes?: (string | DiceMessage)[];
}


/** The registry of modifiers of a request. The modifiers of the notation inside it are opaque here. */
export type ModifierRegistry = ReadonlyMap<string, DiceModifier | { readonly build: unknown }>;

/** The external ones. They act on the dice that are already rolled, and the name has only letters. */
export interface DiceModifier {
  /** What is read after the name: a whole number (`top3`), a condition (`top>4`, or `top4`), or nothing. */
  takes: 'nothing' | 'number' | 'target';
  /** A missing number or condition is an error. */
  required: boolean;
  /** It is also valid after a group. */
  groups: boolean;
  /** It also acts in an average. Without this, it is skipped in an average. */
  average: boolean;
  /**
   * Changes the dice through `dice`. A mistake in the formula is `dice.fail`,
   * and any other exception is reported as a failure of the modifier. What it
   * returns is ignored, and a promise is refused.
   */
  apply(dice: ModifierDice, arg: ModifierArg): void;
}

/** What was written after the name. Null when it was not written. */
export interface ModifierArg {
  number: number | null;
  /** The condition, with its target already rolled. */
  test: ((value: number) => boolean) | null;
}

/** A die, or a piece of a group. The value follows the changes that the modifiers make. */
export interface Piece {
  readonly value: number;
  /** The faces of the die; null for a piece that is a result and not a die, such as a whole group. */
  readonly min: number | null;
  readonly max: number | null;
}

export interface ModifierDice {
  /** The dice (or pieces of a group) still kept, in the order they were rolled. It is a new list each time. */
  readonly kept: readonly Piece[];
  /** Takes the piece out of the total. Doing it again for the same piece changes nothing. */
  discard(piece: Piece): void;
  /** Draws the die again, from its own faces, and takes the whole value in place. It counts toward the limit of dice. Only for a die that is still kept. */
  reroll(piece: Piece): void;
  /** The total becomes the sum of `points` for each die kept, in place of its value. The last call wins. */
  score(points: (value: number) => number): void;
  /** A message the user can read. */
  fail(message: string | DiceMessage): never;
}

/** Why a formula could not be checked or rolled. */
export type Failure = { error: DiceMessage; otherNotation?: SelectableNotation };

/** What `check` gives: where the formula ends, or why it cannot be read. */
export type CheckResult = { ok: true; end: number } | Failure;

/** What `roll` gives: the outcome, or why the formula cannot be rolled. */
export type RollResult = { outcome: Outcome } | Failure;

/** A `[[...]]` that is closed: where it ends, the text between the brackets, and whether it is an inline roll (otherwise it is a table). */
export interface Link {
  start: number;
  end: number;
  inside: string;
  roll: boolean;
}

/** The answer of `reviewFormula`. */
export type Review = { reason: 'invalid'; error: DiceMessage } | { reason: 'changed' } | null;
