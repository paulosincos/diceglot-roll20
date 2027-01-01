# diceglot-roll20

The Roll20 dice notation for [diceglot](https://github.com/paulosincos/diceglot), a dice engine for JavaScript and TypeScript: `4d6kh3`, `6d10>=8`, `{2d20kh1+5, 10}kh1`.

This is an independent project, not affiliated with, endorsed by or sponsored by Roll20. Roll20 is a trademark of its owner, and the name is used here only to say which notation this is.

## Install

```sh
npm install diceglot diceglot-roll20
```

It needs version 2 of diceglot, from 2.6.0 on.

## Use

Give the notation to the engine, alone or with others:

```ts
import { createEngine, obsidiandiceroller, random } from 'diceglot';
import { roll20 } from 'diceglot-roll20';

const engine = createEngine({ notation: [roll20, obsidiandiceroller] });

const outcome = engine.roll('4d6kh3', { random: random.seeded(42) });
outcome.text; // → '4d6kh3 = [1, 3, 5, 1d] = 9'
outcome.total; // → 9

engine.check('2d6', { notation: 'obsidiandiceroller' }).ok; // → true
```

| Export | What it is |
| --- | --- |
| `roll20` | the notation, for the `notation` of the engine |
| `isInlineRoll(text, options?)`, `findLinks(text, options?)` | tell an inline roll (`[[2d6]]`) from a table (`[[Weapons]]`), and find both in a text. The options are `functions`, `modifiers` and `limits`, so in a `filter` write `texts.filter((text) => isInlineRoll(text))` |
| `Link` | the type of what `findLinks` finds |
| `reviewFormula(formula)`, `Review`, `ReviewOptions` | deprecated: finds the formulas of the Dice Roller notation that mean something else here. It leaves in 3.0.0 |

`diceglot` is a peer dependency: the program and the notation must use the same copy of the engine.

## Versions

The package follows [semantic versioning](https://semver.org), at its own pace: its version says nothing about the one of the engine. The `peerDependencies` say which versions of `diceglot` it works with, now any 2.x from 2.6.0 on.

- **Major:** an export leaves or changes, a formula that was read is refused or means something else, the same random numbers give another result, or the package needs a new major version of `diceglot`.
- **Minor:** a new export, a new formula that is read, or a newer 2.x of `diceglot` is needed.
- **Patch:** a fix. A formula that did not do what the reference documents may change its result, and the [CHANGELOG](https://github.com/paulosincos/diceglot-roll20/blob/main/CHANGELOG.md) says so.

## Documentation

- [The notation](docs/notation.md): what can be written, the grammar and the parity with the reference.
- [Moving formulas](docs/moving-formulas.md) from the Dice Roller notation.
- [Safeguards](docs/safeguards.md), [decisions](docs/decisions.md) and [compromises](docs/compromises.md): the limits and the choices behind the code.
- [The guides of diceglot](https://github.com/paulosincos/diceglot/tree/main/docs): results, errors, limits, names, tables, dice from outside and editing a roll work here as in any notation.

## Development

The tests use [diceglot](https://github.com/paulosincos/diceglot) from a folder beside this one. Clone it there, run `npm ci && npm run build` in it, and then `npm ci` here.

They are only of this notation: what the engine does with any notation is tested there (decision [DR10](docs/decisions.md)).

```sh
npm run check   # types
npm run lint
npm test
npm run build
npm run test:coverage   # with the floors
npm run test:package    # the packed file, as a program gets it
```

## Credits and license

The parser is written with the public contract of diceglot, which was inspired by [Dice Rolls](https://github.com/perezamadorluisenrique-gif/dice-rolls) by Siulved54. It is under the [MIT license](https://github.com/paulosincos/diceglot-roll20/blob/main/LICENSE).

This is an independent project. It is not affiliated with, endorsed by or sponsored by Roll20, or by the owners of [Dice Roller](https://github.com/javalent/dice-roller), the Obsidian plugin whose formulas `reviewFormula` reads, or by the owners of Savage Worlds, Call of Cthulhu or Vampire: The Masquerade. These names are trademarks of their respective owners, and are used only to say which notations these are, and which games a function is for.
