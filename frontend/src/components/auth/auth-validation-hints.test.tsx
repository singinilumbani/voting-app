import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthDialog } from "./AuthDialog";
import { ForgotPasswordPage, ResetPasswordPage } from "./AuthPages";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/auth";

const { push, replace } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));

const USERNAME_HINT =
  "Use 3 to 80 letters or numbers for your username.";
const PASSWORD_HINT = "Use a password with 12 to 128 characters.";
const PASSWORD_RULE = "Use 12 to 128 characters.";
const EMAIL_HINT = "Enter a valid email address.";
const INVALID_CREDENTIALS = "The username or password is incorrect.";

function renderWithClient(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

function renderAuthDialog() {
  return renderWithClient(
    <AuthDialog
      open
      onClose={vi.fn()}
      onAuthenticated={vi.fn()}
      onVerificationRequired={vi.fn()}
    />,
  );
}

function errorElements(container: HTMLElement) {
  return Array.from(container.querySelectorAll("[data-state='error']"));
}

function warningFor(text: string) {
  return screen.getByText(text).closest("[data-tone='warning']");
}

function contrastRatio(first: string, second: string): number {
  const luminance = (value: string) => {
    const channels = [1, 3, 5]
      .map((index) => parseInt(value.slice(index, index + 2), 16) / 255)
      .map((channel) =>
        channel <= 0.04045
          ? channel / 12.92
          : ((channel + 0.055) / 1.055) ** 2.4,
      );
    return (
      0.2126 * (channels[0] ?? 0) +
      0.7152 * (channels[1] ?? 0) +
      0.0722 * (channels[2] ?? 0)
    );
  };
  const firstLuminance = luminance(first);
  const secondLuminance = luminance(second);
  return (
    (Math.max(firstLuminance, secondLuminance) + 0.05) /
    (Math.min(firstLuminance, secondLuminance) + 0.05)
  );
}

beforeEach(() => {
  push.mockReset();
  replace.mockReset();
});

describe("auth validation hints", () => {
  it("renders no warning hints on Sign In and switches to red only after an invalid submit", async () => {
    const user = userEvent.setup();
    renderAuthDialog();
    const dialog = screen.getByRole("dialog", { name: "Sign In" });

    expect(dialog.querySelectorAll("[data-tone='warning']")).toHaveLength(0);
    expect(within(dialog).queryByText(USERNAME_HINT)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(PASSWORD_HINT)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    expect(errorElements(dialog)).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Sign In" }));

    expect(errorElements(dialog)).toHaveLength(2);
    expect(within(dialog).getAllByRole("alert")).toHaveLength(2);
  });

  it("keeps a 401 invalid-credentials error red inside Sign In and clears it on mode change", async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, "login").mockRejectedValue(
      new ApiError({
        key: "errors.host_auth.invalid_credentials",
        status: 401,
      }),
    );
    renderAuthDialog();
    const dialog = screen.getByRole("dialog", { name: "Sign In" });

    await user.type(screen.getByLabelText("Username"), "pollhost");
    await user.type(screen.getByLabelText("Password"), "StrongPassword123!");
    await user.click(within(dialog).getByRole("button", { name: "Sign In" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveClass("auth-error");
    expect(alert).toHaveTextContent(INVALID_CREDENTIALS);
    expect(screen.getByLabelText("Username")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await user.click(within(dialog).getByRole("button", { name: "Sign Up" }));
    expect(screen.queryByText(INVALID_CREDENTIALS)).not.toBeInTheDocument();
  });

  it.each([
    ["Temporary", /Temporary Account/],
    ["Long-Term", /Long-Term Account/],
  ])(
    "OBS-8-1 opens %s Sign Up Step 2 with zero red errors and warning hints",
    async (_label, accountName) => {
      const user = userEvent.setup();
      renderAuthDialog();

      await user.click(screen.getByRole("button", { name: "Sign Up" }));
      await user.click(screen.getByRole("button", { name: accountName }));
      await user.click(
        screen.getByRole("button", { name: "I understand, continue" }),
      );

      const dialog = screen.getByRole("dialog", { name: "Step 2 of 2" });
      expect(screen.getAllByText(/step 2 of 2/i)).toHaveLength(1);
      expect(within(dialog).queryAllByRole("alert")).toHaveLength(0);
      expect(errorElements(dialog)).toHaveLength(0);
      expect(warningFor(USERNAME_HINT)).not.toBeNull();
      expect(warningFor(EMAIL_HINT)).not.toBeNull();
      expect(warningFor(PASSWORD_RULE)).not.toBeNull();

      await user.click(
        within(dialog).getByRole("button", { name: "Create account" }),
      );

      const errors = errorElements(dialog);
      expect(errors).toHaveLength(4);
      const errorText = errors.map((element) => element.textContent).join(" ");
      expect(errorText).toContain(USERNAME_HINT);
      expect(errorText).toContain(EMAIL_HINT);
      expect(errorText).toContain(PASSWORD_HINT);
      expect(errorText).toContain(
        "You must accept the Terms of Use and Privacy Policy.",
      );
    },
  );

  it("renders no pre-input warning on Forgot Password and turns the email error red on invalid submit", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    expect(document.querySelectorAll("[data-tone='warning']")).toHaveLength(0);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(
      screen.getByText(EMAIL_HINT).closest("[data-state='error']"),
    ).not.toBeNull();
  });

  it("keeps Reset Password helper text neutral and turns the length error red on invalid submit", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage token="reset-token" />);

    expect(document.querySelectorAll("[data-tone='warning']")).toHaveLength(0);
    expect(
      screen.getByText(PASSWORD_RULE).closest("[data-tone='neutral']"),
    ).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Reset password" }));
    expect(
      screen.getByText(PASSWORD_HINT).closest("[data-state='error']"),
    ).not.toBeNull();

    await user.type(screen.getByLabelText("Password"), "StrongPassword123!");
    expect(
      screen.getByText(PASSWORD_RULE).closest("[data-tone='neutral']"),
    ).not.toBeNull();
  });

  it("uses the #BA5C2D warning token with readable text for Sign Up hints", () => {
    const css = readFileSync(
      resolve(process.cwd(), "src/styles/globals.css"),
      "utf8",
    );
    const warningRule =
      css.match(/\.ui-field__helper--warning\s*\{([^}]*)\}/)?.[1] ?? "";
    const warning = css.match(/--color-warning:\s*(#[0-9a-f]{6})/i)?.[1];
    const onWarning = css.match(
      /--color-on-warning:\s*(#[0-9a-f]{6})/i,
    )?.[1];

    expect(warningRule).toMatch(/background:\s*var\(--color-warning\)/);
    expect(warningRule).toMatch(/color:\s*var\(--color-on-warning\)/);
    expect(warning?.toLowerCase()).toBe("#ba5c2d");
    expect(onWarning).toBeDefined();
    expect(
      contrastRatio(warning ?? "", onWarning ?? ""),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
