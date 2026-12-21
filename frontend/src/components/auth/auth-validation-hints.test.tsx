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

beforeEach(() => {
  push.mockReset();
  replace.mockReset();
});

describe("auth validation hints", () => {
  it("starts Sign In hints amber and switches to red only after an invalid submit", async () => {
    const user = userEvent.setup();
    renderAuthDialog();
    const dialog = screen.getByRole("dialog", { name: "Sign In" });

    expect(warningFor(USERNAME_HINT)).not.toBeNull();
    expect(warningFor(PASSWORD_HINT)).not.toBeNull();
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    expect(errorElements(dialog)).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Sign In" }));

    expect(errorElements(dialog)).toHaveLength(2);
    expect(within(dialog).getAllByRole("alert")).toHaveLength(2);
    expect(within(dialog).queryByText(USERNAME_HINT)?.closest("[data-tone]"))
      .toBeNull();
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
    "OBS-8-1 opens %s Sign Up Step 2 with zero red errors and amber hints",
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

  it("starts the Forgot Password email hint amber and turns it red on invalid submit", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    expect(warningFor(EMAIL_HINT)).not.toBeNull();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(
      screen.getByText(EMAIL_HINT).closest("[data-state='error']"),
    ).not.toBeNull();
  });

  it("starts the Reset Password length rule amber, turns red on invalid submit, then neutral when valid", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage token="reset-token" />);

    expect(warningFor(PASSWORD_RULE)).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Reset password" }));
    expect(
      screen.getByText(PASSWORD_HINT).closest("[data-state='error']"),
    ).not.toBeNull();

    await user.type(screen.getByLabelText("Password"), "StrongPassword123!");
    expect(
      screen.getByText(PASSWORD_RULE).closest("[data-tone='neutral']"),
    ).not.toBeNull();
  });
});
