// Tries the package as a program gets it: packs it, installs the file in an empty folder with the engine, and there reads its
// types and rolls. The tests use `src/`, so nothing else looks at what goes to npm.
//
//   node scripts/try-package.mjs          with the engine that is installed here
//   node scripts/try-package.mjs 2.6.0    with this version of it, from npm
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const folder = mkdtempSync(join(tmpdir(), 'try-package-'));
const { name } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const notation = name.replace('diceglot-', '');
const [version] = process.argv.slice(2);

/** Runs a command and gives what it says. One that fails ends the script. */
function run(command, args, cwd) {
  // On Windows npm is a `.cmd`, which needs a shell.
  const shell = process.platform === 'win32' && command === 'npm';
  const { status, stdout, stderr } = spawnSync(command, shell ? args.map((arg) => `"${arg}"`) : args, { cwd, encoding: 'utf8', shell });
  if (status === 0) return stdout;
  console.error(`${command} ${args.join(' ')}\n${stdout}${stderr}`);
  rmSync(folder, { recursive: true, force: true });
  process.exit(1);
}

/** Packs a folder and gives the path of the file. */
const pack = (from, ...more) => {
  run('npm', ['pack', '--pack-destination', folder, ...more], from);
  const { name, version } = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'));
  return join(folder, `${name}-${version}.tgz`);
};

const engine = version ? `diceglot@${version}` : pack(realpathSync(join(root, 'node_modules/diceglot')), '--ignore-scripts');
writeFileSync(join(folder, 'package.json'), '{ "private": true, "type": "module" }');
// An engine from npm has to be in the range that the package asks for. The one of a folder may not have its next version yet.
run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', ...(version ? ['--strict-peer-deps'] : ['--legacy-peer-deps']), pack(root), engine], folder);
writeFileSync(
  join(folder, 'try.ts'),
  `import { createEngine } from 'diceglot';
import type { Outcome } from 'diceglot';
import { ${notation} } from '${name}';

const outcome: Outcome = createEngine({ notation: ${notation} }).roll('4d6kh3');
if (outcome.notation !== '${notation}' || outcome.dice.length + outcome.breakdown.length === 0) throw new Error(outcome.text);
console.log(outcome.text);
`,
);
run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--module', 'nodenext', '--target', 'es2022', 'try.ts'], folder);
console.log(`${name} with ${version ?? 'the engine of this folder'}: ${run(process.execPath, ['try.ts'], folder).trim()}`);
rmSync(folder, { recursive: true, force: true });
