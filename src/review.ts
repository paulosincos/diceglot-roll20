/**
 * Which formulas written for the Dice Roller notation read differently, or not at
 * all, in the Roll20 one. Pure: it only reads the trees of the two parsers.
 */
import { DiceError, obsidiandiceroller, readContext } from 'diceglot';
import type { DiceMessage, DiceNode, DicerollerDefaults, FormulaNode, Limits, Step, Target } from 'diceglot';
import { parse } from './parser.ts';

/**
 * `null`: the formula reads the same (or never worked).
 *
 * @deprecated It leaves in 3.0.0, with nothing in its place: comparing two notations is for the program that moves the formulas (decision DR11).
 * @category Notation helpers
 */
export type Review = { reason: 'invalid'; error: DiceMessage } | { reason: 'changed' } | null;

/**
 * What `reviewFormula` takes.
 *
 * @deprecated It leaves in 3.0.0, with nothing in its place: comparing two notations is for the program that moves the formulas (decision DR11).
 * @category Notation helpers
 */
export interface ReviewOptions {
  /** The defaults of Dice Roller that the formula was written for, as in `obsidiandiceroller.with`. */
  defaults?: DicerollerDefaults;
  /** The limits of the two readings. */
  limits?: Partial<Limits>;
}

/**
 * A calculated count with `/`, a minus (a sign included) or a number that is not whole: the Roll20 notation rounds it to the nearest, or rolls no dice.
 * Safeguard S22 (docs/safeguards.md): a list of what is left, not a call for each level, so a chain of thousands of operators cannot overflow the stack.
 */
function countChanges(node: FormulaNode): boolean {
  const todo: FormulaNode[] = [node];
  for (let next = todo.pop(); next !== undefined; next = todo.pop()) {
    if (next.type === 'sign') return true;
    if (next.type === 'number' && !Number.isInteger(next.value)) return true;
    if (next.type === 'binary') {
      if (next.op === '/' || next.op === '-') return true;
      todo.push(next.right, next.left);
    } else if (next.type === 'paren') {
      todo.push(next.expr);
    }
  }
  return false;
}

/** `>` and `<` do not include the target in the Dice Roller notation, and a rolled target is rolled in another order. */
function targetChanges(target: Target, formula: string): boolean {
  if (target.op === '>' || target.op === '<') return true;
  return target.value.type !== 'number' || changes(target.value, formula);
}

function stepChanges(step: Step, formula: string): boolean {
  return step.type === 'count' && [...step.successes, ...step.failures].some((target) => targetChanges(target, formula));
}

/** Does a die of the Dice Roller notation mean something else in the Roll20 notation? `formula` is the text it was read from. */
function diceChanges(node: DiceNode, formula: string): boolean {
  // The Roll20 notation reads `1d66%` as a remainder, and `dS` as a name.
  if (node.faces.type === 'digits' || node.faces.type === 'stunt') return true;
  // A lone `F` is a Fudge die there, and a name in the Roll20 notation.
  if (formula[node.start] === 'F') return true;
  if (node.count && (countChanges(node.count) || changes(node.count, formula))) return true;
  if (node.steps.some((step) => stepChanges(step, formula))) return true;
  // A lone die is left as it is by `dl1` in the Dice Roller notation, and the Roll20 one drops it.
  const lone = !node.count || node.count.type !== 'number' || node.count.value === 1;
  let keeps = false;
  let drops = false;
  for (const step of node.steps) {
    if (step.type === 'explode' || step.type === 'reroll') return true;
    if (lone && step.type === 'keep' && step.count < 1) return true;
    if (lone && step.type === 'drop' && step.count >= 1) return true;
    if (step.type === 'keep') keeps = true;
    if (step.type === 'drop') drops = true;
  }
  return keeps && drops;
}

/**
 * Does anything in the Dice Roller tree mean something else in the Roll20 notation? `formula` is the text it was read from.
 * Safeguard S22 (docs/safeguards.md): a list of what is left, not a call for each level, so a chain of thousands of operators cannot overflow the stack.
 */
function changes(root: FormulaNode, formula: string): boolean {
  const todo: FormulaNode[] = [root];
  for (let node = todo.pop(); node !== undefined; node = todo.pop()) {
    switch (node.type) {
      case 'binary':
        todo.push(node.right, node.left);
        break;
      case 'sign':
      case 'paren':
      case 'inline':
        todo.push(node.expr);
        break;
      case 'dice':
        if (diceChanges(node, formula)) return true;
        break;
      default:
        break;
    }
  }
  return false;
}

/**
 * Reviews one formula that the Dice Roller notation read. `invalid` when the Roll20 notation does not read it, `changed` when it
 * reads it but may roll something else.
 *
 * @deprecated It leaves in 3.0.0, with nothing in its place: comparing two notations is for the program that moves the formulas (decision DR11).
 * @category Notation helpers
 */
export function reviewFormula(formula: string, options: ReviewOptions = {}): Review {
  const { defaults = {}, limits } = options;
  const context = readContext(limits && { limits });
  const from = obsidiandiceroller.with(defaults);
  let diceroller: FormulaNode;
  try {
    diceroller = from.read(formula, context).tree;
  } catch (e) {
    if (e instanceof DiceError) return null;
    throw e;
  }
  let end: number;
  try {
    end = parse(formula, context).end;
  } catch (e) {
    if (e instanceof DiceError) return { reason: 'invalid', error: e.detail };
    throw e;
  }
  // Free text after the formula (`2d6 r`) is dropped by the Roll20 notation, but the Dice Roller one read it.
  if (formula.includes('{') || end < formula.replace(/\s+$/, '').length || changes(diceroller, formula)) return { reason: 'changed' };
  // A count or faces the formula leaves out are the defaults here, and the usual ones in the Roll20 notation.
  if (Object.keys(defaults).length > 0 && JSON.stringify(diceroller) !== JSON.stringify(obsidiandiceroller.read(formula, context).tree)) return { reason: 'changed' };
  return null;
}
