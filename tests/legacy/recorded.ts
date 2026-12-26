/**
 * What the engine from before the first release gave for every case of the net, recorded before that engine left the
 * repository (decision DR7). A frozen file, and so are the two files of data it reads.
 *
 * `rolls.json.gz` has `answers`, each different one once, and `cases`, with the answer of each id. `pure.json.gz` has
 * the answers of the exports that do not roll, in the order of the inputs of `tests/legacy-pure.test.ts`.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

/** What `check` or `roll` gave. `draws` is how many numbers were taken from the source of the case; null when it is no function. */
export interface Recorded {
  fields: Record<string, unknown>;
  draws: number | null;
  loaderCalls: string[];
}

interface Rolls {
  answers: { check: Recorded; roll: Recorded }[];
  cases: Record<string, number>;
}

/** JSON has no NaN, no infinity and no -0. */
const revive = (_key: string, value: unknown): unknown => (typeof value === 'object' && value !== null && '$number' in value ? Number(value.$number) : value);

const read = (name: string): unknown => JSON.parse(gunzipSync(readFileSync(new URL(name, import.meta.url))).toString('utf8'), revive);

let rolls: Rolls | null = null;

/** The answers to the case `id`. A case that was not recorded is an error: nothing says what it should give. */
export function recordedCase(id: string): { check: Recorded; roll: Recorded } {
  rolls ??= read('./rolls.json.gz') as Rolls;
  if (!Object.hasOwn(rolls.cases, id)) throw new Error(`The case ${id} has no recorded answer.`);
  return rolls.answers[rolls.cases[id]];
}

let pure: Record<string, unknown[]> | null = null;

/** The answers of one comparison of the exports that do not roll. */
export function recordedPure(label: string): unknown[] {
  pure ??= read('./pure.json.gz') as Record<string, unknown[]>;
  if (!Object.hasOwn(pure, label)) throw new Error(`The comparison "${label}" has no recorded answers.`);
  return pure[label];
}
