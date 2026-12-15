import { useT } from "@/lib/i18n";

export function AbstainLeaderboardRow({
  count,
  percentage,
}: Readonly<{ count: number; percentage: number }>) {
  const t = useT();
  return (
    <li className="analytics-leaderboard__candidate">
      <div className="analytics-leaderboard__candidate-meta">
        <strong>{t("voter.ballot.abstain")}</strong>
        <span>
          {t("analytics.candidateResult", {
            percentage: percentage.toFixed(1),
            count,
          })}
        </span>
      </div>
      <div className="analytics-leaderboard__bar">
        <span
          className="analytics-leaderboard__bar-fill"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </li>
  );
}
