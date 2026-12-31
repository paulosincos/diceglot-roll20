# The recorded reference

The parity net rolls every case on the current engine and compares it with a
recorded answer: what the engine from before the first release gave for the
same case, with the same random numbers. That engine is not here (decision
DR7), only its answers.

Only the cases of the Roll20 notation run here (decision DR10). The files also
have the ones of the Dice Roller notation and of the narrative dice, which are
for the packages of those notations.

The answers are **never edited**, and cannot be made again. The rules of the frozen files are in the
comment at the top of `tests/frozen.test.ts`, and each file of this folder
says what it is in its own first comment:

- `rolls.json.gz` and `pure.json.gz`: the answers, of the rolls and of the
  functions that only read a text. `recorded.ts` finds the one of a case. A
  case with no recorded answer is an error, so a new case needs a test of its
  own, outside the net.
- `types-0.1.1.ts` and `api-0.1.1.md`: the types of the first engine (copied,
  so that nothing imports `src/`) and its API report.
- `adapter.ts`: the only file of the net that knows the current API. It only
  renames and reorganizes fields, and throws `Inexpressible` for what the
  current API no longer takes. Not frozen.
- `compare.ts`: the comparer, with the format of a case and the schema of
  `intended-differences.json` (every field of `match` and every key of
  `expect`).
- `cases.ts`: which cases are of this package.
- `prng.ts`, `recorder.ts`, `extensions.ts`, `resources.ts`, `generate.ts` and
  `helpers-0.1.1.ts`: the seeds, the recording table, the external functions
  and modifiers, the corpus of features, the fuzz and the helpers of the
  parity tests.
- `intended-differences.json`: the authorized differences (safeguard S42).
  A new entry needs a decision of its own (`docs/decisions.md`).
- `extra-cases.json`: cases that a person wrote. `floors.json`: the floors of coverage and of the number of tests
  (S43). `frozen.json`: the hash of each frozen file (S11).

Some comments of the frozen files cite phases and a plan (`plan/`): they are
the steps in which the first release was made, and the plan is not needed to
read them.

## The fuzz

`generate.ts` makes formulas with one grammar for each notation, and
`legacy-fuzz.test.ts` rolls the ones of this notation among the 3000 of one
seed, which are the recorded ones.
