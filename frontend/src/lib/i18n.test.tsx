import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getT, useT } from "./i18n";

describe("translation helpers", () => {
  it("interpolates named placeholders", () => {
    expect(getT()("translationExamples.greeting", { name: "Ada" })).toBe(
      "Hello, Ada.",
    );
  });

  it("selects plural forms with Intl.PluralRules", () => {
    const t = getT();
    expect(t("translationExamples.itemCount", { count: 1 })).toBe("1 item");
    expect(t("translationExamples.itemCount", { count: 3 })).toBe("3 items");
  });

  it("warns and returns the key for missing translations in development", () => {
    const warning = vi
      .spyOn(console, "warn")
      .mockImplementation(() => undefined);
    expect(getT()("errors.missing.example")).toBe("errors.missing.example");
    expect(warning).toHaveBeenCalledWith(
      "Missing translation: errors.missing.example",
    );
  });

  it("shows the unknown-error translation in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(getT()("errors.missing.example")).toBe("An unknown error occurred.");
  });

  it("exposes a hook helper for client components", () => {
    function Greeting() {
      const t = useT();
      return <p>{t("translationExamples.greeting", { name: "Ada" })}</p>;
    }

    render(<Greeting />);
    expect(screen.getByText("Hello, Ada.")).toBeInTheDocument();
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
});
