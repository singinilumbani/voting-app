# Performance

Date: 2026-12-12

## Analyzer and bundle checks

- Run `pnpm analyze` to build and write the Next 16 Turbopack analysis under
  `.next/diagnostics/analyze`.
- Run `pnpm check:budgets` for the shared-runtime-heavy build-manifest estimate.
- Run `pnpm build` followed by `pnpm check:roster-bundle` to verify that ExcelJS
  is absent from every route's first-load JavaScript and to record the roster
  wizard's first-load size.

## First-load JavaScript

| Route | Gzipped JS | Budget | Status |
| --- | ---: | ---: | --- |
| `/s/[publicId]/ballot` | 201.2 KB | 130 KB | Exceeds |
| `/s/[publicId]/vote` | 202.7 KB | 130 KB | Exceeds |
| `/host` | 211.0 KB | 220 KB | Pass |
| `/host/stations/new` | 227.3 KB | 220 KB | Exceeds |
| `/host/stations/[id]/edit` | 227.3 KB | 220 KB | Exceeds |
| `/host/stations/[id]/[tab]` | 227.4 KB | 220 KB | Exceeds |

Measurement is taken from `.next/diagnostics/route-bundle-stats.json`, which
Next.js 16 writes during `pnpm build`. `pnpm check:budgets` resolves each
route's `firstLoadChunkPaths`, gzip-compresses the chunk files, and records one
first-load JavaScript total per route. This is a blocking check when the build
diagnostic and every route chunk are present. Missing diagnostics are skipped
with an explicit message rather than guessed.

## Lighthouse

Run `pnpm lighthouse:local`. The command starts a local server with
`MOCK_PUBLIC_CONFIG=1`, refuses production mode, and runs mobile Lighthouse
for `/`, `/s/lighthouse/vote`, and `/s/lighthouse/ballot`.

Targets:

- Voter routes: about 130 KB gzipped.
- Host routes: about 220 KB gzipped.

ExcelJS is emitted in a lazy chunk and is absent from first-load JavaScript on
all 28 built routes. The parser is dynamically imported only when a Restricted
station uses the roster spreadsheet step.

## Lazy loading

- ThumbmarkJS is dynamically imported only by the Open-mode ballot flow.
- QR code rendering is dynamically imported for host share UI.
- ExcelJS is dynamically imported only by the Restricted roster spreadsheet
  parser.
- TanStack Query and mock initialization are hosted in `/host` and the landing
  auth route, not the public `/s/` layout.
- Global offline/session UI is behind a client-only dynamic wrapper.

## Images

- Candidate images use `next/image`.
- Cloudinary URLs use the named ballot thumbnail and blurred-placeholder
  transformations.
- Voter cards use a fixed aspect ratio and responsive `sizes`; below-the-fold
  images remain lazy-loaded.

## Fonts

- Commissioner is loaded once in the root layout.
- The subset is `latin`.
- `display: "swap"` is configured.
- The production build preloads the generated Commissioner WOFF2.

## Server cache and polling

- Public station config fetch uses `next: { revalidate: 30 }`.
- Analytics polling starts at 4 seconds and backs off to 30 seconds after
  failures.
- Invitation dispatch counts are polled every 5 seconds while queue jobs remain,
  and polling pauses while the browser tab is hidden.

## Roster parsing and requests

- CSV/XLSX parsing happens in the browser; spreadsheet files are never sent to
  the backend.
- Roster rows are sent as JSON in chunks of at most 500.
- The restricted-voter browser journey is skipped until the backend test email
  outbox is available; API-level integration coverage is expected from the
  integration pack.
