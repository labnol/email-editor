# Developing

```bash
npm install
npm run dev           # the example page, using the source
npm run lint
npm test              # unit tests for the helpers
npm run test:browser  # builds, then runs the example page in Chromium with Playwright
npm run check         # all of the above, the formatting and the Cloud Run tests: run it before pushing
```

The browser tests need Playwright's Chromium (`npx playwright install chromium`). To use another Chromium, set `CHROMIUM_PATH`.

## Publishing

On an up-to-date `main` with nothing uncommitted, run:

```bash
npm version minor   # or patch, or major
```

It bumps the version, commits and tags it, pushes both, and creates the GitHub release with notes from the merged pull requests. The release starts `.github/workflows/publish.yml`, which checks the tag matches `package.json`, runs lint, the unit tests and the browser tests, and publishes with npm trusted publishing, so no npm token is stored anywhere.

If the workflow fails, the release exists but npm doesn't have the version. Fix the cause, then run it again by hand with `gh workflow run publish.yml`. To publish from your own machine instead, `npm publish --access public` runs the same checks first.

CI (`.github/workflows/ci.yml`) runs only by hand, from the Actions tab.
