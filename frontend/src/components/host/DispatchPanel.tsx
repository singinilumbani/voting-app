"use client";

import { useCallback, useEffect, useState } from "react";
import { M3Banner, M3Button, M3Card } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialogs";
import { useT } from "@/lib/i18n";
import { stationsApi } from "@/lib/api/stations";
import { ApiError } from "@/lib/api/client";
import { usePollingInterval } from "@/lib/polling";

type DispatchStatus = Readonly<{
  counts: Readonly<{
    total: number;
    notSent: number;
    queued: number;
    sent: number;
    failed: number;
  }>;
  queuePending: boolean;
  estimatedDailyCapacity: number;
}>;

export function DispatchPanel({
  stationId,
  stationStatus,
}: Readonly<{ stationId: string; stationStatus: string }>) {
  const t = useT();
  const visibleInterval = usePollingInterval(5_000);
  const canDispatch =
    stationStatus.toUpperCase() === "DRAFT" ||
    stationStatus.toUpperCase() === "OPEN";
  const [status, setStatus] = useState<DispatchStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [failedMembers, setFailedMembers] = useState<
    readonly { id: string; firstName: string; lastName: string }[]
  >([]);

  const loadStatus = useCallback(async () => {
    try {
      const response = await stationsApi.invitationStatus(stationId);
      setStatus(response);
      if (response.counts.failed > 0) {
        const roster = await stationsApi.roster(stationId, {
          dispatchStatus: "FAILED",
          page: 1,
          pageSize: 100,
        });
        const failed = [...roster.members];
        const pageCount = Math.ceil(roster.total / roster.pageSize);
        for (let page = 2; page <= pageCount; page += 1) {
          const nextPage = await stationsApi.roster(stationId, {
            dispatchStatus: "FAILED",
            page,
            pageSize: 100,
          });
          failed.push(...nextPage.members);
        }
        setFailedMembers(
          failed.map((member) => ({
            id: member.id,
            firstName: member.firstName,
            lastName: member.lastName,
          })),
        );
      } else {
        setFailedMembers([]);
      }
      setError(
        response.estimatedDailyCapacity === 0
          ? "errors.dispatch.notConfigured"
          : null,
      );
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.key
          : "errors.internal",
      );
    }
  }, [stationId]);

  useEffect(() => {
    queueMicrotask(() => void loadStatus());
  }, [loadStatus]);

  useEffect(() => {
    if (!visibleInterval) return;
    if (!status?.queuePending) return;
    const timer = window.setInterval(() => void loadStatus(), visibleInterval);
    return () => window.clearInterval(timer);
  }, [visibleInterval, status?.queuePending, loadStatus]);

  async function dispatch() {
    setBusy(true);
    setError(null);
    try {
      await stationsApi.dispatchInvitations(stationId);
      await loadStatus();
      setConfirmOpen(false);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.key
          : "errors.internal",
      );
    } finally {
      setBusy(false);
    }
  }

  async function resend(memberId: string) {
    setBusy(true);
    setError(null);
    try {
      await stationsApi.resendInvitation(stationId, memberId);
      await loadStatus();
      setFailedMembers((current) =>
        current.filter((member) => member.id !== memberId),
      );
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.key
          : "errors.dispatch.memberNotFound",
      );
    } finally {
      setBusy(false);
    }
  }

  const total = status?.counts.total ?? 0;
  const sentPercent =
    total > 0 ? Math.round(((status?.counts.sent ?? 0) / total) * 100) : 0;

  return (
    <M3Card className="dispatch-panel">
      {error && <M3Banner variant="error">{t(error)}</M3Banner>}
      {stationStatus.toUpperCase() === "DRAFT" && (
        <M3Banner variant="info">{t("dispatch.rosterLockWarning")}</M3Banner>
      )}
      {stationStatus.toUpperCase() === "OPEN" && (
        <M3Banner variant="warning">{t("roster.lockedExplanation")}</M3Banner>
      )}
      {status && (
        <>
          <div className="dispatch-progress">
            <progress
              value={status.counts.sent}
              max={Math.max(1, total)}
              aria-label={t("dispatch.progress")}
            />
            <span>{sentPercent}%</span>
          </div>
          <div className="dispatch-counts" aria-live="polite">
            <span>{t("dispatch.notSent", { count: status.counts.notSent })}</span>
            <span>{t("dispatch.queued", { count: status.counts.queued })}</span>
            <span>{t("dispatch.sent", { count: status.counts.sent })}</span>
            <span>{t("dispatch.failed", { count: status.counts.failed })}</span>
          </div>
          {status.estimatedDailyCapacity > 0 && (
            <M3Banner variant="info">
              {t("dispatch.capacity", {
                count: status.estimatedDailyCapacity,
              })}
            </M3Banner>
          )}
        </>
      )}
      <M3Button
        type="button"
        loading={busy}
        disabled={
          stationStatus.toUpperCase() !== "DRAFT" &&
          stationStatus.toUpperCase() !== "OPEN"
        }
        onClick={() => setConfirmOpen(true)}
      >
        {t("dispatch.dispatchInvitations")}
      </M3Button>
      {failedMembers.length > 0 && (
        <section aria-labelledby="dispatch-failed-title">
          <h2 id="dispatch-failed-title">{t("dispatch.failedInvitations")}</h2>
          <ul>
            {failedMembers.map((member) => (
              <li key={member.id}>
                {`${member.firstName} ${member.lastName}`}
                <M3Button
                  type="button"
                  variant="outlined"
                  disabled={busy || !canDispatch}
                  onClick={() => void resend(member.id)}
                >
                  {t("roster.resend")}
                </M3Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void dispatch()}
        title={t("dispatch.confirmTitle")}
        description={t("dispatch.confirmDescription")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("dispatch.dispatchInvitations")}
      />
    </M3Card>
  );
}
