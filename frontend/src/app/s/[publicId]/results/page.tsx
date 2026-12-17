"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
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
import { RouteLoadingFallback } from "@/components/ui/RouteLoadingFallback";
import { useT } from "@/lib/i18n";
import { AbstainLeaderboardRow } from "@/components/ui/AbstainLeaderboardRow";
import messages from "@/locales/en.json";

type ResultCategory = Awaited<ReturnType<typeof votingApi.results>>[number];

export function ResultsCategory({
  category,
}: Readonly<{ category: ResultCategory }>) {
  const t = useT();
  const candidateResults = category.results.filter(
    (result) => result.candidateId !== "ABSTAIN",
  );

  return (
    <M3Card as="section" className="voter-results__category">
      <h2>{category.title}</h2>
      <ol className="analytics-leaderboard">
        {category.candidates.map((candidate) => {
          const count =
            candidateResults.find(
              (item) => item.candidateId === candidate.id,
            )?.count ?? 0;
          const result = candidateResults.find(
            (item) => item.candidateId === candidate.id,
          );
          const leader = result?.isLeader ?? false;
          const tied = result?.isTie ?? false;
          const percentage = result?.percentage ?? 0;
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
        <AbstainLeaderboardRow
          count={category.abstainCount}
          percentage={category.abstainPercent}
        />
      </ol>
    </M3Card>
  );
}

export default function PublicResultsPage({
  params,
}: Readonly<{ params: Promise<{ publicId: string }> }>) {
  return (
    <Suspense
      fallback={
        <RouteLoadingFallback
          className="voter-results"
          label={messages.voter.results.loading}
        />
      }
    >
      <PublicResultsPageContent params={params} />
    </Suspense>
  );
}

function PublicResultsPageContent({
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
