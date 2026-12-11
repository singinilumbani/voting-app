import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CodeField } from "./CodeField";

describe("CodeField", () => {
  it("formats pasted token text and reports its normalized value", () => {
    const onNormalizedChange = vi.fn();
    render(
      <CodeField label="Voter code" onNormalizedChange={onNormalizedChange} />,
    );
    const field = screen.getByRole("textbox", { name: "Voter code" });

    fireEvent.change(field, { target: { value: "k7qm 2xd9 4hnp" } });
    expect(field).toHaveValue("TK-K7QM-2XD9-4HNP");
    fireEvent.blur(field);

    expect(onNormalizedChange).toHaveBeenCalledWith({
      ok: true,
      normalized: "K7QM2XD94HNP",
    });
  });

  it("formats a pasted token with its prefix and separators", () => {
    render(<CodeField label="Voter code" />);
    const field = screen.getByRole("textbox", { name: "Voter code" });

    fireEvent.change(field, {
      target: { value: "TK-K7QM-2XD9-4HNP" },
    });

    expect(field).toHaveValue("TK-K7QM-2XD9-4HNP");
  });

  it("announces invalid token characters", () => {
    render(<CodeField label="Voter code" />);
    const field = screen.getByRole("textbox", { name: "Voter code" });

    fireEvent.change(field, { target: { value: "K7QM2XD94HN!" } });
    fireEvent.blur(field);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "The token contains invalid characters.",
    );
  });
});
