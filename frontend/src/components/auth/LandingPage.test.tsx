import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "@/app/page";

const { pushMock, queryMock } = vi.hoisted(() => ({
  pushMock: vi.fn(),
  queryMock: { get: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  useSearchParams: () => queryMock,
}));

describe("landing sign-in deep link", () => {
  it("opens AuthDialog directly in Sign In mode for auth=signin", async () => {
    queryMock.get.mockReturnValue("signin");
    render(<HomePage />);

    expect(
      screen.getByRole("dialog", { name: "Sign In" }),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Username" })).toBeVisible();
    expect(screen.getByLabelText("Password")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Create account" }),
    ).not.toBeInTheDocument();
  });

  it("does not open AuthDialog without the sign-in query", async () => {
    queryMock.get.mockReturnValue(null);
    render(<HomePage />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
