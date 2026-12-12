"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { usePublicStation } from "@/components/voter/PublicStationContext";
import { votingApi } from "@/lib/api/voting";
import { ApiError } from "@/lib/api/client";
import { readResultsAccessToken } from "@/lib/voter/ballot-storage";
import {
  M3Banner,
  M3Card,
  SkeletonLoader,
  StatusBadge,
} from "@/components/ui/primitives";
import { useT } from "@/lib/i18n";

type ResultCategory = Awaited<ReturnType<typeof votingApi.results>>[number];

export function ResultsCategory({
  category,
}: Readonly<{ category: ResultCategory }>) {
  const t = useT();
  const abstainResult = category.results.find(
    (result) => result.candidateId === "ABSTAIN",
  );
  const abstentions = category.abstentions ?? abstainResult?.count;
  const candidateResults = category.results.filter(
    (result) => result.candidateId !== "ABSTAIN",
  );
  const total =
    candidateResults.reduce((sum, item) => sum + item.count, 0) +
    (abstentions ?? 0);
  const highestCount = Math.max(
    0,
    ...candidateResults.map((item) => item.count),
    abstentions ?? 0,
  );
  const abstentionPercentage =
    abstentions !== undefined && total > 0
      ? (abstentions / total) * 100
      : 0;

  return (
    <M3Card as="section" className="voter-results__category">
      <h2>{category.title}</h2>
      <ol className="analytics-leaderboard">
        {category.candidates.map((candidate) => {
          const count =
            candidateResults.find(
              (item) => item.candidateId === candidate.id,
            )?.count ?? 0;
          const tied =
            count > 0 &&
            highestCount > 0 &&
            candidateResults.filter((item) => item.count === highestCount)
              .length > 1 &&
            count === highestCount;
          const leader = count === highestCount && count > 0;
          const percentage = total > 0 ? (count / total) * 100 : 0;
          return (
            <li
              className="analytics-leaderboard__candidate"
              key={candidate.id}
            >
              <div className="analytics-leaderboard__candidate-meta">
                <strong>{candidate.name}</strong>
                <span>
                  {t("analytics.candidateResult", {
                    percentage: percentage.toFixed(1),
                    count,
                  })}
                </span>
              </div>
              <div className="analytics-leaderboard__bar">
                <span
                  className={
                    leader
                      ? "analytics-leaderboard__bar-fill analytics-leaderboard__bar-fill--leader"
                      : "analytics-leaderboard__bar-fill"
                  }
                  style={{ width: `${percentage}%` }}
                />
              </div>
              <div className="analytics-leaderboard__badges">
                {leader && (
                  <span className="analytics-leaderboard__leader">
                    {t("analytics.leader")}
                  </span>
                )}
                {tied && (
                  <StatusBadge status="warning">
                    {t("analytics.tie")}
                  </StatusBadge>
                )}
              </div>
            </li>
          );
        })}
        {abstentions !== undefined && (
          <li className="analytics-leaderboard__candidate" key="abstentions">
            <div className="analytics-leaderboard__candidate-meta">
              <strong>{t("voter.ballot.abstain")}</strong>
              <span>
                {t("analytics.candidateResult", {
                  percentage: abstentionPercentage.toFixed(1),
                  count: abstentions,
                })}
              </span>
            </div>
            <div className="analytics-leaderboard__bar">
              <span
                className="analytics-leaderboard__bar-fill"
                style={{ width: `${abstentionPercentage}%` }}
              />
            </div>
          </li>
        )}
      </ol>
    </M3Card>
  );
}

export default function PublicResultsPage({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  const t = useT();
  const station = usePublicStation();
  const { publicId } = use(params);
  const searchParams = useSearchParams();
  const [accessToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return (
      searchParams.get("access") ?? readResultsAccessToken(publicId)
    );
  });
  const [results, setResults] = useState<
    Awaited<ReturnType<typeof votingApi.results>> | null
  >(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const concealedWaiting =
    station?.resultsVisibility === "CONCEALED" &&
    !["CLOSED", "ARCHIVED"].includes(
      station.status.toUpperCase(),
    );

  useEffect(() => {
    if (!station || concealedWaiting) return;
    let active = true;
    void votingApi
      .results(publicId, accessToken ?? undefined)
      .then((value) => {
        if (active) setResults(value);
      })
      .catch((error) => {
        if (!active) return;
        setErrorKey(
          error instanceof ApiError ? error.key : "voter.results.loadError",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, concealedWaiting, publicId, station]);

  const isFinal = useMemo(
    () =>
      station
        ? ["CLOSED", "ARCHIVED"].includes(
            station.status.toUpperCase(),
          )
        : false,
    [station],
  );

  return (
    <main className="voter-results">
      <header>
        <h1>{t("voter.results.title")}</h1>
        {station?.mode === "PUBLIC_POLL" && (
          <M3Banner variant="warning">
            {t("voter.results.openPollWarning")}
          </M3Banner>
        )}
        {isFinal && <StatusBadge status="success">{t("voter.results.final")}</StatusBadge>}
      </header>
      {concealedWaiting ? (
        <M3Banner variant="info">{t("voter.results.notPublished")}</M3Banner>
      ) : loading ? (
        <SkeletonLoader label={t("voter.results.loading")} count={3} />
      ) : errorKey ? (
        <M3Banner variant="info">{t(errorKey)}</M3Banner>
      ) : (
        <div className="voter-results__categories">
          {results?.map((category) => (
            <ResultsCategory category={category} key={category.id} />
          ))}
        </div>
      )}
    </main>
  );
}
