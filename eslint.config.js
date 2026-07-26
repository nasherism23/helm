const expoConfig = require('eslint-config-expo/flat');
const prettier = require('eslint-config-prettier');

module.exports = [
  ...expoConfig,
  prettier,
  {
    ignores: [
      'node_modules/**',
      '.expo/**',
      'dist/**',
      'web-build/**',
      'coverage/**',
      'ios/**',
      'android/**',
    ],
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      // AGENTS section 9: no `any` without a comment justifying it.
      // Opt out per line with an eslint-disable that carries the reason.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: [
      'theme/tokens.ts',
      'src/theme/tokens.ts',
      'src/theme/tokens.colors.js',
      'src/theme/tokens.colors.d.ts',
      'app.config.js',
      '**/*.test.ts',
      '**/*.test.tsx',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
          message:
            'Raw hex colors are not allowed outside theme/tokens.ts. Import from @/theme/tokens.',
        },
        {
          selector:
            'TemplateElement[value.raw=/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})/]',
          message:
            'Raw hex colors are not allowed outside theme/tokens.ts. Import from @/theme/tokens.',
        },
      ],
    },
  },
];
