import tseslint from 'typescript-eslint';

// Initial correctness gate. Angular compilation owns types/templates; Prettier owns style.
// Add broader rule sets only after reviewing their baseline, not by suppressing findings.
const correctness = {
  'constructor-super': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-debugger': 'error',
  'no-dupe-args': 'error',
  'no-dupe-else-if': 'error',
  'no-dupe-keys': 'error',
  'no-duplicate-case': 'error',
  'no-self-assign': 'error',
  'no-sparse-arrays': 'error',
  'no-this-before-super': 'error',
  'no-unreachable': 'error',
  'no-unsafe-finally': 'error',
  'use-isnan': 'error',
  'valid-typeof': 'error',
};

export default [
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      '.angular/**',
      'output/**',
      'tmp/**',
      'public/**',
      'mockups/**',
    ],
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    },
    rules: correctness,
  },
  { files: ['test/**/*.mjs', 'tools/**/*.{js,cjs,mjs}', '*.mjs'], rules: correctness },
];
