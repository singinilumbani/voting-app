import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ComponentShowcase } from "./ComponentShowcase";

describe("ComponentShowcase", () => {
  it("keeps the snackbar hidden until triggered and only shows the latest message", () => {
    const { container } = render(<ComponentShowcase />);

    expect(container.querySelectorAll(".ui-snackbar")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Selected filter" }));
    expect(screen.getByRole("button", { name: "Selected filter" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    fireEvent.click(screen.getByRole("button", { name: "Show snackbar" }));
    expect(container.querySelectorAll(".ui-snackbar")).toHaveLength(1);
    expect(container.querySelector(".ui-snackbar")).toHaveTextContent(
      "Changes saved",
    );

    fireEvent.click(screen.getByRole("button", { name: "Show snackbar" }));
    expect(container.querySelectorAll(".ui-snackbar")).toHaveLength(1);
  });
});
