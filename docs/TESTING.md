# Validation baseline

Run with Node.js 24, npm 11, Python 3.12, TypeScript 7, Vite 8 and the dependency versions locked in package-lock.json:

~~~
npm ci
npm test
npm run build
npm run test:e2e
~~~

Current baseline:

- Vitest: 27 passed across 6 files.
- Production build: passed.
- Playwright / system Chromium: 6 passed (desktop sections and theme, mobile navigation, local worker CBZ→XTCH and actual output inspector, compression-only byte preservation, public CORS page→EPUB, and locked firmware state).

Installer unit tests cover unauthenticated manifests, incorrect image chip IDs, exact partition profiles, selected model mismatch, unknown layouts, interrupted writes and failed readback verification. A mocked esptool-js transport verifies the diagnostic's read-only table read and browser-without-Web-Serial error. No real device or physical flash write is used.

tests/fixtures/synthetic-page.png is the deterministic local raster fixture. The XTC/XTCH tests assert golden byte vectors and finished-book header/table/page decoding. package-lock.json pins npm inputs; dist/ is built from source and intentionally ignored.
