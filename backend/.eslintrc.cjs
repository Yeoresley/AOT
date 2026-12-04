module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  env: {
    es2021: true,
    node: true,
  },
  ignorePatterns: ['dist/**', 'node_modules/**'],
  rules: {
    'no-unused-vars': 'off',
    'no-undef': 'off',
  },
};
