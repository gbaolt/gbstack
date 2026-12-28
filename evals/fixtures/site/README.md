# Atlas

Atlas is the public dashboard for transport projects. It needs Node 22 or later and has no dependencies.

- `npm start` serves the app on http://localhost:4173.
- `npm test` runs the tests.
- `npm run browser` drives the app in Chrome. See `.agents/skills/verify/SKILL.md`.
- `ATLAS_CHANNEL` selects the build: `stable` or `nightly`.
- `npm run release -- nightly` prints the version and tag for a nightly build.

Pull requests target `main`.
