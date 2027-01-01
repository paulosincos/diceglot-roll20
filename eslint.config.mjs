import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// A program translates an error by its code, so none is only a text (S70 of diceglot).
const TEXT = ':matches(Literal, TemplateLiteral, BinaryExpression)';
const GIVES_ERROR = ':matches(NewExpression[callee.name="DiceError"], CallExpression[callee.name="textMessage"], CallExpression[callee.property.name="fail"])';

export default tseslint.config(
  { ignores: ['dist/**', 'temp/**', '**/*.mjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  { languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } } },
  // `test` of node:test gives a promise that the runner waits for.
  { files: ['tests/**/*.ts'], ...tseslint.configs.disableTypeChecked },
  { files: ['src/**/*.ts'], rules: { 'no-restricted-syntax': ['error', { selector: `${GIVES_ERROR} > ${TEXT}, ${GIVES_ERROR} > ConditionalExpression > ${TEXT}.consequent, ${GIVES_ERROR} > ConditionalExpression > ${TEXT}.alternate`, message: 'An error needs a code of its own, message(code, values). When diceglot has none that fits, add it there first.' }] } },
);
