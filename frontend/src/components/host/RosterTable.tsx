"use client";

import { useCallback, useEffect, useState } from "react";
import { M3Banner, M3Button, M3Select, M3TextField } from "@/components/ui/primitives";
import { ConfirmDialog, M3ModalDialog } from "@/components/ui/dialogs";
import { useT } from "@/lib/i18n";
import { stationsApi } from "@/lib/api/stations";
import { ApiError } from "@/lib/api/client";
import { sanitizeName, validateRosterRow } from "@/lib/shared/roster";

type Member = Readonly<{
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  dispatchStatus: "NOT_SENT" | "QUEUED" | "SENT" | "FAILED";
  hasVoted: boolean;
  lastDispatchError?: string | null;
}>;

type RosterData = Readonly<{
  members: readonly Member[];
  counts: {
    total: number;
    notSent: number;
    queued: number;
    sent: number;
    failed: number;
    voted: number;
  };
  total: number;
  page: number;
  pageSize: number;
}>;

export function RosterTable({
  stationId,
  stationStatus,
}: Readonly<{ stationId: string; stationStatus: string }>) {
  const t = useT();
  const locked = stationStatus.toUpperCase() !== "DRAFT";
  const canDispatch =
    stationStatus.toUpperCase() === "DRAFT" ||
    stationStatus.toUpperCase() === "OPEN";
  const [data, setData] = useState<RosterData | null>(null);
  const [search, setSearch] = useState("");
  const [dispatchStatus, setDispatchStatus] = useState<
    "NOT_SENT" | "QUEUED" | "SENT" | "FAILED" | ""
  >("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState<Member | null>(null);
  const [edit, setEdit] = useState({ firstName: "", lastName: "", email: "" });

  const load = useCallback(async () => {
    try {
      const response = await stationsApi.roster(stationId, {
        search,
        ...(dispatchStatus ? { dispatchStatus } : {}),
        page,
        pageSize: 25,
      });
      setData(response);
      setError(null);
    } catch (failure) {
      setError(
        failure instanceof ApiError ? failure.key : "errors.roster.notConfigured",
      );
    }
  }, [dispatchStatus, page, search, stationId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function resend(member: Member) {
    setBusy(true);
    setError(null);
    try {
      await stationsApi.resendInvitation(stationId, member.id);
      await load();
    } catch (failure) {
      setError(
        failure instanceof ApiError ? failure.key : "errors.dispatch.memberNotFound",
      );
    } finally {
      setBusy(false);
    }
  }

  function openEdit(member: Member) {
    setEditing(member);
    setEdit({
      firstName: sanitizeName(member.firstName),
      lastName: sanitizeName(member.lastName),
      email: member.email,
    });
  }

  async function saveEdit() {
    if (!editing) return;
    const validation = validateRosterRow({
      ...edit,
      firstName: sanitizeName(edit.firstName),
      lastName: sanitizeName(edit.lastName),
    });
    if (!validation.ok || !validation.value) {
      setError("errors.roster.validation");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await stationsApi.updateRosterMember(stationId, editing.id, validation.value);
      setEditing(null);
      await load();
    } catch (failure) {
      setError(
        failure instanceof ApiError ? failure.key : "errors.roster.createFailed",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteMember() {
    if (!deleting) return;
    setBusy(true);
    setError(null);
    try {
      await stationsApi.deleteRosterMember(stationId, deleting.id);
      setDeleting(null);
      await load();
    } catch (failure) {
      setError(
        failure instanceof ApiError ? failure.key : "errors.roster.memberNotFound",
      );
    } finally {
      setBusy(false);
    }
  }

  async function exportCsv() {
    try {
      const csv = await stationsApi.exportRosterCsv(stationId);
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "roster.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (failure) {
      setError(
        failure instanceof ApiError ? failure.key : "errors.roster.notConfigured",
      );
    }
  }

  return (
    <div className="roster-table-view">
      {locked && (
        <M3Banner variant="warning">{t("roster.lockedExplanation")}</M3Banner>
      )}
      {error && <M3Banner variant="error">{t(error)}</M3Banner>}
      {data && (
        <div className="roster-counts" aria-label={t("roster.counts")}>
          <span>{t("roster.countTotal", { count: data.counts.total })}</span>
          <span>{t("roster.countNotSent", { count: data.counts.notSent })}</span>
          <span>{t("roster.countQueued", { count: data.counts.queued })}</span>
          <span>{t("roster.countSent", { count: data.counts.sent })}</span>
          <span>{t("roster.countFailed", { count: data.counts.failed })}</span>
          <span>{t("roster.countVoted", { count: data.counts.voted })}</span>
        </div>
      )}
      <div className="roster-filters">
        <M3TextField
          label={t("roster.search")}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value);
            setPage(1);
          }}
        />
        <M3Select
          label={t("roster.statusFilter")}
          value={dispatchStatus}
          onChange={(event) =>
            setDispatchStatus(
              event.currentTarget.value as
                | "NOT_SENT"
                | "QUEUED"
                | "SENT"
                | "FAILED"
                | "",
            )
          }
          options={[
            { value: "", label: t("roster.allStatuses") },
            { value: "NOT_SENT", label: t("roster.status.notSent") },
            { value: "QUEUED", label: t("roster.status.queued") },
            { value: "SENT", label: t("roster.status.sent") },
            { value: "FAILED", label: t("roster.status.failed") },
          ]}
        />
        <M3Button type="button" variant="outlined" onClick={() => void exportCsv()}>
          {t("roster.exportCsv")}
        </M3Button>
      </div>
      <div className="roster-table-wrap">
        <table className="roster-table">
          <caption>{t("roster.memberTable")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("roster.name")}</th>
              <th scope="col">{t("roster.email")}</th>
              <th scope="col">{t("roster.invitationStatus")}</th>
              <th scope="col">{t("roster.hasVoted")}</th>
              <th scope="col">{t("roster.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {(data?.members ?? []).map((member) => (
              <tr key={member.id}>
                <td>{`${sanitizeName(member.firstName)} ${sanitizeName(member.lastName)}`}</td>
                <td>{member.email}</td>
                <td>
                  <span className={`roster-status roster-status--${member.dispatchStatus.toLowerCase()}`}>
                    {t(`roster.status.${member.dispatchStatus === "NOT_SENT" ? "notSent" : member.dispatchStatus.toLowerCase()}`)}
                  </span>
                </td>
                <td>{t(member.hasVoted ? "common.yes" : "common.no")}</td>
                <td>
                  <M3Button
                    type="button"
                    variant="outlined"
                    disabled={!canDispatch || busy}
                    onClick={() => void resend(member)}
                  >
                    {t("roster.resend")}
                  </M3Button>
                  <M3Button
                    type="button"
                    variant="surface"
                    disabled={locked}
                    onClick={() => openEdit(member)}
                  >
                    {t("common.edit")}
                  </M3Button>
                  <M3Button
                    type="button"
                    variant="destructive"
                    disabled={locked}
                    onClick={() => setDeleting(member)}
                  >
                    {t("common.delete")}
                  </M3Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && (
        <nav className="roster-pagination" aria-label={t("roster.pagination")}>
          <M3Button
            type="button"
            variant="outlined"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
          >
            {t("common.previous")}
          </M3Button>
          <span>{t("roster.page", { page, pages: Math.max(1, Math.ceil(data.total / data.pageSize)) })}</span>
          <M3Button
            type="button"
            variant="outlined"
            disabled={page >= Math.ceil(data.total / data.pageSize)}
            onClick={() => setPage((current) => current + 1)}
          >
            {t("common.next")}
          </M3Button>
        </nav>
      )}
      <M3ModalDialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={t("roster.editMember")}
        actions={
          <>
            <M3Button variant="outlined" onClick={() => setEditing(null)}>{t("common.cancel")}</M3Button>
            <M3Button loading={busy} onClick={() => void saveEdit()}>{t("common.save")}</M3Button>
          </>
        }
      >
        <M3TextField
          label={t("roster.firstName")}
          value={edit.firstName}
          onChange={(event) => {
            const firstName = event.currentTarget.value;
            setEdit((current) => ({ ...current, firstName }));
          }}
        />
        <M3TextField
          label={t("roster.lastName")}
          value={edit.lastName}
          onChange={(event) => {
            const lastName = event.currentTarget.value;
            setEdit((current) => ({ ...current, lastName }));
          }}
        />
        <M3TextField
          label={t("roster.email")}
          value={edit.email}
          type="email"
          onChange={(event) => {
            const email = event.currentTarget.value;
            setEdit((current) => ({ ...current, email }));
          }}
        />
      </M3ModalDialog>
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void deleteMember()}
        title={t("roster.deleteTitle")}
        description={t("roster.deleteDescription")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("common.delete")}
      />
    </div>
  );
}
