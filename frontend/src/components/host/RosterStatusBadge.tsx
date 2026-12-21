import { useT } from "@/lib/i18n";

export type RosterDispatchStatus = "NOT_SENT" | "QUEUED" | "SENT" | "FAILED";

const statusKey: Readonly<Record<RosterDispatchStatus, string>> = {
  NOT_SENT: "roster.status.notSent",
  QUEUED: "roster.status.queued",
  SENT: "roster.status.sent",
  FAILED: "roster.status.failed",
};

export function RosterStatusBadge({
  status,
}: Readonly<{ status: RosterDispatchStatus }>) {
  const t = useT();
  return (
    <span className={`roster-status roster-status--${status.toLowerCase()}`}>
      {t(statusKey[status])}
    </span>
  );
}
