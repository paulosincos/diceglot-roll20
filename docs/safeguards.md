# Safeguards

A safeguard is a decision that limits something for security, stability, performance, memory, parity or compatibility. Never loosen or remove one on the way to something else, not even to make a test pass. Changing one is a decision of its own, in [decisions.md](decisions.md), that cites its id.

The ids are the ones of [diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/safeguards.md), where the engine keeps its own: the limits of dice, steps and output, the checks of the tree and of the sources hold here too, and are not repeated.

| Id | Rule | Why | Where | Guarded by |
| --- | --- | --- | --- | --- |
| S5, S21 | The parser refuses a formula over `limits.length` with `tooLong` before it does anything else. | A long text must cost nothing, even to a program that calls `read` by itself. | `src/parser.ts` | `tests/options.test.ts`, "a formula of 1 000 000 characters is refused at once, before it is read" |
| S6 | An expression has at most `limits.depth` levels of parentheses, groups, signs, calls and inline rolls. Past it, `tooDeep`. | The parser calls itself for each level, and the stack of JavaScript ends. | `src/parser.ts` | `tests/parser.test.ts`, `tests/inline.test.ts` |
| S7 | The largest number that can be written is 1 000 000 000, the column of a table included. | Larger numbers lose precision or make loops with no end. | `src/parser.ts` | `tests/parser.test.ts`, `tests/tables.test.ts` |
| S10 | The number and the order of the random numbers of a formula do not change within a major version. | The same seed must give the same roll. | `tests/legacy/compare.ts` | `tests/legacy-canary.test.ts`, "a source that skips a draw is seen" |
| S11 | `tests/legacy/frozen.json` has the SHA-256 of the fixtures, of the recorded answers, of the comparer, of the generator and of the parity tests. | They say what the reference does. If a change could edit them, it could make a mistake pass. | `tests/legacy/frozen.json` | `tests/frozen.test.ts` |
| S22 | A chain of operators is walked with a list of what is left, never with a call for each level. | A chain of thousands of terms would end the stack. | `src/parser.ts`, `src/review.ts` | `tests/options.test.ts`, "one chain of 4990 terms rolls alone, in a group, in repeat and in a table cell, and the review does not overflow" |
| S41 | The notation reads as Roll20: rules 1 to 3 of [the parity](notation.md#parity-with-roll20). `d66` is a die of 66 faces, and `d66%` is an error, because `%` is the remainder. | A person must get the same result from the same dice. | `src/parser.ts`, `src/modifiers.ts` | `tests/parity-roll20.test.ts`, `tests/notation-cases.test.ts`, `tests/legacy-resources.test.ts` |
| S42 | A difference between a recorded answer and the current engine passes only through an entry of `tests/legacy/intended-differences.json`, in the strict schema of `compare.ts`. | A list that is easy to widen would hide a mistake. | `tests/legacy/compare.ts`, `tests/legacy/adapter.ts` | `tests/legacy-canary.test.ts` |
| S43 | The coverage of `src/`, as a whole and by file, and the number of tests have floors that never go down. | A test that leaves is a rule that nobody checks. | `scripts/coverage.mjs`, `tests/legacy/floors.json` | the CI |
