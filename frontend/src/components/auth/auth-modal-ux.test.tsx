import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import {
  useState,
  type AnchorHTMLAttributes,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthDialog } from "./AuthDialog";
import { ForgotPasswordPage } from "./AuthPages";
import { ApiError } from "@/lib/api/client";
import { authApi } from "@/lib/api/auth";

const { push, replace } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));

type MockLinkProps = Readonly<{
  href: string;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}> &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick">;

vi.mock("next/link", () => ({
  default: ({ href, children, onClick, ...props }: MockLinkProps) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));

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
  const onClose = vi.fn();
  renderWithClient(
    <AuthDialog
      open
      onClose={onClose}
      onAuthenticated={vi.fn()}
      onVerificationRequired={vi.fn()}
    />,
  );
  return { onClose };
}

function AuthDialogHarness() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open auth dialog
      </button>
      <AuthDialog
        open={open}
        onClose={() => setOpen(false)}
        onAuthenticated={vi.fn()}
        onVerificationRequired={vi.fn()}
      />
    </>
  );
}

async function failSignIn(user: UserEvent) {
  vi.spyOn(authApi, "login").mockRejectedValue(
    new ApiError({
      key: "errors.host_auth.invalid_credentials",
      status: 401,
    }),
  );
  await user.click(screen.getByLabelText("Username"));
  await user.keyboard("pollhost");
  await user.click(screen.getByLabelText("Password"));
  await user.keyboard("StrongPassword123!");
  await user.click(screen.getByRole("button", { name: "Sign In" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    INVALID_CREDENTIALS,
  );
}

async function openSignupStepTwo(user: UserEvent, accountName: RegExp) {
  await user.click(screen.getByRole("button", { name: "Sign Up" }));
  await user.click(screen.getByRole("button", { name: accountName }));
  await user.click(
    screen.getByRole("button", { name: "I understand, continue" }),
  );
  expect(screen.getAllByText(/step 2 of 2/i)).toHaveLength(1);
  expect(screen.getByLabelText("Username")).toHaveFocus();
}

function expectNoInvalidCredentials() {
  expect(screen.queryByText(INVALID_CREDENTIALS)).not.toBeInTheDocument();
}

function expectUniqueInputIds() {
  const dialog = screen.getByRole("dialog");
  const inputs = Array.from(dialog.querySelectorAll("input")).filter(
    (input) => input.id,
  );
  const ids = inputs.map((input) => input.id);
  expect(new Set(ids).size).toBe(ids.length);

  const labels = Array.from(dialog.querySelectorAll("label"));
  for (const label of labels) {
    expect(label.htmlFor).not.toBe("");
    const control = document.getElementById(label.htmlFor);
    expect(control).not.toBeNull();
    expect(dialog.contains(control)).toBe(true);
    expect(label.control).toBe(control);
    expect(
      labels.filter((candidate) => candidate.htmlFor === label.htmlFor),
    ).toHaveLength(1);
  }

  for (const input of inputs) {
    expect(
      labels.filter((label) => label.htmlFor === input.id),
    ).toHaveLength(1);
  }
}

beforeEach(() => {
  push.mockReset();
  replace.mockReset();
});

describe("auth modal UX regressions", () => {
  it("AUTH-UX-1 clears sign-in errors on mode and step changes", async () => {
    const user = userEvent.setup();
    renderAuthDialog();
    await failSignIn(user);

    await user.click(screen.getByRole("button", { name: "Sign Up" }));
    expectNoInvalidCredentials();
    expect(screen.getAllByText(/step 1 of 2/i)).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: /Temporary Account/ }));
    expectNoInvalidCredentials();
    expect(screen.getByText("Temporary Account notice")).toBeVisible();

    await user.click(
      screen.getByRole("button", { name: "I understand, continue" }),
    );
    expectNoInvalidCredentials();
    expect(screen.getAllByText(/step 2 of 2/i)).toHaveLength(1);
  });

  it("AUTH-UX-1 keeps errors cleared after returning to sign in, closing, and reopening", async () => {
    const user = userEvent.setup();
    renderWithClient(<AuthDialogHarness />);
    await failSignIn(user);

    await user.click(screen.getByRole("button", { name: "Sign Up" }));
    await user.click(screen.getByRole("button", { name: /Temporary Account/ }));
    await user.click(
      screen.getByRole("button", { name: "I understand, continue" }),
    );
    await user.click(screen.getByRole("button", { name: "Go back" }));
    await user.click(screen.getByRole("button", { name: "Sign In" }));
    expectNoInvalidCredentials();

    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open auth dialog" }));
    expect(screen.getByRole("dialog", { name: "Sign In" })).toBeVisible();
    expectNoInvalidCredentials();
  });

  it("AUTH-UX-1 clears sign-in errors when opening password recovery", async () => {
    const user = userEvent.setup();
    renderWithClient(<AuthDialogHarness />);
    await failSignIn(user);

    await user.click(screen.getByRole("link", { name: "Forgot password?" }));
    expectNoInvalidCredentials();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each([
    ["Temporary", /Temporary Account/],
    ["Long-Term", /Long-Term Account/],
  ])(
    "AUTH-UX-2 keeps email focus and isolates values for %s signup",
    async (_label, accountName) => {
      const user = userEvent.setup();
      renderAuthDialog();
      await openSignupStepTwo(user, accountName);
      expectUniqueInputIds();

      const emailInput = screen.getByLabelText("Email address");
      const usernameInput = screen.getByLabelText("Username");
      await user.click(emailInput);
      expect(emailInput).toHaveFocus();
      await user.keyboard("msiyawanthu+test@gmail.com");
      expect(emailInput).toHaveFocus();
      expect(emailInput).toHaveValue("msiyawanthu+test@gmail.com");
      expect(usernameInput).toHaveValue("");

      await user.click(usernameInput);
      expect(usernameInput).toHaveFocus();
      await user.keyboard("realuser");
      expect(usernameInput).toHaveValue("realuser");
      expect(emailInput).toHaveValue("msiyawanthu+test@gmail.com");
    },
  );

  it("AUTH-UX-2 isolates sign-in username and password typing", async () => {
    const user = userEvent.setup();
    renderAuthDialog();
    const username = screen.getByLabelText("Username");
    const password = screen.getByLabelText("Password");

    await user.click(username);
    await user.keyboard("pollhost");
    await user.click(password);
    await user.keyboard("StrongPassword123!");

    expect(password).toHaveFocus();
    expect(username).toHaveValue("pollhost");
    expect(password).toHaveValue("StrongPassword123!");
  });

  it("AUTH-UX-2 keeps forgot-password email focus while typing", async () => {
    const user = userEvent.setup();
    renderWithClient(<ForgotPasswordPage />);
    const email = screen.getByLabelText("Email address");

    await user.click(email);
    await user.keyboard("someone@example.test");

    expect(email).toHaveFocus();
    expect(email).toHaveValue("someone@example.test");
  });

  it("AUTH-UX-3 renders exactly one step indicator per signup step", async () => {
    const user = userEvent.setup();
    renderAuthDialog();

    await user.click(screen.getByRole("button", { name: "Sign Up" }));
    expect(screen.getAllByText(/step 1 of 2/i)).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: /Temporary Account/ }));
    await user.click(
      screen.getByRole("button", { name: "I understand, continue" }),
    );
    expect(screen.getAllByText(/step 2 of 2/i)).toHaveLength(1);
  });
});
