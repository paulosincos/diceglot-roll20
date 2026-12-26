# Decisions

The choices of design of this package. An id is never reused, and a decision changes only by a new one that names it.

| Id | Decision |
| --- | --- |
| DR1 | The notation is a package of its own and uses only the public contract of diceglot ([writing a notation](https://github.com/paulosincos/diceglot/blob/main/docs/guides/writing-a-notation.md)). `diceglot` is a peer dependency, so the notation and the program share one copy of the engine and of its `DiceError`. |
| DR2 | A formula that the reference documents gives the same total, the same kept dice and the same highlight. What the reference refuses may be an extension; what it cuts in silence is an error or an extension, never another value. |
| DR3 | Every example and every roll of the tests is our own: the totals of `documented` are worked out by hand from the rules of the reference, and the ones of `generated` come from the frozen engine with dice from a seed. |
| DR4 | The parity tests run through `tests/legacy/adapter.ts`, the only file of the net that knows the current API, against the frozen engine. The frozen engine calls the Dice Roller notation `diceroller`; the adapter changes the name. |
| DR5 | The net also runs the Dice Roller notation and the narrative dice, because a saved formula of one can be inside a formula of the other. |
| DR6 | The package follows [semantic versioning](https://github.com/paulosincos/diceglot-roll20/blob/main/README.md#versions) from 2.0.0 on, at its own pace. It starts at 2.0.0 with the stable version of the engine, and after that the two numbers are not kept equal: `peerDependencies` says which engine it works with. A new major version of the engine is a major version here too, because the program has to change it. |
| DR7 | The parity net compares with recorded answers, and the engine that gave them is not in the repository. It changes DR3, DR4 and the safeguards S11 and S42 in what they say of a frozen engine: 46 251 cases were recorded once, with every total, die, step and random number, and a case that was not recorded is an error. The fuzz with other seeds is gone with that engine; the same case is still rolled by `roll`, `rollAsync` and `rollDice`, which must agree. |
