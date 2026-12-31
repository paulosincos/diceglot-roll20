# Moving formulas

A program that stored formulas for the **Dice Roller** notation (the Obsidian plugin) and now wants to roll them with the **Roll20** notation has a problem: some formulas look the same, and mean something else. `1d20dl1` is worth the die in the Dice Roller notation, where a drop does not act on a single die, and it is worth 0 in Roll20, which drops it. `reviewFormula` finds them, so you can move the safe ones by machine and look at the rest by hand.

> **Deprecated.** `reviewFormula` works as before, and leaves in 3.0.0. A program that needs it after that can copy [its file](https://github.com/paulosincos/diceglot-roll20/blob/main/src/review.ts), which uses only what the packages export (decision [DR11](decisions.md)).

## In short

```ts
import { reviewFormula } from 'diceglot-roll20';

reviewFormula('1d6'); // → null
reviewFormula('4d6!'); // → { reason: 'changed' }
reviewFormula('1d20}'); // → { reason: 'invalid', error: { code: 'unexpected', vars: { char: '}', pos: 5 }, text: '"}" does not fit at position 5.' } }
```

`reviewFormula(formula, options?)` reads the formula with **both** notations and compares them. It does not roll anything.

## What it gives

| It gives | It means |
| --- | --- |
| `null` | Nothing to do. The formula reads the same in Roll20, or it never worked in the Dice Roller notation, so there is nothing to move. |
| `{ reason: 'invalid', error }` | The Roll20 notation cannot read it. `error` is a `DiceMessage` ([Errors](https://github.com/paulosincos/diceglot/blob/main/docs/guides/errors.md)), for you to show or log. |
| `{ reason: 'changed' }` | Roll20 reads it, but it may roll something else: a modifier that works another way (`1d6dl1`, `4d6!`, `2d6>3`), a calculated count with a fraction (`(2.5)d6` is two dice there, and three in Roll20), or a count or faces left out that Roll20 does not fill in (`d6` with a default count). Look at it by hand. |

```ts
import { reviewFormula } from 'diceglot-roll20';
import type { Review } from 'diceglot-roll20';

const stored = ['1d20+5', '4d6!', '1d6dl1', '1d20}', '2d6'];

const toCheck = stored.filter((formula) => reviewFormula(formula) !== null);
toCheck; // → ['4d6!', '1d6dl1', '1d20}']

function describe(review: Review): string {
  if (review === null) return 'safe';
  return review.reason === 'invalid' ? `broken: ${review.error.text}` : 'rolls another way';
}
describe(reviewFormula('1d20}')); // → 'broken: "}" does not fit at position 5.'
```

## Defaults

The Dice Roller notation lets a formula leave out the count or the faces: `d6` and `3d`. Which number then stands in is a setting of the plugin, and the engine takes it in `obsidiandiceroller.with({ count, faces })`. Pass the ones your formulas were written with, so `d6` is read as it was meant:

```ts
import { reviewFormula } from 'diceglot-roll20';

reviewFormula('d6', { defaults: { count: 2 } }); // → { reason: 'changed' }
reviewFormula('d6'); // → null
```

`options` takes `defaults`, and the `limits` of the two readings.

## A way to move a library

1. Run `reviewFormula` on every stored formula, with the defaults of the plugin.
2. For `null`, keep the text as it is and set the notation to `'roll20'`. For `invalid` and `changed`, show the formula and what it is (`error.text`), and let the person write it again.
3. Keep rolling the old formulas with `notation: 'obsidiandiceroller'` until the person has moved them: both notations work in the same engine, and a saved formula can have its own notation ([Names and tables](https://github.com/paulosincos/diceglot/blob/main/docs/guides/names-and-tables.md)).

The rules of the Dice Roller notation are on [its page](https://github.com/paulosincos/diceglot/blob/main/docs/notations/diceroller.md).

## See also

- [The Roll20 notation](notation.md).
- [Errors](https://github.com/paulosincos/diceglot/blob/main/docs/guides/errors.md), for the `DiceMessage` of an invalid formula.
