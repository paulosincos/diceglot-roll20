# Test data for the notations

- **Do not change an expected result to make a test pass.** The parity files say what each notation has to give.
- `notation-cases.json` is the executable version of [the notation page](../../docs/notation.md). If a case and the text disagree, ask before choosing a side.

## The cases of the specification

`notation-cases.json` has `names` (saved formulas and numbers used in the group `nomes`) and `cases`:

| Field | Meaning |
| --- | --- |
| `group` | the subject of the case |
| `formula` | the formula |
| `dice` | the dice drawn, in order: `[faces, value, value, ...]`. `"F"` is the Fate die. Each value is the natural face. |
| `value` or `list` | the total, or the values of the list |
| `breakdown` | the breakdown |
| `highlight` | the highlight of the result |
| `itemHighlights` | the highlight of each item. Without the field, all have the same `highlight`. |
| `labels` | the labels of the items. Without the field, none has a label. |
| `notes` | codes of the notes. Without the field, none. |
| `average` | roll with `average: true` |
| `names` | use `names` in `resolve` |
| `ones` | every draw gives 0, that is, the lowest face |
| `error`, `vars` | the code of the message and its values. A `vars.message` that is a single word is also a code. |

The test builds the `random` from `dice` and fails if a draw is missing or **left over**. For the face `v` of a die of `n` faces, the number is `(v - 0.5) / n`; for Fate, `(v + 1.5) / 3`.

## Parity with Roll20

[parity-roll20.json](parity-roll20.json) has five lists. `dice`, `value` and `highlight` are as in `notation-cases.json`.

| List | Content | The test checks |
| --- | --- | --- |
| `documented` | examples of our own for the rules that the reference documents, with the dice and the total worked out by hand from each rule. `rule` says which rule it is. | the total, the use of all the dice and the `highlight`, when there is one |
| `generated` | formulas of our own, with dice from a seed and the total and the `highlight` that the engine before the first release gave | the same |
| `extensions` | written forms that are only ours. `roll20` says what it does: `invalid` (refuses) or `cut` (rolls only the beginning). | that they roll with no error, with `ataque` = `1d20+5`, `dex` = 3 and a `table` where every cell is `5` |
| `refused` | written forms that Roll20 accepts without documenting, and here are an error | the code in `error` |
| `tabletop` | features of the virtual tabletop (`?{...}`, `@{...}`, `%{...}`, `#macro`, `/roll`, `1t[table]`), which depend on characters, windows or tables of there and stay out of the engine | the code in `error`, the character and the position in `char` and `pos` |

A case without `highlight` does not check the highlight.

Every formula and every roll of `documented` and of `generated` is our own (decision DR3). A new example has a total that follows from the text of the reference.

The formulas of `generated` were, in good part, made at random. If one fails, reduce it to the smallest piece that still fails before touching the code.

## Parity with the Dice Roller notation

[parity-diceroller-source.json](parity-diceroller-source.json) is the true reference: what Dice Roller 11.4.2 (commit `58b3857`) does, checked in its documentation and in its code. The parity rule is in [the Dice Roller page of diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/notations/diceroller.md#the-parity-rule): its documentation is the rule; where it is silent, the code; a clear defect is not copied.

| List | Content | The test checks |
| --- | --- | --- |
| `documented` | the examples of the documentation, with dice chosen by us | the total and the breakdown, and the notes, when there are any |
| `observed` | what its code gives where the documentation is silent. | the same |
| `differences` | where we keep the documentation and not the code. `diceRoller` is only informative, and `reason` says why | the same, with our result |

In `dice`, `[[3,5], 4]` is a die with faces from 3 to 5 that shows 4, and `names` feeds `resolve`.

The two files below are **not parity with Dice Roller**. They prove that nothing changed since the results were recorded, and a formula was only recorded again when parity with Dice Roller 11.4.2 asked for another result.

[parity-diceroller.json](parity-diceroller.json) has the results that Dice Rolls 0.3.0 gives.

| Field | Meaning |
| --- | --- |
| `names` | what `resolve` gives |
| `cases[].runs` | one roll per seed: `value`, `breakdown`, `highlight` and `notes`, when there are any |
| `cases[].average` | the result with `average: true`, when there is one, with seed 1 |
| `cases[].roll20` | in the Roll20 notation: `same` (same total), `changed` (may change) or `invalid` (error) |
| `errors` | formulas that the Dice Roller notation refuses, with the message in English. The seed is 1. |

The draw of each seed is the function `seeded` of [parity-diceroller.test.ts](../parity-diceroller.test.ts), which reads this file and the next one.

[parity-diceroller-more.json](parity-diceroller-more.json) has the same format, without the field `roll20`, and was generated with the Dice Roller notation as it was on 2026-12-15, with seeds 1, 2 and 3 and, for the average, seed 1. It covers each modifier, the pairs of modifiers, each condition, each kind of die, calculated counts, names, infinite results (today they are errors) and the limits.
