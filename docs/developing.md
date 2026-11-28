# Developing

```bash
npm install
npm run dev           # the example page, using the source
npm run lint
npm test              # unit tests for the helpers
npm run test:browser  # builds, then runs the example page in Chromium with Playwright
```

The browser tests need Playwright's Chromium (`npx playwright install chromium`). To use another Chromium, set `CHROMIUM_PATH`.

## Publishing

Releases publish from GitHub Actions (`.github/workflows/publish.yml`) with npm trusted publishing, so no npm token is stored anywhere.

1. Bump the version and push it:

   ```bash
   npm version minor
   ```

   ```bash
   git push origin main --follow-tags
   ```

2. On GitHub, publish a release for that tag (for example `v1.2.0`). The workflow checks the tag matches `package.json`, runs lint, the unit tests and the browser tests, and publishes.

The workflow can also be run by hand from the Actions tab. To publish from your own machine instead, `npm publish --access public` runs the same checks first.
