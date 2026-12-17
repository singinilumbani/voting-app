import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/auth";
import {
  ResetSuccessPage,
  CheckEmailPage,
  ExpiredLinkPage,
  VerificationVerifiedPage,
  VerificationExpiredPage,
  VerifyEmailPage,
} from "./AuthPages";

const { replaceMock } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}));

afterEach(() => {
  vi.restoreAllMocks();
  replaceMock.mockReset();
});

describe("VerifyEmailPage", () => {
  it("submits a token once under React Strict Mode and redirects success", async () => {
    vi.spyOn(authApi, "verifyEmail").mockResolvedValue({
      messageKey: "status.host_auth.email_verified",
    });

    render(
      <StrictMode>
        <VerifyEmailPage token="abc123%2F+value" />
      </StrictMode>,
    );

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith("/verify-email-verified"),
    );
    expect(authApi.verifyEmail).toHaveBeenCalledOnce();
    expect(authApi.verifyEmail).toHaveBeenCalledWith("abc123%2F+value");
  });

  it("routes an explicitly expired or invalid token to the expired page", async () => {
    vi.spyOn(authApi, "verifyEmail").mockRejectedValue(
      new ApiError({
        key: "errors.host_auth.verification_token_invalid",
        status: 400,
      }),
    );

    render(<VerifyEmailPage token="expired-token" />);

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith(
        "/verification-link-expired",
      ),
    );
  });

  it("routes an already-verified response to the verified page", async () => {
    vi.spyOn(authApi, "verifyEmail").mockRejectedValue(
      new ApiError({
        key: "errors.host_auth.email_already_verified",
        status: 409,
      }),
    );

    render(<VerifyEmailPage token="already-token" />);

    await waitFor(() =>
      expect(replaceMock).toHaveBeenCalledWith("/verify-email-verified"),
    );
  });

  it("shows a calm retryable state for network and server errors", async () => {
    vi.spyOn(authApi, "verifyEmail").mockRejectedValue(
      new Error("Network unavailable"),
    );

    render(<VerifyEmailPage token="network-token" />);

    expect(
      await screen.findAllByText(
        "We could not verify your email right now. Check your connection and try again.",
      ),
    ).not.toHaveLength(0);
    expect(replaceMock).not.toHaveBeenCalledWith(
      "/verification-link-expired",
    );
  });

  it("does not expire the link for an explicit HTTP 500 response", async () => {
    vi.spyOn(authApi, "verifyEmail").mockRejectedValue(
      new ApiError({
        key: "errors.internal",
        status: 500,
      }),
    );

    render(<VerifyEmailPage token="server-error-token" />);

    expect(
      await screen.findAllByText(
        "We could not verify your email right now. Check your connection and try again.",
      ),
    ).not.toHaveLength(0);
    expect(replaceMock).not.toHaveBeenCalledWith(
      "/verification-link-expired",
    );
  });
});

describe("sign-in confirmation links", () => {
  it.each([
    ["verified email", <VerificationVerifiedPage key="verified-email" />],
    ["password reset", <ResetSuccessPage key="password-reset" />],
    ["expired verification", <VerificationExpiredPage key="expired-verification" />],
    ["expired password reset", <ExpiredLinkPage key="expired-password-reset" />],
    ["check email", <CheckEmailPage key="check-email" />],
  ])("opens sign in from the %s confirmation page", (_name, page) => {
    render(page);

    expect(
      screen.getByRole("link", { name: "Back to sign in" }),
    ).toHaveAttribute("href", "/?auth=signin");
  });
});
