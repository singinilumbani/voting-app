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

The current build reports these first-load sizes from the route chunk manifest:

| Route                                      |         Uncompressed JS |    Gzipped JS |
| ------------------------------------------ | ----------------------: | ------------: |
| `/host/stations/new` (roster wizard)       | 771,804 bytes (754 KiB) | 231,328 bytes |
| `/host/stations/[id]/edit` (roster wizard) | 771,804 bytes (754 KiB) | 231,328 bytes |

These totals sum each route's first-load chunk files, including shared runtime
chunks. The separate `pnpm check:budgets` build-manifest estimate reports
168 KB gzipped for the ballot, host dashboard, and wizard routes; it is not
equivalent to route-level transfer size and is not a blocking budget assertion.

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
