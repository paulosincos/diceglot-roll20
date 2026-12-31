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

## The files of the Dice Roller notation

What the Dice Roller notation gives is tested by [diceglot](https://github.com/paulosincos/diceglot), which has it. Its three files are here for their formulas: the net (`legacy-corpus.test.ts`) rolls each one in the Roll20 notation, and compares it with its recorded answer.

[parity-diceroller.json](parity-diceroller.json) also says what each formula is in the Roll20 notation, in `cases[].roll20`: `same` (the same total), `changed` (it may change) or `invalid` (an error). [review.test.ts](../review.test.ts) and [parity-notations.test.ts](../parity-notations.test.ts) read it, with `names`, which is what `resolve` gives.
