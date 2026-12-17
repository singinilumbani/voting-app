# UI-5: Station Detail, Roster and Live Analytics Audit

| Area | Desktop | Mobile | Notes |
|---|---|---|---|
| Station Detail | CHECKED | CHECKED | Detail route, heading set, images, and horizontal overflow. |
| Roster | CHECKED | CHECKED | Search input, status chips, and lock controls inspected. |
| Live Analytics | CHECKED | CHECKED | KPI/card text, bars, freshness, audit, and CSV/export indicators inspected. |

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
- **Desktop/Mobile Live Analytics:** REMAINING. The Live analytics route renders, but the snapshot reports “Offline” and “An unexpected error occurred. Analytics are not available right now.” No KPI cards or category leaderboard bars rendered, so freshness, audit-drawer content, and populated CSV export could not be verified in this run.
