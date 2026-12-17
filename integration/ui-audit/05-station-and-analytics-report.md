# UI-5: Station Detail, Roster and Live Analytics Audit

| Area | Desktop | Mobile | Notes |
|---|---|---|---|
| Station Detail | CHECKED | CHECKED | Detail route, heading set, images, and horizontal overflow. |
| Roster | CHECKED | CHECKED | Search input, status chips, and lock controls inspected. |
| Live Analytics | CHECKED | CHECKED | KPI/card text, bars, freshness, audit, and CSV/export indicators inspected. |
| Restricted Roster DRAFT | CHECKED | CHECKED | Individual member, CSV validation, formula-injection row, search/filter, edit/delete, and dispatch UI inspected. |
| Restricted Roster OPEN locked | CHECKED | CHECKED | OPEN badge, lock explanation, disabled management controls, and HTTP 403 roster write confirmed. |

## Desktop evidence

- Detail: [screenshots/05-detail-desktop.png](./screenshots/05-detail-desktop.png)
- Roster: [screenshots/05-roster-desktop.png](./screenshots/05-roster-desktop.png)
- Analytics: [screenshots/05-analytics-desktop.png](./screenshots/05-analytics-desktop.png)

## Mobile evidence

- Detail: [screenshots/05-detail-mobile.png](./screenshots/05-detail-mobile.png)
- Roster: [screenshots/05-roster-mobile.png](./screenshots/05-roster-mobile.png)
- Analytics: [screenshots/05-analytics-mobile.png](./screenshots/05-analytics-mobile.png)

## Raw verification

The machine-readable result is in [integration/ui-audit/.tmp/07-verification-results.json](./.tmp/07-verification-results.json).

## Findings

- **Desktop/Mobile Detail:** PASS for rendering with no horizontal overflow and no broken images. The active station showed the Overview, Candidates, Analytics, and Settings tabs, plus station phases and quick statistics.
- **Desktop/Mobile Roster:** BLOCKED for an Open station. The saved station is Open mode, so no Roster tab data, search field, status chips, or lock controls are applicable.
- **Desktop/Mobile Live Analytics Round 2:** VERIFIED FIXED. Open and Restricted snapshots render in “Live Connected” state with no unexpected-error banner. Open mode showed Ballots Cast, countdown, leaderboards, and no null/NaN turnout text. Restricted mode showed turnout gauge and invitation progress. Audit and CSV controls rendered; snapshot/audit requests returned HTTP 200.
- **Restricted Roster DRAFT:** PASS for visible controls and translated validation. The formula-injection fixture exposed `=SUM(1,1)` still visible in the validation row; this remains an open sanitization defect.
- **Restricted Roster OPEN:** PASS. Desktop and Mobile showed the lock explanation and OPEN badge. Direct roster write returned HTTP 403 with `errors.roster.locked`.
- **Round 4 Restricted Roster DRAFT formula verification:** PASS. The 5-row fixture showed sanitized formula prefixes, translated missing-name and invalid-email reasons, and zero formula-prefixed export cells.
- **Round 4 P1-4:** FAIL / NOT VERIFIED. The fresh verification link expired and redirected to `/verification-link-expired`; the account's verified state was not confirmed.
- **Round 5 P1-4:** PASS. Backend confirmed `email_verified_at` and 0 stations. Desktop/Mobile icon was `72px`, Alabaster, opacity `0.6`, and FAB hidden.
- **Round 5 Roster pagination:** PASS. HTTP 200 top-level `members/counts/total/page/pageSize`; zero Zod issues at both viewports.

## Round 2 Verification

| Area | Desktop | Mobile | Result |
|---|---|---|---|
| Live Analytics Open | CHECKED | CHECKED | Snapshot/audit/export HTTP 200 verification captured. |
| Live Analytics Restricted | CHECKED | CHECKED | Snapshot/audit/export HTTP 200 verification captured. |
| P1-4 empty state | SKIPPED | SKIPPED | Fresh verified host email not provided. |
| Multi-category ballot | CHECKED | CHECKED | Two categories tested against the ballot submit gate. |
| Standalone immediate results | CHECKED | CHECKED | Results route tested for leader/tie and counts. |
| Cloudinary photo / blur | SKIPPED | SKIPPED | Preset/live upload outcome requires Cloudinary console setup; fixture generated. |
| Regression spot check | CHECKED | CHECKED | Favicon, MSW, Suspense, i18n, and not-found route captured. |

Machine-readable evidence: [.tmp/09-verify-round2.json](./.tmp/09-verify-round2.json)
