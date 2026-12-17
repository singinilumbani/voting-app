"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/auth";
import { PASSWORD_POLICY } from "@/lib/shared";
import { useT } from "@/lib/i18n";
import {
  M3Button,
  M3Banner,
  M3Card,
  M3TextField,
  PageHeader,
  PasswordField,
} from "@/components/ui/primitives";

function AuthPageCard({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description: string;
  children: ReactNode;
}>) {
  return (
    <main className="auth-page">
      <M3Card className="auth-page-card">
        <PageHeader title={title} description={description} />
        {children}
      </M3Card>
    </main>
  );
}

function errorKey(error: unknown): string {
  return error instanceof ApiError ? error.key : "errors.internal";
}

export function ForgotPasswordPage() {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("auth.validation.email");
      return;
    }
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      router.push("/check-email");
    } catch (requestError) {
      setError(errorKey(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageCard
      title={t("auth.forgotTitle")}
      description={t("auth.forgotDescription")}
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <M3TextField
          label={t("auth.email")}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
          required
          error={error ? t(error) : undefined}
        />
        <M3Button type="submit" loading={loading}>
          {t("auth.sendResetLink")}
        </M3Button>
      </form>
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}

export function CheckEmailPage() {
  const t = useT();
  return (
    <AuthPageCard
      title={t("auth.checkEmailTitle")}
      description={t("auth.checkEmailDescription")}
    >
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}

export function ResetPasswordPage({ token }: Readonly<{ token?: string }>) {
  const t = useT();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (
      password.length < PASSWORD_POLICY.minimumLength ||
      password.length > PASSWORD_POLICY.maximumLength
    ) {
      setError("auth.validation.password");
      return;
    }
    if (password !== confirmPassword) {
      setError("auth.validation.passwordMismatch");
      return;
    }
    if (!token) {
      router.push("/reset-link-expired");
      return;
    }

    setLoading(true);
    try {
      await authApi.resetPassword({ token, password });
      router.push("/reset-success");
    } catch (requestError) {
      if (
        requestError instanceof ApiError &&
        requestError.key === "errors.host_auth.reset_token_invalid"
      ) {
        router.push("/reset-link-expired");
      } else {
        setError(errorKey(requestError));
      }
    } finally {
      setLoading(false);
    }
  }

  if (!token) return <ExpiredLinkPage />;

  return (
    <AuthPageCard
      title={t("auth.resetTitle")}
      description={t("auth.resetDescription")}
    >
      <form className="auth-form" onSubmit={submit} noValidate>
        <PasswordField
          label={t("auth.password")}
          autoComplete="new-password"
          showPasswordLabel={t("auth.showPassword")}
          hidePasswordLabel={t("auth.hidePassword")}
          value={password}
          onChange={(event) => setPassword(event.currentTarget.value)}
          required
          maxLength={PASSWORD_POLICY.maximumLength}
          helperText={t("auth.passwordRuleLength")}
          error={error ? t(error) : undefined}
        />
        <PasswordField
          label={t("auth.confirmPassword")}
          autoComplete="new-password"
          showPasswordLabel={t("auth.showPassword")}
          hidePasswordLabel={t("auth.hidePassword")}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.currentTarget.value)}
          required
          maxLength={PASSWORD_POLICY.maximumLength}
          error={
            error === "auth.validation.passwordMismatch" ? t(error) : undefined
          }
        />
        <M3Button type="submit" loading={loading}>
          {t("auth.resetPassword")}
        </M3Button>
      </form>
    </AuthPageCard>
  );
}

