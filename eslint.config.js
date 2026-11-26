import react from '@labnol/js-config/eslint/react';

export default [
  { ignores: ['dist/**', 'example/dist/**'] },
  ...react,
  { files: ['**/*.{js,jsx}'], rules: { 'import-x/no-default-export': 'error' } },
  // Tool configs must default-export
  { files: ['*.config.js', 'example/*.config.js'], rules: { 'import-x/no-default-export': 'off' } },
  // The demo page is a single entry file, not a module Fast Refresh needs to preserve
  { files: ['example/main.jsx'], rules: { 'react-refresh/only-export-components': 'off' } },
];
