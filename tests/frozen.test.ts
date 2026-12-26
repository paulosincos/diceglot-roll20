/**
 * The files of the parity net that never change without an explicit decision.
 * `tests/legacy/frozen.json` lists the SHA-256 of each one. A frozen file is a
 * reference: it says what the engine from before the first release gave, and a change of the
 * API changes only `tests/legacy/adapter.ts`.
 *
 * Rules of the frozen files, checked below:
 * - none of them imports from `src/`: only from `recorded.ts`, `../engine.ts`,
 *   `types-0.1.1.ts` (which copies the types and imports nothing), `adapter.ts`
 *   or other frozen files;
 * - none of them names the old guide of the notations (the file in `docs/`
 *   that phase 7b deletes);
 * - none of them names the constants of limit of 0.1.1, not even in a comment:
 *   phase 2 checks with `git grep` that the names are gone from `src` and `tests`.
 *
 * A file of `tests/legacy/` that is neither in `frozen.json` nor in the list of
 * files left out here fails the test.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const ROOT = new URL('../', import.meta.url);
const frozen = JSON.parse(readFileSync(new URL('tests/legacy/frozen.json', ROOT), 'utf8')) as Record<string, string>;

/** The files of `tests/legacy/` that phases change on purpose. */
const LEFT_OUT = ['adapter.ts', 'intended-differences.json', 'extra-cases.json', 'floors.json', 'frozen.json', 'README.md'];

const sha = (path: string): string => createHash('sha256').update(readFileSync(new URL(path, ROOT))).digest('hex');

test('every frozen file is where frozen.json says and has the same bytes', () => {
  assert.ok(Object.keys(frozen).length >= 22, 'frozen.json lost files');
  for (const [path, hash] of Object.entries(frozen)) {
    assert.ok(existsSync(new URL(path, ROOT)), `${path} is in frozen.json and does not exist`);
    assert.equal(
      sha(path),
      hash,
      `${path} changed. It is a parity reference: change it only with a parity fix, explain it in the pull request and the changelog, and update tests/legacy/frozen.json in the same commit.`,
    );
  }
});

test('the five fixtures and the files of the net are frozen', () => {
  const must = [
    ...readdirSync(new URL('tests/fixtures/', ROOT))
      .filter((f) => f.endsWith('.json'))
      .map((f) => `tests/fixtures/${f}`),
    'tests/legacy/recorded.ts',
    'tests/legacy/rolls.json.gz',
    'tests/legacy/pure.json.gz',
    'tests/legacy/types-0.1.1.ts',
    'tests/legacy/helpers-0.1.1.ts',
    'tests/legacy/compare.ts',
    'tests/legacy/prng.ts',
    'tests/legacy/recorder.ts',
    'tests/legacy/extensions.ts',
    'tests/parity-roll20.test.ts',
    'tests/parity-diceroller.test.ts',
    'tests/parity-diceroller-source.test.ts',
    'tests/parity-notations.test.ts',
    'tests/notation-cases.test.ts',
    'tests/legacy-corpus.test.ts',
    'tests/legacy-pure.test.ts',
    'tests/legacy-canary.test.ts',
    'tests/frozen.test.ts',
  ];
  assert.equal(must.filter((path) => !(path in frozen)).join(', '), '');
  assert.equal(must.filter((path) => path.startsWith('tests/fixtures/')).length, 5);
});

test('every file of tests/legacy is frozen or left out on purpose', () => {
  const unknown = readdirSync(new URL('tests/legacy/', ROOT))
    .filter((file) => !(`tests/legacy/${file}` in frozen) && !LEFT_OUT.includes(file))
    .join(', ');
  assert.equal(unknown, '', 'These files of tests/legacy are neither in frozen.json nor left out. Freeze them or add them to the list of this test.');
});

test('the frozen TypeScript files import nothing from src and name nothing that is gone', () => {
  const fromSrc = /from ['"][^'"]*src\/|import\(['"][^'"]*src\//;
  // The names are built from pieces so that this file does not contain them.
  const limits = new RegExp(['DICE', 'RESULTS', 'NAME_DEPTH', 'NAMES', 'LENGTH', 'DEPTH'].map((name) => `MAX_${name}`).join('|'));
  const guide = new RegExp(`docs/${'syntax'}\\.md`);
  const problems: string[] = [];
  for (const path of Object.keys(frozen).filter((p) => p.endsWith('.ts'))) {
    const text = readFileSync(new URL(path, ROOT), 'utf8');
    if (fromSrc.test(text)) problems.push(`${path} imports from src`);
    if (limits.test(text)) problems.push(`${path} names a constant of limit of 0.1.1`);
    if (guide.test(text)) problems.push(`${path} names the old guide`);
  }
  assert.deepEqual(problems, []);
});
