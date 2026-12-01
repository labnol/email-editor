import react from '@labnol/js-config/eslint/react';

// The preset already ignores every dist and node_modules folder
export default [
  // Claude Code's agent worktrees: whole copies of the repo
  { ignores: ['.claude/**'] },
  ...react,
  // The package supports React 18, so its source can't use React 19-only APIs (forwardRef is still needed)
  { files: ['src/**/*.{js,jsx}'], settings: { 'react-x': { version: '18' } } },
  // The browser tests run on Node
  { files: ['e2e/**/*.js'], languageOptions: { globals: { process: 'readonly' } } },
  // The sample upload server runs on Node, not in the browser
  {
    files: ['cloud-run/**/*.js'],
    languageOptions: { globals: { Buffer: 'readonly', console: 'readonly', process: 'readonly' } },
    // A server logs to the console; Cloud Run collects it
    rules: { 'no-console': 'off' },
  },
  // Apps Script has no modules: its globals are built in, and the page calls uploadImage through google.script.run
  {
    files: ['apps-script/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { PropertiesService: 'readonly', UrlFetchApp: 'readonly', Utilities: 'readonly' },
    },
    rules: { 'no-unused-vars': 'off' },
  },
  { files: ['**/*.{js,jsx}'], rules: { 'import-x/no-default-export': 'error' } },
  // Tool configs must default-export
  {
    files: ['*.config.js', 'example/*.config.js', 'sample/*.config.js'],
    rules: { 'import-x/no-default-export': 'off' },
  },
  // The demo page is a single entry file, not a module Fast Refresh needs to preserve
  { files: ['example/main.jsx'], rules: { 'react-refresh/only-export-components': 'off' } },
];
