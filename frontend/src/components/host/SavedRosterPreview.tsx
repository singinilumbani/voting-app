"use client";

import { useCallback, useEffect, useState } from "react";
import { M3Banner, M3Button } from "@/components/ui/primitives";
import { useT } from "@/lib/i18n";
import { stationsApi } from "@/lib/api/stations";
import { ApiError } from "@/lib/api/client";
import { sanitizeName } from "@/lib/shared/roster";
import { RosterStatusBadge } from "./RosterStatusBadge";

type SavedRoster = Awaited<ReturnType<typeof stationsApi.roster>>;

export function SavedRosterPreview({
  stationId,
  refreshKey = 0,
}: Readonly<{ stationId: string; refreshKey?: number }>) {
  const t = useT();
  const [data, setData] = useState<SavedRoster | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await stationsApi.roster(stationId, {
        page: 1,
        pageSize: 5,
      });
      setData(response);
      setError(null);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.key
          : "errors.roster.notConfigured",
      );
    } finally {
      setLoading(false);
    }
  }, [stationId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshKey]);

  return (
    <section className="roster-saved" aria-labelledby="roster-saved-title">
      <header className="roster-saved__header">
        <h2 id="roster-saved-title">{t("roster.savedTitle")}</h2>
        {data && (
          <span className="roster-saved__total">
            {t("roster.countTotal", { count: data.total })}
          </span>
        )}
        <M3Button
          type="button"
          variant="outlined"
          loading={loading}
          onClick={() => void load()}
        >
          {t("roster.refresh")}
        </M3Button>
      </header>
      {error && <M3Banner variant="error">{t(error)}</M3Banner>}
      {loading && !data && <p role="status">{t("roster.savedLoading")}</p>}
      {data && data.members.length === 0 && <p>{t("roster.savedEmpty")}</p>}
      {data && data.members.length > 0 && (
        <div className="roster-table-wrap">
          <table className="roster-table">
            <caption>{t("roster.savedTable")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("roster.name")}</th>
                <th scope="col">{t("roster.email")}</th>
                <th scope="col">{t("roster.invitationStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {data.members.slice(0, 5).map((member) => (
                <tr key={member.id}>
                  <td>{`${sanitizeName(member.firstName)} ${sanitizeName(member.lastName)}`}</td>
                  <td>{member.email}</td>
                  <td>
                    <RosterStatusBadge status={member.dispatchStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
