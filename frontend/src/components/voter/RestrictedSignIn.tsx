"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { CodeField } from "@/components/ui/CodeField";
import { M3Banner, M3Button, M3Card, M3TextField } from "@/components/ui/primitives";
import { ApiError } from "@/lib/api/client";
import { votingApi } from "@/lib/api/voting";
import type { PublicStationDto } from "@/lib/api/schemas";
import { useT } from "@/lib/i18n";
import { normalizeTokenInput } from "@/lib/shared";
import { candidateImagePublicId } from "@/lib/voter/candidate-image";
import { BallotExperience } from "./BallotExperience";

const signInSchema = z.object({
  email: z.string().trim().email().max(254),
  token: z.string().min(1),
});

type BallotEntry = Awaited<ReturnType<typeof votingApi.enterBallot>>;

function normalizedSignInError(error: ApiError): string {
  if (
    [
      "errors.vote.invalidCredentials",
      "errors.vote.invalid_credentials",
      "errors.vote.invalid_token",
    ].includes(error.key)
  ) {
    return "errors.vote.invalidCredentials";
  }
  if (
    ["errors.vote.tokenLocked", "errors.vote.token_locked"].includes(error.key)
  ) {
    return "errors.vote.tokenLocked";
  }
  if (
    ["errors.vote.alreadyVoted", "errors.vote.already_voted"].includes(
      error.key,
    )
  ) {
    return "errors.vote.alreadyVoted";
  }
  return error.key;
}

export function RestrictedSignIn({
  publicId,
  station,
}: Readonly<{
  publicId: string;
  station: PublicStationDto["station"];
}>) {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [entry, setEntry] = useState<BallotEntry | null>(null);
  const [alreadyVoted, setAlreadyVoted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [lockedWait, setLockedWait] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorKey(null);
    setLockedWait(null);

    const tokenResult = normalizeTokenInput(token);
    if (!tokenResult.ok) {
      setErrorKey(
        tokenResult.reason === "INVALID_LENGTH"
          ? "errors.token.invalid_length"
          : "errors.token.invalid_characters",
      );
      return;
    }

    const credentials = signInSchema.safeParse({
      email,
      token: tokenResult.normalized,
    });
    if (!credentials.success) {
      setErrorKey(
        credentials.error.issues.some((issue) => issue.path[0] === "email")
          ? "voter.vote.emailInvalid"
          : "errors.token.invalid_characters",
      );
      return;
    }

    setLoading(true);
    try {
      const result = await votingApi.enterBallot(publicId, {
        email: credentials.data.email.toLowerCase(),
        token: credentials.data.token,
      });
      if (result.alreadyVoted) {
        setAlreadyVoted(true);
        return;
      }
      setEntry(result);
    } catch (failure) {
      if (failure instanceof ApiError) {
        const key = normalizedSignInError(failure);
        setErrorKey(key);
        if (key === "errors.vote.tokenLocked") {
          const waitMinutes = failure.params?.waitMinutes;
          if (typeof waitMinutes === "number" || typeof waitMinutes === "string") {
            setLockedWait(String(waitMinutes));
          }
        }
        if (key === "errors.vote.alreadyVoted") setAlreadyVoted(true);
      } else {
        setErrorKey("voter.vote.networkError");
      }
    } finally {
      setLoading(false);
    }
  }

  if (entry && !alreadyVoted) {
    const ballot = entry.ballot.map((category) => ({
      id: category.id,
      title: category.title,
      candidates: category.candidates.map((candidate) => ({
        id: candidate.id,
        name: candidate.name,
        imagePublicId: candidateImagePublicId(candidate),
      })),
    }));
    return (
      <BallotExperience
        publicId={publicId}
        station={station}
        ballot={ballot}
        ballotSession={entry.ballotSession}
        expiresAt={entry.expiresAt}
      />
    );
  }

  return (
    <main className="voter-page">
      <M3Card className="voter-page__card">
        <h1>{t("voter.vote.entryTitle")}</h1>
        <p>{t("voter.vote.instructions")}</p>
        {errorKey && (
          <M3Banner variant="error">
            {t(errorKey)}
            {errorKey === "errors.vote.tokenLocked" && lockedWait
              ? ` ${t("voter.vote.lockedWait", { minutes: lockedWait })}`
              : ""}
          </M3Banner>
        )}
        {alreadyVoted ? (
          <M3Button
            type="button"
            onClick={() =>
              router.push(`/s/${encodeURIComponent(publicId)}/results`)
            }
          >
            {t("voter.vote.viewResults")}
          </M3Button>
        ) : (
          <form className="voter-sign-in-form" onSubmit={(event) => void submit(event)}>
            <M3TextField
              label={t("voter.vote.email")}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.currentTarget.value)}
              required
            />
            <CodeField
              label={t("voter.vote.token")}
              value={token}
              onValueChange={setToken}
              autoComplete="one-time-code"
            />
            <M3Button type="submit" loading={loading} disabled={loading}>
              {t("voter.vote.enter")}
            </M3Button>
          </form>
        )}
      </M3Card>
    </main>
  );
}
