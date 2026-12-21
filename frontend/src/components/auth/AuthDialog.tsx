"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { PASSWORD_POLICY } from "@/lib/shared";
import { sessionQueryKey } from "@/lib/session";
import { useT } from "@/lib/i18n";
import {
  Checkbox,
  M3Button,
  M3LinkButton,
  M3TextField,
  PasswordField,
} from "@/components/ui/primitives";
import { Icon } from "@/components/ui/Icon";
import { M3ModalDialog } from "@/components/ui/dialogs";
import type { AccountType } from "./types";

type AuthDialogProps = Readonly<{
  open: boolean;
  onClose: () => void;
  onAuthenticated: () => void;
  onVerificationRequired: (email: string) => void;
}>;

type AuthScreen = "signin" | "tier-choice" | "tier-notice" | "signup";
type FormErrors = Readonly<Record<string, string>>;
type RequestError = Readonly<{ screen: "signin" | "signup"; key: string }>;

function isValidUsername(username: string): boolean {
  return /^[A-Za-z0-9]{3,80}$/.test(username);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPassword(password: string): boolean {
  return (
    password.length >= PASSWORD_POLICY.minimumLength &&
    password.length <= PASSWORD_POLICY.maximumLength
  );
}

function passwordScore(password: string): number {
  if (!password) return 0;
  const classes = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  return Math.min(
    3,
    (password.length >= PASSWORD_POLICY.minimumLength ? 1 : 0) +
      (classes >= 3 ? 1 : 0) +
      (password.length >= 16 && classes >= 3 ? 1 : 0),
  );
}

function translatedError(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.key : fallback;
}

export function AuthDialog({
  open,
  onClose,
  onAuthenticated,
  onVerificationRequired,
}: AuthDialogProps) {
  const t = useT();
  const queryClient = useQueryClient();
  const formId = useId();
  const [screen, setScreen] = useState<AuthScreen>("signin");
  const [accountType, setAccountType] = useState<AccountType>("TEMPORARY");
  const [noticeTier, setNoticeTier] = useState<AccountType>("TEMPORARY");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signInUsername, setSignInUsername] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [requestError, setRequestError] = useState<RequestError | null>(null);
  const [loading, setLoading] = useState(false);
  const wasOpen = useRef(open);

  useEffect(() => {
    if (!wasOpen.current && open) {
      setScreen("signin");
      setErrors({});
      setRequestError(null);
      setLoading(false);
    }
    wasOpen.current = open;
  }, [open]);

  function clearFeedback() {
    setErrors({});
    setRequestError(null);
  }

  function clearFieldError(field: string) {
    setErrors((current) => {
      if (current[field] === undefined) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function changeScreen(next: AuthScreen) {
    clearFeedback();
    if (next !== "signin") {
      setSignInUsername("");
      setSignInPassword("");
    }
    setScreen(next);
  }

  function resetForm() {
    setScreen("signin");
    clearFeedback();
    setSignInUsername("");
    setSignInPassword("");
    setLoading(false);
  }

  function close() {
    resetForm();
    onClose();
  }

  const title =
    screen === "signin"
      ? t("auth.signIn")
      : screen === "tier-choice"
        ? t("auth.signupStep1")
        : screen === "tier-notice"
          ? noticeTier === "TEMPORARY"
            ? t("auth.temporaryNoticeTitle")
            : t("auth.longTermNoticeTitle")
          : t("auth.signupStep2");

  async function completeSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setRequestError(null);
    const nextUsername = signInUsername;
    const nextPassword = signInPassword;
    const nextErrors: Record<string, string> = {};
    if (!isValidUsername(nextUsername)) {
      nextErrors.username = t("auth.validation.username");
    }
    if (!isValidPassword(nextPassword)) {
      nextErrors.password = t("auth.validation.password");
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      const response = await authApi.login({
        username: nextUsername,
        password: nextPassword,
      });
      queryClient.setQueryData(sessionQueryKey, response);
      close();
      onAuthenticated();
    } catch (error) {
      setRequestError({
        screen: "signin",
        key: translatedError(error, "errors.internal"),
      });
    } finally {
      setLoading(false);
    }
  }

  async function completeSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setRequestError(null);
    const nextErrors: Record<string, string> = {};
    if (!isValidUsername(username)) {
      nextErrors.username = t("auth.validation.username");
    }
    if (!isValidEmail(email)) {
      nextErrors.email = t("auth.validation.email");
    }
    if (!isValidPassword(password)) {
      nextErrors.password = t("auth.validation.password");
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = t("auth.validation.passwordMismatch");
    }
    if (!termsAccepted) {
      nextErrors.terms = t("auth.termsRequired");
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      const result = await authApi.signup({
        username,
        email,
        password,
        accountType,
        termsAccepted: true,
      });
      if (result.verificationRequired) {
        close();
        onVerificationRequired(email);
      } else {
        await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
        close();
        onAuthenticated();
      }
    } catch (error) {
      setRequestError({
        screen: "signup",
        key: translatedError(error, "errors.internal"),
      });
    } finally {
      setLoading(false);
    }
  }

  const actions =
    screen === "signin" ? (
      <>
        <M3Button
          key="signin-dismiss"
          variant="outlined"
          type="button"
          onClick={close}
        >
          {t("global.dismiss")}
        </M3Button>
        <M3Button
          key="signin-submit"
          type="submit"
          form={`${formId}-signin`}
          loading={loading}
        >
          {t("auth.signIn")}
        </M3Button>
      </>
    ) : screen === "tier-choice" ? (
      <M3Button
        key="tier-choice-back"
        variant="outlined"
        type="button"
        onClick={() => changeScreen("signin")}
      >
        {t("auth.goBack")}
      </M3Button>
    ) : screen === "tier-notice" ? (
      <>
        <M3Button
          key="tier-notice-back"
          variant="outlined"
          type="button"
          onClick={() => changeScreen("tier-choice")}
        >
          {t("auth.goBack")}
        </M3Button>
        <M3Button
          key="tier-notice-continue"
          type="button"
          onClick={(event) => {
            event.preventDefault();
            setAccountType(noticeTier);
            changeScreen("signup");
          }}
        >
          {t("auth.understandContinue")}
        </M3Button>
      </>
    ) : (
      <>
        <M3Button
          key="signup-back"
          variant="outlined"
          type="button"
          onClick={() => changeScreen("tier-choice")}
        >
          {t("auth.goBack")}
        </M3Button>
        <M3Button
          key="signup-submit"
          type="submit"
          form={`${formId}-signup`}
          loading={loading}
        >
          {t("auth.createAccount")}
        </M3Button>
      </>
    );

  const signInServerInvalid = requestError?.screen === "signin";
  const signInUsernameHint =
    !errors.username && !signInServerInvalid && !isValidUsername(signInUsername)
      ? t("auth.validation.username")
      : undefined;
  const signInPasswordHint =
    !errors.password && !signInServerInvalid && !isValidPassword(signInPassword)
      ? t("auth.validation.password")
      : undefined;
  const signUpUsernameHint =
    !errors.username && !isValidUsername(username)
      ? t("auth.validation.username")
      : undefined;
  const signUpEmailHint =
    !errors.email && !isValidEmail(email)
      ? t("auth.validation.email")
      : undefined;
  const signUpConfirmHint =
    !errors.confirmPassword &&
    confirmPassword.length > 0 &&
    password !== confirmPassword
      ? t("auth.validation.passwordMismatch")
      : undefined;

  return (
    <M3ModalDialog
      open={open}
      onClose={close}
      title={title}
      className="auth-dialog"
      actions={actions}
      focusKey={screen}
    >
      {screen === "signin" && (
        <form
          id={`${formId}-signin`}
          className="auth-form"
          onSubmit={completeSignIn}
          noValidate
        >
          {requestError?.screen === "signin" && (
            <p className="auth-error" role="alert" aria-live="assertive">
              <Icon name="error" />
              <span>{t(requestError.key)}</span>
            </p>
          )}
          <M3TextField
            name="username"
            label={t("auth.username")}
            autoComplete="username"
            value={signInUsername}
            onChange={(event) => {
              setSignInUsername(event.currentTarget.value);
              clearFieldError("username");
              setRequestError(null);
            }}
            helperText={signInUsernameHint}
            helperTone="warning"
            invalid={signInServerInvalid}
            required
            error={errors.username}
          />
          <PasswordField
            name="password"
            label={t("auth.password")}
            autoComplete="current-password"
            showPasswordLabel={t("auth.showPassword")}
            hidePasswordLabel={t("auth.hidePassword")}
            value={signInPassword}
            onChange={(event) => {
              setSignInPassword(event.currentTarget.value);
              clearFieldError("password");
              setRequestError(null);
            }}
            helperText={signInPasswordHint}
            helperTone="warning"
            invalid={signInServerInvalid}
            required
            maxLength={PASSWORD_POLICY.maximumLength}
            error={errors.password}
          />
          <M3LinkButton
            variant="outlined"
            leadingIcon={<Icon name="lock_reset" />}
            href="/forgot-password"
            onClick={close}
          >
            {t("auth.forgotPassword")}
          </M3LinkButton>
          <p>
            {t("auth.noAccount")}{" "}
            <button
              type="button"
              className="ui-link-button"
              onClick={() => changeScreen("tier-choice")}
            >
              {t("auth.signUp")}
            </button>
          </p>
        </form>
      )}
      {screen === "tier-choice" && (
        <div className="auth-tier-list">
          <button
            type="button"
            className="auth-tier-card"
            aria-pressed={accountType === "TEMPORARY"}
            onClick={() => {
              setNoticeTier("TEMPORARY");
              changeScreen("tier-notice");
            }}
          >
            <strong>{t("auth.temporaryAccount")}</strong>
            <span>{t("auth.temporarySummary")}</span>
          </button>
          <button
            type="button"
            className="auth-tier-card"
            aria-pressed={accountType === "LONG_TERM"}
            onClick={() => {
              setNoticeTier("LONG_TERM");
              changeScreen("tier-notice");
            }}
          >
            <strong>{t("auth.longTermAccount")}</strong>
            <span>{t("auth.longTermSummary")}</span>
          </button>
          <p>
            {t("auth.haveAccount")}{" "}
            <button
              type="button"
              className="ui-link-button"
              onClick={() => changeScreen("signin")}
            >
              {t("auth.signIn")}
            </button>
          </p>
        </div>
      )}
      {screen === "tier-notice" && (
        <p>
          {t(
            noticeTier === "TEMPORARY"
              ? "auth.temporaryNotice"
              : "auth.longTermNotice",
          )}
        </p>
      )}
      {screen === "signup" && (
        <form
          id={`${formId}-signup`}
          className="auth-form"
          onSubmit={completeSignUp}
          noValidate
        >
          {requestError?.screen === "signup" && (
            <p className="auth-error" role="alert" aria-live="assertive">
              {t(requestError.key)}
            </p>
          )}
          <M3TextField
            name="username"
            label={t("auth.username")}
            autoComplete="username"
            value={username}
            onChange={(event) => {
              setUsername(event.currentTarget.value);
              clearFieldError("username");
              setRequestError(null);
            }}
            helperText={signUpUsernameHint}
            helperTone="warning"
            required
            error={errors.username}
          />
          <M3TextField
            name="email"
            label={t("auth.email")}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.currentTarget.value);
              clearFieldError("email");
              setRequestError(null);
            }}
            helperText={signUpEmailHint}
            helperTone="warning"
            required
            error={errors.email}
          />
          <PasswordField
            name="password"
            label={t("auth.password")}
            autoComplete="new-password"
            showPasswordLabel={t("auth.showPassword")}
            hidePasswordLabel={t("auth.hidePassword")}
            value={password}
            onChange={(event) => {
              setPassword(event.currentTarget.value);
              clearFieldError("password");
              clearFieldError("confirmPassword");
              setRequestError(null);
            }}
            helperText={
              errors.password ? undefined : t("auth.passwordRuleLength")
            }
            helperTone={isValidPassword(password) ? "neutral" : "warning"}
            required
            maxLength={PASSWORD_POLICY.maximumLength}
            error={errors.password}
          />
          <div className="auth-password-meter">
            <span>{t("auth.passwordStrength")}</span>
            <progress
              max={3}
              value={passwordScore(password)}
              aria-label={t("auth.passwordStrength")}
            />
            <span>
              {t(
                passwordScore(password) <= 1
                  ? "auth.strengthWeak"
                  : passwordScore(password) === 2
                    ? "auth.strengthFair"
                    : "auth.strengthStrong",
              )}
            </span>
          </div>
          <PasswordField
            name="confirmPassword"
            label={t("auth.confirmPassword")}
            autoComplete="new-password"
            showPasswordLabel={t("auth.showPassword")}
            hidePasswordLabel={t("auth.hidePassword")}
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.currentTarget.value);
              clearFieldError("confirmPassword");
              setRequestError(null);
            }}
            helperText={signUpConfirmHint}
            helperTone="warning"
            required
            maxLength={PASSWORD_POLICY.maximumLength}
            error={errors.confirmPassword}
          />
          <div>
            <div className={errors.terms ? "auth-terms-error" : ""}>
              <Checkbox
                label={t("auth.termsAcceptance")}
                checked={termsAccepted}
                onChange={(event) => {
                  setTermsAccepted(event.currentTarget.checked);
                  clearFieldError("terms");
                }}
                error={errors.terms}
              />
              <span className="auth-terms-links">
                <Link
                  className="ui-link-button"
                  href="/terms"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("home.terms")}
                </Link>{" "}
                {t("auth.and")}{" "}
                <Link
                  className="ui-link-button"
                  href="/privacy"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("home.privacy")}
                </Link>
              </span>
            </div>
          </div>
          <input type="hidden" name="accountType" value={accountType} />
        </form>
      )}
    </M3ModalDialog>
  );
}
