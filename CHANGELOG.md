# Changelog

## Unreleased

## 2.2.0

2027-01-01

- A `[[...]]` with only numbers is a roll where no table can be: `[[5]]d6`, `[[10/2]]d6`, `1d[[6]]` and `3d6>[[5]]`. They were errors. `findLinks` says so too (decision DR14).
- A modifier that is only for dice, as in `{2d6}r1` and `{2d6}!!`, has the error `modifierGroup` after a group. Before, the error said that it did not exist.
- The documentation says what `isInlineRoll` takes, when a die can have no faces, and what `!p` does with a reroll. A new page has the [compromises](docs/compromises.md).
- Only for who works on the package: the net compares the code and the values of an error, and not its text (decision DR13), and has three differences of diceglot 2.6.0 (decision DR12).
- A comment with a piece of a roll in it, as in `1d8 slashing + 2d6`, has a note in `outcome.notes`, because the piece was not rolled.
- It needs diceglot 2.6.0 or later.
- For who works on the package: a new setup, the same in the five packages of notations, and a CI that tries the packed file and two versions of the engine.

## 2.1.0

2026-12-31

- **Deprecated:** `reviewFormula`, `Review` and `ReviewOptions`. They work as before, and leave in 3.0.0. A program that needs them after that can copy [the file](https://github.com/paulosincos/diceglot-roll20/blob/main/src/review.ts) (decision DR11).
- Only for who works on the package: the tests are only of this notation. The ones of the engine and of the other notations are in their own packages, and diceglot-narrative is not needed beside this one anymore (decision DR10).
- The README and the page of the notation say that the package has no link with the owners of the games that `wild`, `bonus`, `penalty` and `hunger` are for.

## 2.0.5

2026-12-30

- Fixed: `reviewFormula` said that a formula with a fraction in its count, such as `(2.5)d6`, reads the same in the two notations. The Dice Roller notation rolls two dice and the Roll20 one rolls three, so it is `changed` now.
- The page of the notation has the critical failure of `wild` as diceglot 2.3.0 counts it, with the wild die among the dice. Nothing changes in this package for it.
- The page of the notation has `hunger(4d10, 2d10)`, a test of Vampire, fifth edition. It needs diceglot 2.3.0 or later.

## 2.0.4

2026-12-26

- Nothing changes in the package. This version was made to test how it is published.

## 2.0.3

2026-12-26

- Nothing changes in the code. Some sentences of the docs are written in other words.
- The recorded answers of the parity tests name their source in another way, and none of the answers changed.

## 2.0.2

2026-12-26

- Nothing changes in the package. This version was made to test how it is published.

## 2.0.1

2026-12-25

- The part of the parser that reads expressions was written again. Every formula gives the same tree and the same error as before. The recorded answers have the English texts of diceglot 2.2.0, and nothing else in them changed.
- The license has one notice, and the credits name Dice Rolls as the inspiration.
- The tests compare with recorded answers, and the engine that gave them is not in the repository. A number that is not whole can have other last digits, because a power is not the same on every system.
- The notation page has `bonus(n)` and `penalty(n)`, the dice of Call of Cthulhu that come with diceglot 2.1.0. Nothing changes in the package.

## 2.0.0

2026-12-22

The first stable version: the Roll20 notation, for diceglot 2.0.0 or later. The versions before it were removed.

From here on, the package follows [semantic versioning](README.md#versions).
