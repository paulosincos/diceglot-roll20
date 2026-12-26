/**
 * The Roll20 notation for the diceglot engine: give `roll20` to its `notation`.
 *
 * An independent project, not affiliated with, endorsed by or sponsored by Roll20. The name only says which notation this is.
 */
export { findLinks, isInlineRoll, roll20 } from './parser.ts';
export type { Link } from './parser.ts';
export { reviewFormula } from './review.ts';
export type { Review, ReviewOptions } from './review.ts';