export function ResetSuccessPage() {
  const t = useT();
  return (
    <AuthPageCard
      title={t("auth.resetSuccessTitle")}
      description={t("auth.resetSuccessDescription")}
    >
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}

export function ExpiredLinkPage() {
  const t = useT();
  return (
    <AuthPageCard
      title={t("auth.expiredLinkTitle")}
      description={t("auth.expiredLinkDescription")}
    >
      <Link href="/forgot-password">{t("auth.sendResetLink")}</Link>
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}

export function VerificationPendingPage() {
  const t = useT();
  const [seconds, setSeconds] = useState(60);
  const [email] = useState(() =>
    typeof window === "undefined"
      ? ""
      : window.sessionStorage.getItem("host:pending-verification-email") ?? "",
  );
  const [loading, setLoading] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (seconds === 0) return;
    const timer = window.setTimeout(
      () => setSeconds((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function resend() {
    if (!email) {
      setResendError("auth.validation.email");
      return;
    }
    setLoading(true);
    setResendError(null);
    try {
      await authApi.resendVerification(email);
      setResent(true);
      setSeconds(60);
    } catch (requestError) {
      setResendError(errorKey(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageCard
      title={t("auth.verificationPendingTitle")}
      description={t("auth.verificationPendingDescription")}
    >
      <M3Button
        type="button"
        disabled={seconds > 0 || loading || !email}
        loading={loading}
        onClick={() => void resend()}
      >
        {t("auth.verificationResend")}
      </M3Button>
      <p role="status">
        {resendError
          ? t(resendError)
          : resent
            ? t("auth.verificationResendSent")
            : seconds > 0
          ? t("auth.verificationResendCooldown", { seconds })
          : t("auth.verificationResendUnavailable")}
      </p>
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}

export function VerifyEmailPage({ token }: Readonly<{ token?: string }>) {
  const t = useT();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const verificationFlight = useRef<
    | {
        token: string;
        promise: ReturnType<typeof authApi.verifyEmail>;
      }
    | undefined
  >(undefined);

  useEffect(() => {
    let active = true;
    if (!token) {
      router.replace("/verification-link-expired");
      return () => {
        active = false;
      };
    }

    if (verificationFlight.current?.token !== token) {
      verificationFlight.current = {
        token,
        promise: authApi.verifyEmail(token),
      };
    }
    const promise = verificationFlight.current.promise;
    void promise
      .then(() => {
        if (active) router.replace("/verify-email-verified");
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (
          error instanceof ApiError &&
          (
            error.key === "errors.host_auth.verification_token_invalid" ||
            error.key === "errors.host_auth.verification_token_expired"
          )
        ) {
          router.replace("/verification-link-expired");
        } else if (
          error instanceof ApiError &&
          (
            error.key === "errors.host_auth.email_already_verified" ||
            error.key === "errors.host_auth.verification_already_verified"
          )
        ) {
          router.replace("/verify-email-verified");
        } else {
          setMessage("auth.verificationRetryDescription");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [retryAttempt, router, token]);

  return (
    <AuthPageCard
      title={t("auth.verificationPendingTitle")}
      description={
        message ? t(message) : t("auth.verificationPendingDescription")
      }
    >
      {loading && <p role="status">{t("auth.verificationChecking")}</p>}
      {!loading && message && (
        <M3Banner variant="warning">
          {t("auth.verificationRetryDescription")}
        </M3Banner>
      )}
      {!loading && message && (
        <M3Button
          type="button"
          onClick={() => {
            verificationFlight.current = undefined;
            setMessage(null);
            setLoading(true);
            setRetryAttempt((attempt) => attempt + 1);
          }}
        >
          {t("auth.verificationRetry")}
        </M3Button>
      )}
    </AuthPageCard>
  );
}

export function VerificationVerifiedPage() {
  const t = useT();
  return (
    <AuthPageCard
      title={t("auth.verificationTitle")}
      description={t("auth.verificationDescription")}
    >
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}

export function VerificationExpiredPage() {
  const t = useT();
  return (
    <AuthPageCard
      title={t("auth.expiredLinkTitle")}
      description={t("auth.expiredLinkDescription")}
    >
      <p>{t("auth.verificationResendUnavailable")}</p>
      <Link href="/?auth=signin">{t("auth.backToSignIn")}</Link>
    </AuthPageCard>
  );
}
