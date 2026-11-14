import base from '@resqyn/config/eslint';

export default [
  ...base,
  {
    // Nest injects dependencies by constructor parameter type, so type-only imports break DI.
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
];
