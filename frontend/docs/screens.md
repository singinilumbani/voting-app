# Routes and screens

| Route                            | Screen                    | Status                                                                                                           |
| -------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/`                              | Public landing            | UNIMA/non-SRC societies, churches, SACCOs, award hosts and SMEs; auth dialog, poll-link entry, Terms and Privacy |
| `/terms`                         | Terms of Use              | Placeholder legal page                                                                                           |
| `/privacy`                       | Privacy Policy            | Placeholder legal page                                                                                           |
| `/forgot-password`               | Password recovery         | Neutral request to the host auth API                                                                             |
| `/check-email`                   | Recovery confirmation     | Does not reveal whether an account exists                                                                        |
| `/reset-password`                | Reset password            | Uses the one-time token from the email link                                                                      |
| `/reset-success`                 | Reset complete            | Sign-in link                                                                                                     |
| `/reset-link-expired`            | Expired reset link        | Request a fresh reset link                                                                                       |
| `/verify-email-pending`          | Verification pending      | Reached only after signup reports HTTP 202; resend is unavailable in the documented API                          |
| `/verify-email`                  | Verify email              | Calls the verification endpoint with the email token                                                             |
| `/verify-email-verified`         | Verification success      | Sign-in link                                                                                                     |
| `/verification-link-expired`     | Expired verification link | Shown for an invalid or expired verification token                                                               |
| `/host`                          | Host dashboard            | Empty and populated states, station filters/search, account warnings, and draft resume                           |
| `/host/stations/new`             | Station setup wizard      | DRAFT setup for group details, optional host logo, categories and nominees with signed staging uploads; temporary roster stub for Restricted; launch and voting window |
| `/host/stations/[id]`            | Station detail overview   | Phase timeline, quick stats, public link/QR, activity, and contextual status action                              |
| `/host/stations/[id]/overview`   | Station detail overview   | Overview tab route                                                                                               |
| `/host/stations/[id]/candidates` | Station candidates        | Candidate controls follow DRAFT and read-only rules after OPEN/CLOSED/ARCHIVED |
| `/host/stations/[id]/analytics`  | Live analytics            | Waiting/live/final states, turnout and ballot KPIs, countdown, leader/tie leaderboards, polling status, station-wide check-in activity, and CSV export |
| `/host/stations/[id]/settings`   | Station settings          | Results visibility, abstain option, and cancellation; no mobile-only gate or registration controls |
| `/host/stations/[id]/edit`       | Edit station wizard       | Resume an existing DRAFT station setup                                                                           |
| `/host/profile`                  | Host profile              | Profile, password, tier, export, and account deletion actions                                                    |
| `/host/billing`                  | Host billing              | Beta-disabled notice or current plan, Pay-per-use, Premium monthly/annual, payment states, providers, and receipts |
| `/s/[publicId]`                  | Public station            | Cached public station config; DRAFT/OPEN/CLOSED/ARCHIVED/CANCELLED routing |
| `/s/[publicId]/vote`             | Voter entry               | Temporary Restricted sign-in stub; Open (Mode B) device/fingerprint ballot entry |
| `/s/[publicId]/ballot`           | Open (Mode B) ballot      | Shared two-column candidate cards, abstain, draft, review, submit, and offline notice |
| `/s/[publicId]/success`          | Voting confirmation       | Submission confirmation, voting end time, immediate redirect or concealed waiting state |
| `/s/[publicId]/results`          | Public live/final results | Read-only leaderboards, tie badges, waiting/final states, and Public Poll verification label |
| `/dev/components`                | Component Sheet           | Development-only component and state showcase                                                                    |
| `/maintenance`                   | Maintenance notice        | Temporary service availability notice                                                                            |
| `/offline`                       | Offline notice            | Connection recovery guidance                                                                                     |
| Not found                        | 404                       | Shared missing-page state                                                                                        |
| Forbidden                        | 403                       | Next.js forbidden boundary state                                                                                     |

Host and public routes include route-level loading/error shells and metadata titles;
Provider badges use translated text while payment brands are deferred to approved backend/payment configuration.
| Error boundary                   | 500                       | Shared retryable error state                                                                                     |

Frontend CI and beta deployment setup are templates and documents under
`ci/github-workflows/` and `docs/`.

Accessibility and performance evidence is documented in
`docs/accessibility.md` and `docs/performance.md`.

End-to-end route and journey coverage is defined in `e2e/`; it is not part of
the unit-test command.

The frontend uptime route is `/api/health`.
